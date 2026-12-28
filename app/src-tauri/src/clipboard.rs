use crate::system::wide;
use std::path::PathBuf;
use windows_sys::Win32::System::DataExchange::*;
use windows_sys::Win32::System::Memory::{GlobalLock, GlobalSize, GlobalUnlock};
use windows_sys::Win32::UI::Shell::DragQueryFileW;

const CF_DIB: u32 = 8;
const CF_UNICODETEXT: u32 = 13;
const CF_HDROP: u32 = 15;

#[derive(Debug, PartialEq)]
pub enum Copied {
    Files(Vec<PathBuf>),
    Picture(Vec<u8>),
    Text(String),
    Nothing,
}

pub fn sequence_number() -> u32 {
    unsafe { GetClipboardSequenceNumber() }
}

pub fn read() -> Result<Copied, String> {
    unsafe {
        let mut tries = 0;
        while OpenClipboard(std::ptr::null_mut()) == 0 {
            tries += 1;
            if tries == 15 {
                return Err("Another program is using the clipboard. Try again".into());
            }
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
        let copied = read_open_clipboard();
        CloseClipboard();
        match copied {
            RawContents::Dib(dib) => dib_to_png(&dib).map(Copied::Picture),
            RawContents::Ready(copied) => Ok(copied),
        }
    }
}

enum RawContents {
    Dib(Vec<u8>),
    Ready(Copied),
}

unsafe fn read_open_clipboard() -> RawContents {
    let drop = GetClipboardData(CF_HDROP);
    if !drop.is_null() {
        let count = DragQueryFileW(drop, u32::MAX, std::ptr::null_mut(), 0);
        let files = (0..count).map(|i| {
            let mut name = vec![0u16; DragQueryFileW(drop, i, std::ptr::null_mut(), 0) as usize + 1];
            let len = DragQueryFileW(drop, i, name.as_mut_ptr(), name.len() as u32) as usize;
            PathBuf::from(String::from_utf16_lossy(&name[..len]))
        });
        return RawContents::Ready(Copied::Files(files.collect()));
    }
    if let Some(png) = read_format(RegisterClipboardFormatW(wide("PNG").as_ptr())) {
        return RawContents::Ready(Copied::Picture(png));
    }
    if let Some(dib) = read_format(CF_DIB) {
        return RawContents::Dib(dib);
    }
    if let Some(text) = read_format(CF_UNICODETEXT) {
        let units: Vec<u16> =
            text.chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).take_while(|u| *u != 0).collect();
        return RawContents::Ready(Copied::Text(String::from_utf16_lossy(&units)));
    }
    RawContents::Ready(Copied::Nothing)
}

unsafe fn read_format(format: u32) -> Option<Vec<u8>> {
    let handle = GetClipboardData(format);
    if handle.is_null() {
        return None;
    }
    let start = GlobalLock(handle) as *const u8;
    if start.is_null() {
        return None;
    }
    let copy = std::slice::from_raw_parts(start, GlobalSize(handle)).to_vec();
    GlobalUnlock(handle);
    Some(copy)
}

fn dib_to_png(dib: &[u8]) -> Result<Vec<u8>, String> {
    let bad = "The copied picture can't be read";
    let u32_at =
        |i: usize| dib.get(i..i + 4).map(|b| u32::from_le_bytes([b[0], b[1], b[2], b[3]])).ok_or(bad);
    let (header, compression, used) = (u32_at(0)?, u32_at(16)?, u32_at(32)?);
    let bits = u16::from_le_bytes([*dib.get(14).ok_or(bad)?, *dib.get(15).ok_or(bad)?]);
    let masks = if header == 40 && compression == 3 { 12 } else { 0 };
    let colors = if used == 0 && bits <= 8 { 1 << bits } else { used };
    let pixels = colors
        .checked_mul(4)
        .and_then(|c| c.checked_add(14 + masks))
        .and_then(|c| c.checked_add(header))
        .ok_or(bad)?;
    let mut file = Vec::with_capacity(dib.len() + 14);
    file.extend_from_slice(b"BM");
    file.extend_from_slice(&(dib.len() as u32 + 14).to_le_bytes());
    file.extend_from_slice(&[0; 4]);
    file.extend_from_slice(&pixels.to_le_bytes());
    file.extend_from_slice(dib);
    let picture = image::load_from_memory_with_format(&file, image::ImageFormat::Bmp).map_err(|_| bad)?;
    let mut png = std::io::Cursor::new(Vec::new());
    picture.write_to(&mut png, image::ImageFormat::Png).map_err(|e| e.to_string())?;
    Ok(png.into_inner())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_old_style_picture_becomes_a_png() {
        let mut dib = Vec::new();
        for n in [40u32, 1, 2, 1 | 24 << 16, 0, 8, 0, 0, 0, 0] {
            dib.extend_from_slice(&n.to_le_bytes());
        }
        dib.extend_from_slice(&[255, 0, 0, 0, 0, 0, 255, 0]);
        let png = image::load_from_memory(&dib_to_png(&dib).unwrap()).unwrap().to_rgb8();
        assert_eq!((png.get_pixel(0, 0).0, png.get_pixel(0, 1).0), ([255, 0, 0], [0, 0, 255]));
        for cut in [0, 10, 20, 39] {
            assert!(dib_to_png(&dib[..cut]).is_err());
        }
    }

    #[test]
    #[ignore = "takes over the clipboard, run it on its own"]
    fn real_clipboard() {
        use windows_sys::Win32::System::Memory::{GlobalAlloc, GMEM_MOVEABLE};
        use windows_sys::Win32::System::StationsAndDesktops::*;
        let put = |format: u32, bytes: &[u8]| unsafe {
            assert!(OpenClipboard(std::ptr::null_mut()) != 0 && EmptyClipboard() != 0);
            let memory = GlobalAlloc(GMEM_MOVEABLE, bytes.len());
            std::ptr::copy_nonoverlapping(bytes.as_ptr(), GlobalLock(memory) as *mut u8, bytes.len());
            GlobalUnlock(memory);
            assert!(!SetClipboardData(format, memory).is_null());
            CloseClipboard();
        };
        let units = |t: &str| wide(t).iter().flat_map(|u| u.to_le_bytes()).collect::<Vec<u8>>();
        unsafe {
            let own = CreateWindowStationW(std::ptr::null(), 0, 0x37F, std::ptr::null());
            assert!(!own.is_null() && SetProcessWindowStation(own) != 0, "no station of its own, stopping");
        }
        assert_eq!(read().unwrap(), Copied::Nothing);
        put(CF_UNICODETEXT, &units("héllo"));
        assert_eq!(read().unwrap(), Copied::Text("héllo".into()));
        put(unsafe { RegisterClipboardFormatW(wide("PNG").as_ptr()) }, b"\x89PNG data");
        assert!(matches!(read().unwrap(), Copied::Picture(p) if p.starts_with(b"\x89PNG data")));
        let mut files = vec![20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
        files.extend(units("C:\\a b\\é.png"));
        files.extend(units("C:\\two.gif"));
        files.extend([0, 0]);
        put(CF_HDROP, &files);
        assert_eq!(read().unwrap(), Copied::Files(vec!["C:\\a b\\é.png".into(), "C:\\two.gif".into()]));
    }
}
