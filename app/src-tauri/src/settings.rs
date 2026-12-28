use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Hotkeys {
    pub show: String,
    pub add: String,
    pub through: String,
}

impl Default for Hotkeys {
    fn default() -> Self {
        Self { show: "Ctrl+Alt+B".into(), add: "Ctrl+Alt+V".into(), through: "Ctrl+Alt+T".into() }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Frame {
    pub x: i32,
    pub y: i32,
    pub w: u32,
    pub h: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub hotkeys: Hotkeys,
    pub start_with_windows: bool,
    pub tray: bool,
    pub on_top: bool,
    pub see_through: u8,
    pub bare: bool,
    pub grey: bool,
    pub board: String,
    pub frame: Option<Frame>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            hotkeys: Hotkeys::default(),
            start_with_windows: false,
            tray: true,
            on_top: true,
            see_through: 0,
            bare: false,
            grey: false,
            board: String::new(),
            frame: None,
        }
    }
}
