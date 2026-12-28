use crate::settings::Frame;
use crate::store::Store;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};

pub static QUITTING: AtomicBool = AtomicBool::new(false);
pub static SAVED: AtomicBool = AtomicBool::new(false);
pub static CLICK_THROUGH: AtomicBool = AtomicBool::new(false);
pub static ADD_WHEN_READY: AtomicBool = AtomicBool::new(false);

fn main_window(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window("main")
}

pub fn show(app: &AppHandle, focus: bool) {
    let app = app.clone();
    std::thread::spawn(move || {
        static MAKING: Mutex<()> = Mutex::new(());
        let _guard = MAKING.lock();
        let Some(w) = main_window(&app).or_else(|| create_window(&app)) else { return };
        let _ = w.unminimize();
        let _ = w.show();
        if focus {
            set_click_through(&app, false);
            let _ = w.set_focus();
        }
    });
}

fn create_window(app: &AppHandle) -> Option<WebviewWindow> {
    let settings = app.state::<Arc<Store>>().settings();
    let w = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
        .title("RefDrop")
        .inner_size(960.0, 640.0)
        .min_inner_size(300.0, 220.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(settings.on_top)
        .disable_drag_drop_handler()
        .center()
        .visible(false)
        .build()
        .ok()?;
    if let Some(f) = settings.frame.filter(|f| on_a_screen(&w, f)) {
        let _ = w.set_position(PhysicalPosition::new(f.x, f.y));
        let _ = w.set_size(PhysicalSize::new(f.w, f.h));
    }
    Some(w)
}

fn on_a_screen(w: &WebviewWindow, f: &Frame) -> bool {
    let (x, y) = (f.x + f.w as i32 / 2, f.y + 20);
    w.available_monitors().unwrap_or_default().iter().any(|m| {
        let (p, s) = (m.position(), m.size());
        (p.x..p.x + s.width as i32).contains(&x) && (p.y..p.y + s.height as i32).contains(&y)
    })
}

pub fn is_click_through() -> bool {
    CLICK_THROUGH.load(Ordering::SeqCst)
}

pub fn set_click_through(app: &AppHandle, on: bool) {
    let Some(w) = main_window(app) else { return };
    if w.set_ignore_cursor_events(on).is_ok() && CLICK_THROUGH.swap(on, Ordering::SeqCst) != on {
        let _ = w.set_always_on_top(on || app.state::<Arc<Store>>().settings().on_top);
        let _ = app.emit("through", on);
    }
}

pub fn run_action(app: &AppHandle, what: &str) {
    let there =
        main_window(app).filter(|w| w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(false));
    match (what, there) {
        ("show", Some(w)) => {
            let _ = w.hide();
        }
        ("show", None) => show(app, true),
        ("through", Some(_)) => set_click_through(app, !is_click_through()),
        ("add", Some(w)) => {
            let _ = w.emit("add-copied", ());
        }
        ("add", None) if main_window(app).is_some() => {
            show(app, false);
            let _ = app.emit("add-copied", ());
        }
        ("add", None) => {
            ADD_WHEN_READY.store(true, Ordering::SeqCst);
            show(app, false);
        }
        _ => {}
    }
}

pub fn save_and_close(app: &AppHandle, quit: bool) {
    if quit {
        QUITTING.store(true, Ordering::SeqCst);
    }
    let app = app.clone();
    std::thread::spawn(move || {
        static LEAVING: Mutex<()> = Mutex::new(());
        let _guard = LEAVING.lock();
        if let Some(w) = main_window(&app) {
            SAVED.store(false, Ordering::SeqCst);
            let _ = w.emit("leave", ());
            for _ in 0..75 {
                if SAVED.load(Ordering::SeqCst) {
                    break;
                }
                std::thread::sleep(Duration::from_millis(20));
            }
            if let (false, false, Ok(p), Ok(s)) = (
                w.is_minimized().unwrap_or(true),
                w.is_maximized().unwrap_or(true),
                w.outer_position(),
                w.inner_size(),
            ) {
                let frame = Frame { x: p.x, y: p.y, w: s.width, h: s.height };
                let _ = app.state::<Arc<Store>>().change_settings(|s| s.frame = Some(frame));
            }
            let _ = w.destroy();
        }
        CLICK_THROUGH.store(false, Ordering::SeqCst);
        if QUITTING.load(Ordering::SeqCst) {
            app.exit(0);
        }
    });
}
