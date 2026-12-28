import { useRef } from "react";
import type { Crop, Item, View } from "../api";
import { clamp, rotate, toScreen, uncropped } from "../geometry";
import { ItemView } from "./ItemView";

export function CropBox({ item, board, view, crop, onCrop }: { item: Item; board: string; view: View; crop: Crop; onCrop: (c: Crop) => void }) {
  const all = uncropped(item);
  const w = all.w * view.z;
  const h = all.h * view.z;
  const middle = toScreen(all, view);
  const start = useRef<{ x: number; y: number; crop: Crop; edges: string } | null>(null);
  const [l, t, r, b] = crop;

  const startDrag = (edges: string) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, crop, edges };
  };
  const drag = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    const d = rotate({ x: e.clientX - s.x, y: e.clientY - s.y }, -item.rot);
    const dx = (d.x * (item.flipX ? -1 : 1)) / w;
    const dy = (d.y * (item.flipY ? -1 : 1)) / h;
    const minSize = [Math.min(0.5, 12 / w), Math.min(0.5, 12 / h)];
    const next = [...s.crop] as Crop;
    if (s.edges === "all") {
      const mx = clamp(dx, -s.crop[0], s.crop[2]);
      const my = clamp(dy, -s.crop[1], s.crop[3]);
      return onCrop([s.crop[0] + mx, s.crop[1] + my, s.crop[2] - mx, s.crop[3] - my]);
    }
    if (s.edges.includes("l")) next[0] = clamp(s.crop[0] + dx, 0, 1 - s.crop[2] - minSize[0]);
    if (s.edges.includes("r")) next[2] = clamp(s.crop[2] - dx, 0, 1 - s.crop[0] - minSize[0]);
    if (s.edges.includes("t")) next[1] = clamp(s.crop[1] + dy, 0, 1 - s.crop[3] - minSize[1]);
    if (s.edges.includes("b")) next[3] = clamp(s.crop[3] - dy, 0, 1 - s.crop[1] - minSize[1]);
    onCrop(next);
  };
  const grips: [string, string, string][] = [
    ["lt", "left-0 top-0 h-5 w-5 -translate-x-1/2 -translate-y-1/2", "nwse-resize"],
    ["rt", "right-0 top-0 h-5 w-5 translate-x-1/2 -translate-y-1/2", "nesw-resize"],
    ["rb", "right-0 bottom-0 h-5 w-5 translate-x-1/2 translate-y-1/2", "nwse-resize"],
    ["lb", "left-0 bottom-0 h-5 w-5 -translate-x-1/2 translate-y-1/2", "nesw-resize"],
    ["l", "left-0 top-3 bottom-3 w-3 -translate-x-1/2", "ew-resize"],
    ["r", "right-0 top-3 bottom-3 w-3 translate-x-1/2", "ew-resize"],
    ["t", "top-0 left-3 right-3 h-3 -translate-y-1/2", "ns-resize"],
    ["b", "bottom-0 left-3 right-3 h-3 translate-y-1/2", "ns-resize"],
  ];
  const plain: Item = { ...item, id: "crop", x: w / 2, y: h / 2, w, h, rot: 0, crop: undefined, flipX: false, flipY: false };
  return (
    <div
      data-testid="crop"
      className="absolute"
      style={{
        left: middle.x - w / 2,
        top: middle.y - h / 2,
        width: w,
        height: h,
        transform: `rotate(${item.rot}deg) scale(${item.flipX ? -1 : 1}, ${item.flipY ? -1 : 1})`,
      }}
      onPointerMove={drag}
      onPointerUp={() => (start.current = null)}
      onPointerCancel={() => (start.current = null)}
    >
      <ItemView item={plain} board={board} big editing={false} onText={() => undefined} onTool={() => undefined} />
      <div className="absolute inset-0 overflow-hidden">
        <div
          data-testid="crop-keep"
          className="absolute cursor-move rounded-lg ring-2 ring-white"
          style={{ left: `${l * 100}%`, top: `${t * 100}%`, right: `${r * 100}%`, bottom: `${b * 100}%`, boxShadow: "0 0 0 9999px rgba(14,14,17,.7)" }}
          onPointerDown={startDrag("all")}
        />
      </div>
      <div className="pointer-events-none absolute" style={{ left: `${l * 100}%`, top: `${t * 100}%`, right: `${r * 100}%`, bottom: `${b * 100}%` }}>
        {grips.map(([edges, where, cursor]) => (
          <div
            key={edges}
            data-crop={edges}
            onPointerDown={startDrag(edges)}
            className={`pointer-events-auto absolute flex items-center justify-center ${where}`}
            style={{ cursor }}
          >
            <span className={`rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,.45)] ${edges.length === 2 ? "h-3.5 w-3.5" : "lr".includes(edges) ? "h-7 max-h-[60%] w-1.5" : "h-1.5 w-7 max-w-[60%]"}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
