import { invoke } from "@tauri-apps/api/core";

export type Kind = "image" | "gif" | "video" | "note";

export interface Item {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  file?: string;
  small?: string;
  flipX?: boolean;
  flipY?: boolean;
  grey?: boolean;
  crop?: Crop;
  paused?: boolean;
  sound?: boolean;
  text?: string;
  color?: string;
  size?: number;
  unit?: number;
  open?: number;
}
export type Crop = [number, number, number, number];
export interface View {
  x: number;
  y: number;
  z: number;
}
export interface Board {
  name: string;
  items: Item[];
  view: View | null;
}
export interface BoardInfo {
  id: string;
  name: string;
  count: number;
  changed: number;
}
export interface Hotkeys {
  show: string;
  add: string;
  through: string;
}
export interface Settings {
  hotkeys: Hotkeys;
  startWithWindows: boolean;
  tray: boolean;
  onTop: boolean;
  seeThrough: number;
  bare: boolean;
  grey: boolean;
  board: string;
}
export interface Start {
  settings: Settings;
  refusedHotkeys: string[];
  boards: BoardInfo[];
  through: boolean;
  addCopied: boolean;
  version: string;
}
export interface Added {
  file: string;
  kind: "image" | "gif" | "video";
}
export interface Arrived {
  added: Added[];
  text: string | null;
  problems: string[];
}

export const getStart = () => invoke<Start>("get_start");
export const listBoards = () => invoke<BoardInfo[]>("list_boards");
export const openBoard = (id: string) => invoke<Board>("open_board", { id });
export const saveBoard = (id: string, board: Board) => invoke<void>("save_board", { id, board });
export const newBoard = (name: string) => invoke<string>("new_board", { name });
export const renameBoard = (id: string, name: string) => invoke<void>("rename_board", { id, name });
export const deleteBoard = (id: string) => invoke<void>("delete_board", { id });
export const pickFiles = (board: string) => invoke<Arrived>("pick_files", { board });
export const addAddress = (board: string, address: string) => invoke<Added>("add_address", { board, address });
export const clipboardNumber = () => invoke<number>("clipboard_number");
export const paste = (board: string) => invoke<Arrived>("paste", { board });
export const copyFiles = (from: string, to: string, files: string[]) => invoke<void>("copy_files", { from, to, files });
export const saveSettings = (next: Settings) =>
  invoke<{ settings: Settings; refusedHotkeys: string[] }>("save_settings", { next });
export const pauseHotkeys = (paused: boolean) => invoke<void>("pause_hotkeys", { paused });
export const setThrough = (on: boolean) => invoke<void>("set_through", { on });
export const saved = () => invoke<void>("saved");
export const quit = () => invoke<void>("quit");

export const fileUrl = (board: string, file: string) => `http://ref.localhost/${board}/${file}`;

const UPLOAD_CHUNK = 4 << 20;
export async function uploadFile(board: string, file: File): Promise<Added> {
  const upload = await invoke<string>("start_upload");
  for (let at = 0; at < file.size; at += UPLOAD_CHUNK) {
    const bytes = new Uint8Array(await file.slice(at, at + UPLOAD_CHUNK).arrayBuffer());
    await invoke("upload", bytes, { headers: { "x-upload": upload } });
  }
  return invoke<Added>("finish_upload", { board, upload });
}
