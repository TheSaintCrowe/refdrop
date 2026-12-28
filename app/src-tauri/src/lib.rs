pub mod clipboard;
pub mod commands;
pub mod disk;
pub mod download;
pub mod file_kind;
pub mod files;
pub mod hotkeys;
pub mod settings;
pub mod store;
pub mod system;
pub mod tray;
pub mod window;

use std::sync::atomic::Ordering;
use std::sync::{Arc, Mutex};
use store::Store;
use tauri::{AppHandle, Manager, RunEvent, WindowEvent};
use tauri_plugin_global_shortcut::ShortcutState;
use window::{run_action, save_and_close, show, QUITTING};

pub fn run() {
    let handle: Arc<Mutex<Option<AppHandle>>> = Arc::default();
    let for_open = handle.clone();
    let is_first = system::claim_single_instance(move || {
        if let Some(app) = for_open.lock().unwrap_or_else(|e| e.into_inner()).as_ref() {
            show(app, true);
        }
    });
    if !is_first {
        return;
    }
    let store = match Store::open(store::data_dir()) {
        Ok(store) => Arc::new(store),
        Err(e) => {
            return system::show_warning(&format!(
                "Your boards are safe, but RefDrop can't open them right now.\n\n{e}"
            ))
        }
    };
    let for_files = store.clone();
    let app = tauri::Builder::default()
        .manage(store.clone())
        .manage(commands::Uploads::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        if let Some(what) = hotkeys::action_for(shortcut) {
                            run_action(app, what);
                        }
                    }
                })
                .build(),
        )
        .register_asynchronous_uri_scheme_protocol("ref", move |_, request, responder| {
            let store = for_files.clone();
            tauri::async_runtime::spawn_blocking(move || responder.respond(files::answer(&store, &request)));
        })
        .setup(move |app| {
            let app = app.handle().clone();
            *handle.lock().unwrap_or_else(|e| e.into_inner()) = Some(app.clone());
            hotkeys::register(&app, &store.settings().hotkeys);
            tray::create(&app)?;
            let quitter = app.clone();
            system::listen_for_quit(move || save_and_close(&quitter, true));
            if !std::env::args().any(|a| a == "--background") {
                show(&app, true);
            }
            Ok(())
        })
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                let app = window.app_handle();
                save_and_close(app, !app.state::<Arc<Store>>().settings().tray);
            }
            WindowEvent::Destroyed => {
                let app = window.app_handle();
                hotkeys::pause(app, false, &app.state::<Arc<Store>>().settings().hotkeys);
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_start,
            commands::list_boards,
            commands::open_board,
            commands::save_board,
            commands::new_board,
            commands::rename_board,
            commands::delete_board,
            commands::pick_files,
            commands::start_upload,
            commands::upload,
            commands::finish_upload,
            commands::add_address,
            commands::add_small,
            commands::clipboard_number,
            commands::paste,
            commands::copy_files,
            commands::save_settings,
            commands::pause_hotkeys,
            commands::set_through,
            commands::saved,
            commands::quit,
        ])
        .build(tauri::generate_context!())
        .expect("RefDrop could not start");
    app.run(|_, event| {
        if let RunEvent::ExitRequested { api, .. } = event {
            if !QUITTING.load(Ordering::SeqCst) {
                api.prevent_exit();
            }
        }
    });
}
