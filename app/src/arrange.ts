import type { Item } from "./api";
import { bounds, centerOf, type Point } from "./geometry";

const GAP = 12;
const ROW_FILL = 0.92;
const MAX_ROW_GROWTH = 1.35;

const isSideways = (i: Item) => i.rot % 180 !== 0;
const widthOf = (i: Item) => (isSideways(i) ? i.h : i.w);
const heightOf = (i: Item) => (isSideways(i) ? i.w : i.h);
const ratioOf = (i: Item) => widthOf(i) / heightOf(i);
const byPosition = (a: Item, b: Item) => a.y - a.h / 2 - (b.y - b.h / 2) || a.x - b.x;

function splitIntoRows(pictures: Item[], rowHeight: number, width: number): Item[][] {
  const rows: Item[][] = [];
  let row: Item[] = [];
  let ratios = 0;
  for (const i of pictures) {
    row.push(i);
    ratios += ratioOf(i);
    if (ratios * rowHeight >= width * ROW_FILL) {
      rows.push(row);
      row = [];
      ratios = 0;
    }
  }
  if (row.length) rows.push(row);
  return rows;
}

export function arrange(items: Item[], center: Point, shape = 1.5): Item[] {
  const straight = items.map((i) => ({ ...i, rot: (Math.round(i.rot / 90) * 90) % 360 }));
  const pictures = straight.filter((i) => i.kind !== "note").sort(byPosition);
  const notes = straight.filter((i) => i.kind === "note").sort(byPosition);
  const heights = pictures.map(heightOf).sort((a, b) => a - b);
  const rowHeight = heights[Math.floor(heights.length / 2)] ?? 200;
  const totalWidth = pictures.reduce((sum, i) => sum + ratioOf(i), 0) * rowHeight;
  const width = Math.max(Math.sqrt(totalWidth * rowHeight * shape), ...notes.map(widthOf));

  const placed = new Map<string, Item>();
  let y = 0;
  for (const row of splitIntoRows(pictures, rowHeight, width)) {
    const ratios = row.reduce((sum, i) => sum + ratioOf(i), 0);
    const h = Math.min((width - GAP * (row.length - 1)) / ratios, rowHeight * MAX_ROW_GROWTH);
    let x = 0;
    for (const i of row) {
      const w = h * ratioOf(i);
      const scale = h / heightOf(i);
      placed.set(i.id, { ...i, x: x + w / 2, y: y + h / 2, w: i.w * scale, h: i.h * scale });
      x += w + GAP;
    }
    y += h + GAP;
  }

  let x = 0;
  let tallest = 0;
  for (const i of notes) {
    if (x && x + widthOf(i) > width) {
      x = 0;
      y += tallest + GAP;
      tallest = 0;
    }
    placed.set(i.id, { ...i, x: x + widthOf(i) / 2, y: y + heightOf(i) / 2 });
    x += widthOf(i) + GAP;
    tallest = Math.max(tallest, heightOf(i));
  }

  const box = bounds([...placed.values()]);
  if (!box) return items;
  const current = centerOf(box);
  return items.map((i) => {
    const p = placed.get(i.id)!;
    return { ...p, x: p.x + center.x - current.x, y: p.y + center.y - current.y };
  });
}
