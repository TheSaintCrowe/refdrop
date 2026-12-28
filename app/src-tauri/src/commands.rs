use crate::clipboard::{self, Copied};
use crate::settings::Settings;
use crate::store::{Added, Board, BoardInfo, Store};
use crate::{download, hotkeys, system, window as main_window};
use serde::Serialize;
use std::collections::HashMap;
use std::io::Write;
use std::sync::atomic::Ordering;
use std::sync::{Arc, Mutex};
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

type Shared<'a> = State<'a, Arc<Store>>;

#[derive(Default)]
pub struct Uploads(Mutex<HashMap<String, std::fs::File>>);

async fn in_background<T: Send + 'static>(work: impl FnOnce() -> T + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work).await.map_err(|e| e.to_string())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Start {
    settings: Settings,
    refused_hotkeys: Vec<String>,
    boards: Vec<BoardInfo>,
    through: bool,
    add_copied: bool,
    version: &'static str,
}

#[tauri::command]
pub async fn get_start(store: Shared<'_>) -> Result<Start, String> {
    let store = store.inner().clone();
    in_background(move || {
        if store.boards().is_empty() {
            store.new_board("My board")?;
        }
        let boards = store.boards();
        let settings = store.change_settings(|s| {
            if !boards.iter().any(|b| b.id == s.board) {
                s.board = boards.first().map(|b| b.id.clone()).unwrap_or_default();
            }
        })?;
        Ok(Start {
            settings,
            refused_hotkeys: hotkeys::refused(),
            boards,
            through: main_window::is_click_through(),
            add_copied: main_window::ADD_WHEN_READY.swap(false, Ordering::SeqCst),
            version: env!("CARGO_PKG_VERSION"),
        })
    })
    .await?
}

#[tauri::command]
pub async fn list_boards(store: Shared<'_>) -> Result<Vec<BoardInfo>, String> {
    let store = store.inner().clone();
    in_background(move || store.boards()).await
}

#[tauri::command]
pub async fn open_board(store: Shared<'_>, id: String) -> Result<Board, String> {
    let store = store.inner().clone();
    in_background(move || {
        let board = store.load(&id)?;
        store.change_settings(|s| s.board = id)?;
        Ok(board)
    })
    .await?
}

#[tauri::command]
pub async fn save_board(store: Shared<'_>, id: String, board: Board) -> Result<(), String> {
    let store = store.inner().clone();
    in_background(move || store.save(&id, &board)).await?
}

#[tauri::command]
pub async fn new_board(store: Shared<'_>, name: String) -> Result<String, String> {
    let store = store.inner().clone();
    in_background(move || store.new_board(&name)).await?
}

#[tauri::command]
pub async fn rename_board(store: Shared<'_>, id: String, name: String) -> Result<(), String> {
    let store = store.inner().clone();
    in_background(move || store.rename(&id, &name)).await?
}

#[tauri::command]
pub async fn delete_board(store: Shared<'_>, id: String) -> Result<(), String> {
    let store = store.inner().clone();
    in_background(move || system::to_recycle_bin(&store.folder(&id)?)).await?
}

#[derive(Default, Serialize)]
pub struct Arrived {
    added: Vec<Added>,
    text: Option<String>,
    problems: Vec<String>,
}

fn add_paths(store: &Store, board: &str, paths: &[std::path::PathBuf]) -> Arrived {
    let mut arrived = Arrived::default();
    for path in paths {
        match store.add_file(board, path) {
            Ok(added) => arrived.added.push(added),
            Err(e) => arrived.problems.push(e),
        }
    }
    arrived
}

#[tauri::command]
pub async fn pick_files(window: WebviewWindow, store: Shared<'_>, board: String) -> Result<Arrived, String> {
    let store = store.inner().clone();
    in_background(move || {
        let kinds = ["png", "jpg", "jpeg", "jfif", "gif", "webp", "avif", "bmp", "mp4", "m4v", "mov", "webm"];
        let picked = window
            .dialog()
            .file()
            .set_parent(&window)
            .add_filter("Pictures, GIFs and videos", &kinds)
            .blocking_pick_files()
            .unwrap_or_default();
        let paths: Vec<_> = picked.into_iter().filter_map(|f| f.into_path().ok()).collect();
        add_paths(&store, &board, &paths)
    })
    .await
}

#[tauri::command]
pub fn start_upload(store: Shared, uploads: State<Uploads>) -> Result<String, String> {
    let path = store.incoming()?;
    let name = path.file_name().unwrap_or_default().to_string_lossy().into_owned();
    let file = std::fs::File::create(&path).map_err(|e| e.to_string())?;
    uploads.0.lock().unwrap_or_else(|e| e.into_inner()).insert(name.clone(), file);
    Ok(name)
}

#[tauri::command]
pub fn upload(uploads: State<Uploads>, request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(bytes) = request.body() else { return Err("Expected bytes".into()) };
    let name = request.headers().get("x-upload").and_then(|h| h.to_str().ok()).unwrap_or_default();
    let mut open = uploads.0.lock().unwrap_or_else(|e| e.into_inner());
    open.get_mut(name)
        .ok_or("That drop was cut off")?
        .write_all(bytes)
        .map_err(|e| format!("Could not save it: {e}"))
}

#[tauri::command]
pub async fn finish_upload(
    store: Shared<'_>,
    uploads: State<'_, Uploads>,
    board: String,
    upload: String,
) -> Result<Added, String> {
    uploads.0.lock().unwrap_or_else(|e| e.into_inner()).remove(&upload);
    let store = store.inner().clone();
    in_background(move || {
        let path = store.incoming_named(&upload)?;
        let added = store
            .add_file(&board, &path)
            .map_err(|_| "That isn't a picture, GIF or video RefDrop can show".into());
        let _ = std::fs::remove_file(path);
        added
    })
    .await?
}

#[tauri::command]
pub async fn add_address(store: Shared<'_>, board: String, address: String) -> Result<Added, String> {
    let store = store.inner().clone();
    in_background(move || download::from_address(&store, &board, &address)).await?
}

#[tauri::command]
pub fn add_small(store: Shared, request: Request<'_>) -> Result<String, String> {
    let InvokeBody::Raw(bytes) = request.body() else { return Err("Expected bytes".into()) };
    let get = |name: &str| request.headers().get(name).and_then(|h| h.to_str().ok()).unwrap_or_default();
    store.add_small(get("x-board"), get("x-file"), bytes)
}

#[tauri::command]
pub fn clipboard_number() -> u32 {
    clipboard::sequence_number()
}

#[tauri::command]
pub async fn paste(store: Shared<'_>, board: String) -> Result<Arrived, String> {
    let store = store.inner().clone();
    in_background(move || {
        Ok(match clipboard::read()? {
            Copied::Files(paths) => add_paths(&store, &board, &paths),
            Copied::Picture(bytes) => {
                Arrived { added: vec![store.add_bytes(&board, &bytes)?], ..Arrived::default() }
            }
            Copied::Text(text) if download::is_web_address(&text) => {
                match download::from_address(&store, &board, &text) {
                    Ok(added) => Arrived { added: vec![added], ..Arrived::default() },
                    Err(_) => Arrived { text: Some(text), ..Arrived::default() },
                }
            }
            Copied::Text(text) if !text.trim().is_empty() => {
                Arrived { text: Some(text), ..Arrived::default() }
            }
            _ => return Err("Nothing copied that fits on a board".into()),
        })
    })
    .await?
}

#[tauri::command]
pub async fn copy_files(
    store: Shared<'_>,
    from: String,
    to: String,
    files: Vec<String>,
) -> Result<(), String> {
    let store = store.inner().clone();
    in_background(move || store.copy_files(&from, &to, &files)).await?
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Saved {
    settings: Settings,
    refused_hotkeys: Vec<String>,
}

#[tauri::command]
pub fn save_settings(
    app: AppHandle,
    window: WebviewWindow,
    store: Shared,
    next: Settings,
) -> Result<Saved, String> {
    let before = store.settings();
    if next.hotkeys != before.hotkeys {
        hotkeys::check(&next.hotkeys)?;
        let old = hotkeys::refused();
        if hotkeys::register(&app, &next.hotkeys).iter().any(|name| !old.contains(name)) {
            hotkeys::register(&app, &before.hotkeys);
            return Err("That shortcut is already used by another program".into());
        }
    }
    if next.start_with_windows != before.start_with_windows {
        system::start_with_windows(next.start_with_windows)?;
    }
    if next.on_top != before.on_top {
        window.set_always_on_top(next.on_top).map_err(|e| e.to_string())?;
    }
    let settings =
        store.change_settings(|s| *s = Settings { board: s.board.clone(), frame: s.frame, ..next })?;
    Ok(Saved { settings, refused_hotkeys: hotkeys::refused() })
}

#[tauri::command]
pub fn pause_hotkeys(app: AppHandle, store: Shared, paused: bool) {
    hotkeys::pause(&app, paused, &store.settings().hotkeys);
}

#[tauri::command]
pub fn set_through(app: AppHandle, on: bool) {
    main_window::set_click_through(&app, on);
}

#[tauri::command]
pub fn saved() {
    main_window::SAVED.store(true, Ordering::SeqCst);
}

#[tauri::command]
pub fn quit(app: AppHandle) {
    main_window::save_and_close(&app, true);
}
