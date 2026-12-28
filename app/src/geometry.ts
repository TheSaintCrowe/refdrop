import type { Crop, Item, View } from "./api";

export interface Point {
  x: number;
  y: number;
}
export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface Size {
  w: number;
  h: number;
}

export const MIN_ZOOM = 0.02;
export const MAX_ZOOM = 40;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function rotate(p: Point, degrees: number): Point {
  const a = (degrees * Math.PI) / 180;
  return { x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) };
}

export function corners(i: Item): Point[] {
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const p = rotate({ x: (a * i.w) / 2, y: (b * i.h) / 2 }, i.rot);
    return { x: i.x + p.x, y: i.y + p.y };
  });
}

export const boxCorners = (b: Box): Point[] => [
  { x: b.l, y: b.t },
  { x: b.r, y: b.t },
  { x: b.r, y: b.b },
  { x: b.l, y: b.b },
];

export const centerOf = (b: Box): Point => ({ x: (b.l + b.r) / 2, y: (b.t + b.b) / 2 });

export const screenRect = (a: Point, b: Point) => ({ left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y });

export function bounds(items: Item[]): Box | null {
  if (!items.length) return null;
  const all = items.flatMap(corners);
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  return { l: Math.min(...xs), t: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) };
}

export const overlaps = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

export const toWorld = (p: Point, v: View): Point => ({ x: (p.x - v.x) / v.z, y: (p.y - v.y) / v.z });
export const toScreen = (p: Point, v: View): Point => ({ x: p.x * v.z + v.x, y: p.y * v.z + v.y });

export function zoomAt(v: View, at: Point, factor: number): View {
  const z = clamp(v.z * factor, MIN_ZOOM, MAX_ZOOM);
  return { z, x: at.x - ((at.x - v.x) * z) / v.z, y: at.y - ((at.y - v.y) * z) / v.z };
}

export function fit(box: Box, size: Size, maxZoom = 1.5): View {
  const pad = Math.min(48, size.w * 0.08);
  const z = clamp(
    Math.min((size.w - pad * 2) / Math.max(1, box.r - box.l), (size.h - pad * 2) / Math.max(1, box.b - box.t)),
    MIN_ZOOM,
    maxZoom
  );
  return { z, x: size.w / 2 - ((box.l + box.r) / 2) * z, y: size.h / 2 - ((box.t + box.b) / 2) * z };
}

export function scaleAbout(i: Item, pivot: Point, s: number): Item {
  return {
    ...i,
    x: pivot.x + (i.x - pivot.x) * s,
    y: pivot.y + (i.y - pivot.y) * s,
    w: i.w * s,
    h: i.h * s,
    ...(i.kind === "note" ? { size: (i.size ?? 18) * s, unit: (i.unit ?? 1) * s, open: i.open && i.open * s } : {}),
  };
}

export function turnAbout(i: Item, pivot: Point, degrees: number): Item {
  const p = rotate({ x: i.x - pivot.x, y: i.y - pivot.y }, degrees);
  return { ...i, x: pivot.x + p.x, y: pivot.y + p.y, rot: (((i.rot + degrees) % 360) + 360) % 360 };
}

const NO_CROP: Crop = [0, 0, 0, 0];

export function uncropped(i: Item): { x: number; y: number; w: number; h: number } {
  const [l, t, r, b] = i.crop ?? NO_CROP;
  const w = i.w / (1 - l - r);
  const h = i.h / (1 - t - b);
  const shift = cropOffset(i, [l, t, r, b], w, h);
  return { x: i.x - shift.x, y: i.y - shift.y, w, h };
}

function cropOffset(i: Item, [l, t, r, b]: Crop, w: number, h: number): Point {
  return rotate({ x: ((l - r) / 2) * w * (i.flipX ? -1 : 1), y: ((t - b) / 2) * h * (i.flipY ? -1 : 1) }, i.rot);
}

export function withCrop(i: Item, crop: Crop): Item {
  const all = uncropped(i);
  const shift = cropOffset(i, crop, all.w, all.h);
  const none = crop.every((c) => c < 0.0005);
  return {
    ...i,
    x: all.x + shift.x,
    y: all.y + shift.y,
    w: all.w * (1 - crop[0] - crop[2]),
    h: all.h * (1 - crop[1] - crop[3]),
    crop: none ? undefined : crop,
  };
}
