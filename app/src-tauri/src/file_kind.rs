pub fn sniff(start: &[u8]) -> Option<(&'static str, &'static str, &'static str)> {
    let at = |i: usize, what: &[u8]| start.get(i..i + what.len()) == Some(what);
    Some(match () {
        _ if at(0, b"\x89PNG\r\n") => ("png", "image", "image/png"),
        _ if at(0, b"\xFF\xD8\xFF") => ("jpg", "image", "image/jpeg"),
        _ if at(0, b"GIF8") => ("gif", "gif", "image/gif"),
        _ if at(0, b"RIFF") && at(8, b"WEBP") => ("webp", "image", "image/webp"),
        _ if at(4, b"ftypavif") || at(4, b"ftypavis") => ("avif", "image", "image/avif"),
        _ if at(4, b"ftypheic") || at(4, b"ftypmif1") => return None,
        _ if at(4, b"ftyp") => ("mp4", "video", "video/mp4"),
        _ if at(0, b"\x1A\x45\xDF\xA3") => ("webm", "video", "video/webm"),
        _ if at(0, b"BM") && at(6, &[0; 4]) => ("bmp", "image", "image/bmp"),
        _ => return None,
    })
}

pub fn mime(file: &str) -> &'static str {
    match file.rsplit('.').next().unwrap_or("") {
        "png" => "image/png",
        "jpg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "avif" => "image/avif",
        "bmp" => "image/bmp",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_the_common_kinds() {
        let kind = |b: &[u8]| sniff(b).map(|s| (s.0, s.1));
        assert_eq!(kind(b"GIF89a"), Some(("gif", "gif")));
        assert_eq!(kind(b"RIFF\0\0\0\0WEBPVP8"), Some(("webp", "image")));
        assert_eq!(kind(b"\0\0\0\x20ftypisom"), Some(("mp4", "video")));
        assert_eq!(kind(b"\0\0\0\x20ftypavif"), Some(("avif", "image")));
        assert_eq!(kind(b"MZ"), None);
        assert_eq!(kind(b""), None);
    }
}
