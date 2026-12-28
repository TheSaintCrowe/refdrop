use crate::store::{Added, Store};
use crate::system::wide;
use base64::Engine;

const MAX_DOWNLOAD_BYTES: u64 = 300 << 20;

pub fn is_web_address(text: &str) -> bool {
    let lower = text.trim().to_ascii_lowercase();
    (lower.starts_with("https://") || lower.starts_with("http://")) && !lower.contains(char::is_whitespace)
}

pub fn from_address(store: &Store, board: &str, address: &str) -> Result<Added, String> {
    let address = address.trim();
    if let Some((_, data)) = address.strip_prefix("data:image/").and_then(|r| r.split_once(";base64,")) {
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(data)
            .map_err(|_| "That picture can't be read")?;
        return store.add_bytes(board, &bytes);
    }
    if !is_web_address(address) {
        return Err("That isn't a picture".into());
    }
    let path = store.incoming()?;
    let (from, to) = (wide(address), wide(&path.to_string_lossy()));
    let result = unsafe {
        use windows::core::PCWSTR;
        windows::Win32::System::Com::Urlmon::URLDownloadToFileW(
            None,
            PCWSTR(from.as_ptr()),
            PCWSTR(to.as_ptr()),
            0,
            None,
        )
    };
    let added = match std::fs::metadata(&path) {
        _ if result.is_err() => {
            Err("The website didn't give the picture. Copy the picture itself instead".to_string())
        }
        Ok(m) if m.len() <= MAX_DOWNLOAD_BYTES => store
            .add_file(board, &path)
            .map_err(|_| "That link is a page, not a picture. Copy the picture itself instead".to_string()),
        _ => Err("That file is too big".to_string()),
    };
    let _ = std::fs::remove_file(&path);
    added
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_web_addresses_are_fetched() {
        assert!(is_web_address(" https://a.b/c.png ") && is_web_address("HTTP://a.b"));
        for bad in ["file:///C:/x.png", "C:\\x.png", "https://a b", "look: https://a.b", ""] {
            assert!(!is_web_address(bad), "{bad}");
        }
        let dir = tempfile::tempdir().unwrap();
        let store = Store::open(dir.path().to_path_buf()).unwrap();
        let id = store.new_board("x").unwrap();
        assert!(from_address(&store, &id, "file:///C:/Windows/win.ini").is_err());
        let data = format!(
            "data:image/png;base64,{}",
            base64::engine::general_purpose::STANDARD.encode(b"\x89PNG\r\n\x1a\n")
        );
        assert_eq!(from_address(&store, &id, &data).unwrap().kind, "image");
    }
}
