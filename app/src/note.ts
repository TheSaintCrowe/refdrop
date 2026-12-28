import type { Item } from "./api";
import { rotate } from "./geometry";

export const NOTE_COLORS: Record<string, { back: string; dot: string; bar: string; ink: string }> = {
  dark: { back: "#2F3036", dot: "#45464E", bar: "#393A41", ink: "#E6E6EA" },
  white: { back: "#E9E7E2", dot: "#F8F6F1", bar: "#DDDAD3", ink: "#35332F" },
  yellow: { back: "#E9E0C8", dot: "#DEC47C", bar: "#DDD2B5", ink: "#3C3522" },
  green: { back: "#D0DBCD", dot: "#9CBF98", bar: "#C1CFBE", ink: "#28352A" },
  blue: { back: "#CCD7E1", dot: "#93B3D0", bar: "#BCCAD7", ink: "#25323E" },
  lilac: { back: "#D9D3E3", dot: "#B3A0D0", bar: "#CBC3D8", ink: "#332D3F" },
  pink: { back: "#E6D3D3", dot: "#D99FA4", bar: "#DAC3C4", ink: "#402D2F" },
};
export const noteColor = (i: Item) => NOTE_COLORS[i.color ?? "dark"] ?? NOTE_COLORS.dark;

export const BAR_HEIGHT = 38;
export const TEXT_PADDING = "12px 16px 16px";
export const TEXT_SIZES = [15, 18, 24];
const MIN_WIDTH = 200;
const MIN_TEXT_HEIGHT = 72;

export type NoteTool = "size" | "fold" | "edit" | "done" | "delete" | { color: string };

export const noteScale = (i: Item) => i.unit ?? (i.size ?? 18) / 18;
export const textSize = (i: Item) => (i.size ?? 18) / noteScale(i);

let ruler: HTMLDivElement | null = null;
function heightOf(i: Item): number {
  if (!ruler) {
    ruler = document.createElement("div");
    ruler.style.cssText = `position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;contain:layout;box-sizing:border-box;white-space:pre-wrap;overflow-wrap:break-word;line-height:1.4;padding:${TEXT_PADDING}`;
    document.body.append(ruler);
  }
  ruler.style.width = `${i.w / noteScale(i)}px`;
  ruler.style.fontSize = `${textSize(i)}px`;
  ruler.textContent = `${i.text ?? ""}\u200b`;
  const h = ruler.getBoundingClientRect().height;
  ruler.textContent = "";
  return (BAR_HEIGHT + Math.max(MIN_TEXT_HEIGHT, Math.ceil(h))) * noteScale(i);
}

function withHeight(i: Item, h: number, edge = 1): Item {
  const p = rotate({ x: 0, y: (edge * (h - i.h)) / 2 }, i.rot);
  return { ...i, x: i.x + p.x, y: i.y + p.y, h };
}

export const fitNoteToText = (i: Item): Item => (i.open ? { ...i, open: heightOf(i) } : withHeight(i, heightOf(i)));

export function foldNote(i: Item): Item {
  return i.open ? withHeight({ ...i, open: undefined }, heightOf(i)) : withHeight({ ...i, open: i.h }, BAR_HEIGHT * noteScale(i));
}

export function nextTextSize(i: Item): Item {
  const now = textSize(i);
  const next = TEXT_SIZES.find((s) => s > now + 0.5) ?? TEXT_SIZES[0];
  return fitNoteToText({ ...i, unit: noteScale(i), size: next * noteScale(i) });
}

export function upgradeNote(i: Item): Item {
  if (i.kind !== "note" || i.unit) return i;
  const unit = noteScale(i);
  const next = { ...i, unit, w: Math.max(i.w, MIN_WIDTH * unit) };
  return withHeight(next, heightOf(next), -1);
}

const LAST_COLOR_KEY = "note-color";
export const lastColor = () => localStorage.getItem(LAST_COLOR_KEY) ?? "dark";
export const rememberColor = (name: string) => localStorage.setItem(LAST_COLOR_KEY, name);

export const newNote = (id: string, text: string, x: number, y: number, w: number, unit = 1): Item => {
  const note: Item = { id, kind: "note", text, x, y, w: Math.max(w, MIN_WIDTH) * unit, h: 0, rot: 0, size: 18 * unit, unit, color: lastColor() };
  return { ...note, h: heightOf(note) };
};
