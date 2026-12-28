use crate::disk::{read_json, safe_name, write_json};
use crate::file_kind::sniff;
use crate::settings::Settings;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Board {
    pub name: String,
    pub items: Vec<Value>,
    pub view: Value,
}

impl Board {
    fn files(&self) -> impl Iterator<Item = &str> {
        self.items.iter().flat_map(|i| [&i["file"], &i["small"]]).filter_map(|f| f.as_str())
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BoardInfo {
    pub id: String,
    pub name: String,
    pub count: usize,
    pub changed: i64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Added {
    pub file: String,
    pub kind: &'static str,
}

pub fn separate_profile() -> Option<PathBuf> {
    std::env::var_os("REFDROP_DATA_DIR").map(PathBuf::from).filter(|p| p.is_absolute())
}

pub fn data_dir() -> PathBuf {
    separate_profile()
        .unwrap_or_else(|| dirs::data_local_dir().unwrap_or_else(|| PathBuf::from(".")).join("RefDrop"))
}

pub struct Store {
    dir: PathBuf,
    settings: Mutex<Settings>,
    writing: Mutex<()>,
}

impl Store {
    pub fn open(dir: PathBuf) -> Result<Self, String> {
        fs::create_dir_all(dir.join("boards"))
            .map_err(|e| format!("Could not make {}: {e}", dir.display()))?;
        let _ = fs::remove_dir_all(dir.join("incoming"));
        let settings = read_json(&dir.join("settings.json"))?.unwrap_or_default();
        Ok(Self { dir, settings: Mutex::new(settings), writing: Mutex::new(()) })
    }

    pub fn settings(&self) -> Settings {
        self.settings.lock().unwrap_or_else(|e| e.into_inner()).clone()
    }

    pub fn change_settings(&self, f: impl FnOnce(&mut Settings)) -> Result<Settings, String> {
        let mut now = self.settings.lock().unwrap_or_else(|e| e.into_inner());
        let mut next = now.clone();
        f(&mut next);
        next.see_through = next.see_through.min(90);
        if next != *now {
            write_json(&self.dir.join("settings.json"), &next)?;
            *now = next.clone();
        }
        Ok(next)
    }

    pub fn folder(&self, id: &str) -> Result<PathBuf, String> {
        let folder = self.dir.join("boards").join(id);
        if safe_name(id) && folder.is_dir() {
            Ok(folder)
        } else {
            Err("This board doesn't exist anymore".into())
        }
    }

    pub fn file(&self, id: &str, file: &str) -> Result<PathBuf, String> {
        if !safe_name(file) {
            return Err("Not a file of this board".into());
        }
        Ok(self.folder(id)?.join("files").join(file))
    }

    pub fn boards(&self) -> Vec<BoardInfo> {
        let mut all: Vec<BoardInfo> = fs::read_dir(self.dir.join("boards"))
            .into_iter()
            .flatten()
            .flatten()
            .filter_map(|e| {
                let file = e.path().join("board.json");
                let changed = fs::metadata(&file).ok()?.modified().ok()?;
                let board: Board = serde_json::from_slice(&fs::read(&file).ok()?).unwrap_or_default();
                Some(BoardInfo {
                    id: e.file_name().to_string_lossy().into_owned(),
                    name: if board.name.is_empty() { "Board".into() } else { board.name },
                    count: board.items.len(),
                    changed: chrono::DateTime::<chrono::Local>::from(changed).timestamp_millis(),
                })
            })
            .collect();
        all.sort_by_key(|b| std::cmp::Reverse(b.changed));
        all
    }

    pub fn new_board(&self, name: &str) -> Result<String, String> {
        let base = chrono::Local::now().timestamp_millis();
        let (id, folder) = (0..)
            .map(|n| format!("b{}", base + n))
            .map(|id| (id.clone(), self.dir.join("boards").join(id)))
            .find(|(_, f)| !f.exists())
            .ok_or("No free name")?;
        fs::create_dir_all(folder.join("files")).map_err(|e| format!("Could not make the board: {e}"))?;
        write_json(&folder.join("board.json"), &Board { name: clean(name), ..Board::default() })?;
        Ok(id)
    }

    pub fn load(&self, id: &str) -> Result<Board, String> {
        let folder = self.folder(id)?;
        let _one = self.writing.lock();
        let (main, backup) = (folder.join("board.json"), folder.join("board.backup.json"));
        let before: Option<Board> = read_json(&backup)?;
        let Some(board) = read_json::<Board>(&main)? else {
            return Ok(before.unwrap_or_default());
        };
        let used: HashSet<&str> = board.files().chain(before.iter().flat_map(|b| b.files())).collect();
        for file in fs::read_dir(folder.join("files")).into_iter().flatten().flatten() {
            if !used.contains(file.file_name().to_string_lossy().as_ref()) {
                let _ = fs::remove_file(file.path());
            }
        }
        let _ = fs::copy(&main, &backup);
        Ok(board)
    }

    pub fn save(&self, id: &str, board: &Board) -> Result<(), String> {
        let folder = self.folder(id)?;
        let _one = self.writing.lock();
        write_json(&folder.join("board.json"), &Board { name: clean(&board.name), ..board.clone() })
    }

    pub fn rename(&self, id: &str, name: &str) -> Result<(), String> {
        let folder = self.folder(id)?;
        let _one = self.writing.lock();
        let board: Board = read_json(&folder.join("board.json"))?.ok_or("This board can't be read")?;
        write_json(&folder.join("board.json"), &Board { name: clean(name), ..board })
    }

    pub fn incoming(&self) -> Result<PathBuf, String> {
        static SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
        let folder = self.dir.join("incoming");
        fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
        Ok(folder.join(format!("in{}", SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed))))
    }

    pub fn incoming_named(&self, name: &str) -> Result<PathBuf, String> {
        let path = self.dir.join("incoming").join(name);
        if safe_name(name) && path.is_file() {
            Ok(path)
        } else {
            Err("That drop was cut off".into())
        }
    }

    pub fn add_file(&self, id: &str, from: &Path) -> Result<Added, String> {
        let files = self.folder(id)?.join("files");
        fs::create_dir_all(&files).map_err(|e| e.to_string())?;
        let name = from.file_name().unwrap_or_default().to_string_lossy();
        let mut source = fs::File::open(from).map_err(|e| format!("Could not read {name}: {e}"))?;
        let mut buffer = vec![0u8; 1 << 20];
        let mut read = source.read(&mut buffer).map_err(|e| e.to_string())?;
        let (ending, kind, _) = sniff(&buffer[..read])
            .ok_or_else(|| format!("{name} isn't a picture, GIF or video RefDrop can show"))?;
        let part = files.join(format!("{}.part", chrono::Local::now().timestamp_micros()));
        let mut hash = Sha256::new();
        let copied = (|| -> std::io::Result<()> {
            let mut out = fs::File::create(&part)?;
            while read > 0 {
                hash.update(&buffer[..read]);
                out.write_all(&buffer[..read])?;
                read = source.read(&mut buffer)?;
            }
            out.sync_all()
        })();
        let file = format!("{}.{ending}", hex(&hash.finalize()[..12]));
        copied
            .and_then(|_| {
                if files.join(&file).exists() {
                    fs::remove_file(&part)
                } else {
                    fs::rename(&part, files.join(&file))
                }
            })
            .map_err(|e| {
                let _ = fs::remove_file(&part);
                format!("Could not copy {name}: {e}")
            })?;
        Ok(Added { file, kind })
    }

    pub fn add_bytes(&self, id: &str, bytes: &[u8]) -> Result<Added, String> {
        let path = self.incoming()?;
        fs::write(&path, bytes).map_err(|e| e.to_string())?;
        let added = self.add_file(id, &path);
        let _ = fs::remove_file(&path);
        added
    }

    pub fn add_small(&self, id: &str, file: &str, bytes: &[u8]) -> Result<String, String> {
        if !matches!(sniff(bytes), Some((_, "image", _))) {
            return Err("Not a picture".into());
        }
        let small = format!("{}-small.webp", file.split('.').next().unwrap_or(file));
        fs::write(self.file(id, &small)?, bytes).map_err(|e| e.to_string())?;
        Ok(small)
    }

    pub fn copy_files(&self, from: &str, to: &str, files: &[String]) -> Result<(), String> {
        for file in files {
            let (a, b) = (self.file(from, file)?, self.file(to, file)?);
            if a != b && !b.exists() {
                fs::copy(a, b).map_err(|e| format!("Could not copy a picture: {e}"))?;
            }
        }
        Ok(())
    }
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn clean(name: &str) -> String {
    let name: String = name.trim().chars().filter(|c| !c.is_control()).take(60).collect();
    if name.is_empty() {
        "Board".into()
    } else {
        name
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const PNG: &[u8] = b"\x89PNG\r\n\x1a\n rest";

    fn store() -> (tempfile::TempDir, Store, String) {
        let dir = tempfile::tempdir().unwrap();
        let store = Store::open(dir.path().to_path_buf()).unwrap();
        let id = store.new_board("  One\n ").unwrap();
        (dir, store, id)
    }

    #[test]
    fn a_picture_is_kept_once_and_by_what_it_is() {
        let (dir, s, id) = store();
        let from = dir.path().join("cat.jpg");
        fs::write(&from, PNG).unwrap();
        let a = s.add_file(&id, &from).unwrap();
        assert!(a.file.ends_with(".png") && a.kind == "image");
        assert_eq!(s.add_bytes(&id, PNG).unwrap(), a);
        assert_eq!(fs::read_dir(s.folder(&id).unwrap().join("files")).unwrap().count(), 1);
        assert_eq!(fs::read(&from).unwrap(), PNG);
        fs::write(&from, "<html>").unwrap();
        assert!(s.add_file(&id, &from).unwrap_err().contains("cat.jpg"));
    }

    #[test]
    fn deleted_pictures_survive_one_more_start() {
        let (_dir, s, id) = store();
        let file = s.add_bytes(&id, PNG).unwrap().file;
        let path = s.file(&id, &file).unwrap();
        let with = Board { name: "One".into(), items: vec![json!({ "file": file })], ..Board::default() };
        s.save(&id, &with).unwrap();
        assert_eq!(s.load(&id).unwrap(), with);
        s.save(&id, &Board { items: vec![], ..with }).unwrap();
        s.load(&id).unwrap();
        assert!(path.exists());
        s.load(&id).unwrap();
        assert!(!path.exists());
    }

    #[test]
    fn a_broken_board_comes_back_and_keeps_its_pictures() {
        let (_dir, s, id) = store();
        let file = s.add_bytes(&id, PNG).unwrap().file;
        s.save(&id, &Board { items: vec![json!({ "file": file })], ..Board::default() }).unwrap();
        s.load(&id).unwrap();
        fs::write(s.folder(&id).unwrap().join("board.json"), "{ half").unwrap();
        assert_eq!(s.load(&id).unwrap().items.len(), 1);
        assert!(s.file(&id, &file).unwrap().exists());
    }

    #[test]
    fn names_cannot_leave_the_folder() {
        let (_dir, s, id) = store();
        for bad in ["", "..", "../x", "a/b", "a\\b", "C:", ".hidden", "a..b"] {
            assert!(!safe_name(bad), "{bad}");
            assert!(s.file(&id, bad).is_err() && s.folder(bad).is_err());
        }
        assert!(s.boards()[0].name == "One");
        s.rename(&id, "Two").unwrap();
        assert!(s.boards()[0].name == "Two");
    }
}
