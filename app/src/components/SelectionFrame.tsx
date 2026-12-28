import type { Item, View } from "../api";
import { boxCorners, corners, screenRect, toScreen, type Box } from "../geometry";
import { cornerRadius } from "./ItemView";

export function SelectionFrame({ items, box, view, editing }: { items: Item[]; box: Box | null; view: View; editing: boolean }) {
  if (!box) return null;
  const grips = (items.length === 1 ? corners(items[0]) : boxCorners(box)).map((c) => toScreen(c, view));
  const top = { x: (grips[0].x + grips[1].x) / 2, y: (grips[0].y + grips[1].y) / 2 };
  const away = Math.hypot(grips[0].x - grips[3].x, grips[0].y - grips[3].y) || 1;
  const knob = { x: top.x + ((grips[0].x - grips[3].x) / away) * 26, y: top.y + ((grips[0].y - grips[3].y) / away) * 26 };
  const turned = items.length === 1 ? items[0].rot : 0;
  return (
    <>
      {items.map((i) => {
        const middle = toScreen(i, view);
        const [w, h] = [i.w * view.z, i.h * view.z];
        return (
          <div
            key={i.id}
            className="pointer-events-none absolute ring-2 ring-[#8AB4FF]"
            style={{ left: middle.x - w / 2, top: middle.y - h / 2, width: w, height: h, borderRadius: cornerRadius(i) * view.z, transform: `rotate(${i.rot}deg)` }}
          />
        );
      })}
      {items.length > 1 && (
        <div className="pointer-events-none absolute rounded-lg ring-1 ring-[#8AB4FF]/50" style={screenRect(toScreen({ x: box.l, y: box.t }, view), toScreen({ x: box.r, y: box.b }, view))} />
      )}
      {!editing &&
        grips.map((g, n) => (
          <div
            key={n}
            data-grip={n}
            className="absolute flex h-6 w-6 items-center justify-center"
            style={{ left: g.x - 12, top: g.y - 12, cursor: Math.round((turned + (n % 2 ? 0 : 90)) / 90) % 2 ? "nwse-resize" : "nesw-resize" }}
          >
            <span className="h-3 w-3 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,.45)]" />
          </div>
        ))}
      {!editing && (
        <div data-grip="turn" title="Turn. Hold Shift for steps" className="absolute flex h-7 w-7 cursor-grab items-center justify-center" style={{ left: knob.x - 14, top: knob.y - 14 }}>
          <span className="h-3 w-3 rounded-full bg-[#8AB4FF] shadow-[0_1px_4px_rgba(0,0,0,.45)] ring-2 ring-white" />
        </div>
      )}
    </>
  );
}
