use std::path::Path;
use windows_sys::Win32::Foundation::{GetLastError, ERROR_ALREADY_EXISTS, ERROR_FILE_NOT_FOUND};
use windows_sys::Win32::Storage::FileSystem::GetDriveTypeW;
use windows_sys::Win32::System::Registry::*;
use windows_sys::Win32::System::Threading::*;
use windows_sys::Win32::UI::Shell::*;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    AllowSetForegroundWindow, MessageBoxW, ASFW_ANY, MB_ICONWARNING,
};

pub fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain(std::iter::once(0)).collect()
}

fn event_name(what: &str) -> Vec<u16> {
    let copy = crate::store::separate_profile()
        .map(|d| format!("-{}", d.to_string_lossy().replace(['\\', '/', ':'], "-")))
        .unwrap_or_default();
    wide(&format!("Local\\{what}{copy}"))
}

pub fn claim_single_instance(open: impl Fn() + Send + 'static) -> bool {
    unsafe {
        let event = CreateEventW(std::ptr::null(), 0, 0, event_name("RefDrop-Open").as_ptr());
        if event.is_null() {
            return true;
        }
        if GetLastError() == ERROR_ALREADY_EXISTS {
            AllowSetForegroundWindow(ASFW_ANY);
            SetEvent(event);
            return false;
        }
        let event = event as isize;
        std::thread::spawn(move || {
            while WaitForSingleObject(event as _, INFINITE) == 0 {
                open();
            }
        });
        true
    }
}

pub fn listen_for_quit(on_quit: impl FnOnce() + Send + 'static) {
    let name = event_name("StudioApps-Quit-refdrop");
    std::thread::spawn(move || unsafe {
        let event = CreateEventW(std::ptr::null(), 0, 0, name.as_ptr());
        if !event.is_null() && WaitForSingleObject(event, INFINITE) == 0 {
            on_quit();
        }
    });
}

pub fn show_warning(message: &str) {
    unsafe {
        MessageBoxW(std::ptr::null_mut(), wide(message).as_ptr(), wide("RefDrop").as_ptr(), MB_ICONWARNING);
    }
}

pub fn start_with_windows(on: bool) -> Result<(), String> {
    if crate::store::separate_profile().is_some() {
        return Ok(());
    }
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let command = wide(&format!("\"{}\" --background", exe.display()));
    let (key, name) = (wide("Software\\Microsoft\\Windows\\CurrentVersion\\Run"), wide("RefDrop"));
    let code = unsafe {
        if on {
            let size = (command.len() * 2) as u32;
            RegSetKeyValueW(
                HKEY_CURRENT_USER,
                key.as_ptr(),
                name.as_ptr(),
                REG_SZ,
                command.as_ptr() as _,
                size,
            )
        } else {
            match RegDeleteKeyValueW(HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr()) {
                ERROR_FILE_NOT_FOUND => 0,
                code => code,
            }
        }
    };
    if code == 0 {
        Ok(())
    } else {
        Err(format!("Windows refused to change that (code {code})"))
    }
}

pub fn to_recycle_bin(what: &Path) -> Result<(), String> {
    let drive: String = what.to_string_lossy().chars().take(3).collect();
    if unsafe { GetDriveTypeW(wide(&drive).as_ptr()) } != 3 {
        return Err("that drive has no Recycle Bin".into());
    }
    let mut from = wide(&what.to_string_lossy());
    from.push(0);
    let code = unsafe {
        let mut op: SHFILEOPSTRUCTW = std::mem::zeroed();
        op.wFunc = FO_DELETE;
        op.pFrom = from.as_ptr();
        op.fFlags =
            (FOF_ALLOWUNDO | FOF_NOCONFIRMATION | FOF_SILENT | FOF_NOERRORUI | FOF_WANTNUKEWARNING) as u16;
        SHFileOperationW(&mut op)
    };
    if code == 0 && !what.exists() {
        Ok(())
    } else {
        Err(format!("Windows didn't move it to the Recycle Bin (code {code})"))
    }
}
