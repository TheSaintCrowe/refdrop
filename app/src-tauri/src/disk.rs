use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{ErrorKind, Write};
use std::path::Path;

pub fn safe_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 80
        && !name.starts_with('.')
        && !name.contains("..")
        && name.bytes().all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
}

pub fn write_json<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    let text = serde_json::to_vec(value).map_err(|e| e.to_string())?;
    let tmp = path.with_extension("tmp");
    let write = || -> std::io::Result<()> {
        let mut file = fs::File::create(&tmp)?;
        file.write_all(&text)?;
        file.sync_all()?;
        drop(file);
        for _ in 0..4 {
            if fs::rename(&tmp, path).is_ok() {
                return Ok(());
            }
            std::thread::sleep(std::time::Duration::from_millis(40));
        }
        fs::rename(&tmp, path)
    };
    write().map_err(|e| format!("Could not save: {e}"))
}

pub fn read_json<T: for<'a> Deserialize<'a>>(path: &Path) -> Result<Option<T>, String> {
    let mut tries = 0;
    let text = loop {
        match fs::read(path) {
            Ok(text) => break text,
            Err(e) if e.kind() == ErrorKind::NotFound => return Ok(None),
            Err(e) if tries == 15 => return Err(format!("Could not read {}: {e}", path.display())),
            Err(_) => tries += 1,
        }
        std::thread::sleep(std::time::Duration::from_millis(100));
    };
    Ok(serde_json::from_slice(&text).map(Some).unwrap_or_else(|_| {
        let stamp = chrono::Local::now().format("%Y%m%d-%H%M%S");
        let _ = fs::rename(path, path.with_extension(format!("broken-{stamp}.json")));
        None
    }))
}
