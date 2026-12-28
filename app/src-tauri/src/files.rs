use crate::file_kind::mime;
use crate::store::Store;
use std::io::{Read, Seek, SeekFrom};
use tauri::http::{header, Request, Response, StatusCode};

const MAX_CHUNK: u64 = 4 << 20;

pub fn answer(store: &Store, request: &Request<Vec<u8>>) -> Response<Vec<u8>> {
    let range = request.headers().get(header::RANGE).and_then(|r| r.to_str().ok());
    read(store, request.uri().path(), range).unwrap_or_else(|code| {
        let mut empty = Response::new(Vec::new());
        *empty.status_mut() = code;
        empty
    })
}

fn read(store: &Store, path: &str, range: Option<&str>) -> Result<Response<Vec<u8>>, StatusCode> {
    let (board, name) = path.trim_start_matches('/').split_once('/').ok_or(StatusCode::NOT_FOUND)?;
    let path = store.file(board, name).map_err(|_| StatusCode::NOT_FOUND)?;
    let mut file = std::fs::File::open(path).map_err(|_| StatusCode::NOT_FOUND)?;
    let size = file.metadata().map_err(|_| StatusCode::NOT_FOUND)?.len();
    let mut response = Response::builder()
        .header(header::CONTENT_TYPE, mime(name))
        .header(header::ACCEPT_RANGES, "bytes")
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff")
        .header(header::CACHE_CONTROL, "max-age=31536000, immutable");
    let mut bytes = Vec::new();
    let io = |_| StatusCode::INTERNAL_SERVER_ERROR;
    match range {
        None => {
            file.read_to_end(&mut bytes).map_err(io)?;
        }
        Some(range) => {
            let (from, to) = byte_range(range, size).ok_or(StatusCode::RANGE_NOT_SATISFIABLE)?;
            file.seek(SeekFrom::Start(from)).map_err(io)?;
            file.take(to - from + 1).read_to_end(&mut bytes).map_err(io)?;
            response = response
                .status(StatusCode::PARTIAL_CONTENT)
                .header(header::CONTENT_RANGE, format!("bytes {from}-{to}/{size}"));
        }
    }
    response.body(bytes).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

fn byte_range(range: &str, size: u64) -> Option<(u64, u64)> {
    let (from, to) = range.strip_prefix("bytes=")?.split(',').next()?.split_once('-')?;
    let last = size.checked_sub(1)?;
    let (from, to) = match (from.trim().parse::<u64>().ok(), to.trim().parse::<u64>().ok()) {
        (Some(from), to) => (from, to.unwrap_or(last).min(last)),
        (None, Some(end)) => (size.saturating_sub(end), last),
        _ => return None,
    };
    (from <= to).then(|| (from, to.min(from + MAX_CHUNK - 1)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pieces_of_a_video() {
        assert_eq!(byte_range("bytes=0-", 100), Some((0, 99)));
        assert_eq!(byte_range("bytes=10-19", 100), Some((10, 19)));
        assert_eq!(byte_range("bytes=-5", 100), Some((95, 99)));
        assert_eq!(byte_range("bytes=0-", MAX_CHUNK * 3), Some((0, MAX_CHUNK - 1)));
        for bad in ["bytes=100-", "bytes=-", "bytes=9-3", "x"] {
            assert_eq!(byte_range(bad, 100), None, "{bad}");
        }
        assert_eq!(byte_range("bytes=0-", 0), None);
    }

    #[test]
    fn only_files_of_a_board() {
        let dir = tempfile::tempdir().unwrap();
        let store = Store::open(dir.path().to_path_buf()).unwrap();
        let id = store.new_board("x").unwrap();
        let file = store.add_bytes(&id, b"GIF89a....").unwrap().file;
        let ok = read(&store, &format!("/{id}/{file}"), Some("bytes=0-2")).unwrap();
        assert_eq!((ok.status(), ok.body().as_slice()), (StatusCode::PARTIAL_CONTENT, &b"GIF"[..]));
        for bad in [
            "/",
            "/x/y",
            &format!("/{id}/../board.json"),
            &format!("/{id}/..%2Fboard.json"),
            &format!("/{id}/"),
        ] {
            assert!(read(&store, bad, None).is_err(), "{bad}");
        }
    }
}
