import type { Item, View } from "./api";
import { scaleAbout, turnAbout, type Point } from "./geometry";

const MIN_ITEM_SIZE = 8;
const TURN_STEP = 15;
const SNAP_WITHIN = 2;

export interface ItemDrag {
  kind: "move" | "scale" | "turn";
  from: Point;
  before: Item[];
  ids: Set<string>;
  pivot: Point;
  moved: boolean;
  single?: string;
}

export type Drag =
  | ItemDrag
  | { kind: "pan"; from: Point; view: View; right: boolean; moved: boolean; trail: { x: number; y: number; t: number }[] }
  | { kind: "box"; from: Point; keep: string[] };

function moveTo(drag: ItemDrag, to: Point, straight: boolean) {
  let dx = to.x - drag.from.x;
  let dy = to.y - drag.from.y;
  if (straight && Math.abs(dx) > Math.abs(dy)) dy = 0;
  else if (straight) dx = 0;
  return (i: Item): Item => ({ ...i, x: i.x + dx, y: i.y + dy });
}

function scaleTo(drag: ItemDrag, to: Point) {
  const { from, pivot, before, ids } = drag;
  const a = { x: from.x - pivot.x, y: from.y - pivot.y };
  const b = { x: to.x - pivot.x, y: to.y - pivot.y };
  const smallest = Math.max(...before.filter((i) => ids.has(i.id)).map((i) => MIN_ITEM_SIZE / Math.min(i.w, i.h)));
  const scale = Math.max((a.x * b.x + a.y * b.y) / (a.x * a.x + a.y * a.y || 1), Math.min(1, smallest));
  return (i: Item) => scaleAbout(i, pivot, scale);
}

function turnTo(drag: ItemDrag, to: Point, inSteps: boolean) {
  const { from, pivot, before, ids } = drag;
  const angleOf = (p: Point) => (Math.atan2(p.y - pivot.y, p.x - pivot.x) * 180) / Math.PI;
  const only = ids.size === 1 ? before.find((i) => ids.has(i.id)) : undefined;
  const start = only?.rot ?? 0;
  let degrees = angleOf(to) - angleOf(from);
  const offStraight = Math.abs(((((start + degrees) % 90) + 135) % 90) - 45);
  if (inSteps) degrees = Math.round((start + degrees) / TURN_STEP) * TURN_STEP - start;
  else if (offStraight < SNAP_WITHIN) degrees = Math.round((start + degrees) / 90) * 90 - start;
  return (i: Item) => turnAbout(i, pivot, degrees);
}

export function applyDrag(drag: ItemDrag, to: Point, shiftKey: boolean): Item[] {
  const change =
    drag.kind === "move" ? moveTo(drag, to, shiftKey) : drag.kind === "scale" ? scaleTo(drag, to) : turnTo(drag, to, shiftKey);
  return drag.before.map((i) => (drag.ids.has(i.id) ? change(i) : i));
}
