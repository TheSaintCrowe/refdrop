import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Crop } from "../api";
import { applyDrag, type Drag } from "../dragging";
import { bounds, boxCorners, centerOf, clamp, corners, overlaps, screenRect, toScreen, toWorld, uncropped, type Box, type Point } from "../geometry";
import type { useBoard } from "../hooks/useBoard";
import type { Viewport } from "../hooks/useWorkspace";
import { fitNoteToText, noteScale, type NoteTool } from "../note";
import { CropBox } from "./CropBox";
import { ItemView } from "./ItemView";
import { SelectionFrame } from "./SelectionFrame";

export interface StageProps {
  board: ReturnType<typeof useBoard>;
  selected: Set<string>;
  onSelect: (ids: string[]) => void;
  editing: string | null;
  onEdit: (id: string | null) => void;
  onTool: (id: string, tool: NoteTool) => void;
  crop: { id: string; crop: Crop } | null;
  onCrop: (crop: Crop) => void;
  onZoomTo: (ids: string[]) => void;
  viewport: React.MutableRefObject<Viewport>;
  grey: boolean;
  justAdded: Set<string>;
  gliding: boolean;
  dotted: boolean;
  onMenu: (at: Point) => void;
}

export function Stage({ board, selected, onSelect, editing, onEdit, onTool, crop, onCrop, onZoomTo, viewport, grey, justAdded, gliding, dotted, onMenu }: StageProps) {
  const { items, view, latest, setView, zoomSmoothly, glide, stop, show, commit } = board;
  const root = useRef<HTMLDivElement | null>(null);
  const drag = useRef<Drag | null>(null);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [space, setSpace] = useState(false);
  const [panning, setPanning] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = root.current!;
    const measure = () => {
      viewport.current.size = { w: el.clientWidth, h: el.clientHeight };
      setSize(viewport.current.size);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = clamp(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY, -240, 240);
      zoomSmoothly(positionOf(e), Math.exp(-delta * (e.ctrlKey ? 0.008 : 0.0016)));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      watch.disconnect();
      el.removeEventListener("wheel", wheel);
    };
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.("input, textarea, button, dialog");
      if (e.code === "Space" && !typing) {
        e.preventDefault();
        setSpace(e.type === "keydown");
      }
    };
    const off = () => setSpace(false);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", off);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", off);
    };
  }, []);

  const positionOf = (e: { clientX: number; clientY: number }): Point => {
    const r = root.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const selectedItems = items.filter((i) => selected.has(i.id));
  const box = bounds(selectedItems);

  const onPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (drag.current || target.closest("textarea")) return;
    if (e.button === 0 && !space && !crop && target.closest("[data-tool]")) return;
    const from = positionOf(e);
    stop();
    if (e.button === 1 || e.button === 2 || space) {
      const under = target.closest<HTMLElement>("[data-item]")?.dataset.item;
      const right = e.button === 2 && !crop;
      if (right && under && !selected.has(under)) onSelect([under]);
      else if (right && !under && !target.closest("[data-grip]")) onSelect([]);
      drag.current = { kind: "pan", from, view: latest.current.view, right, moved: false, trail: [] };
    } else if (e.button !== 0 || crop) {
      return;
    } else {
      const grip = target.closest<HTMLElement>("[data-grip]")?.dataset.grip;
      const world = toWorld(from, latest.current.view);
      const before = latest.current.items;
      if (grip && box) {
        const middle = centerOf(box);
        if (grip === "turn") {
          drag.current = { kind: "turn", from: world, before, ids: selected, pivot: middle, moved: false };
        } else {
          const opposite = (Number(grip) + 2) % 4;
          const pivot = selectedItems.length === 1 ? corners(selectedItems[0])[opposite] : boxCorners(box)[opposite];
          drag.current = { kind: "scale", from: world, before, ids: selected, pivot, moved: false };
        }
      } else {
        const id = target.closest<HTMLElement>("[data-item]")?.dataset.item;
        if (id) {
          let ids = selected;
          let single: string | undefined;
          if (e.shiftKey) {
            ids = new Set(selected);
            if (!ids.delete(id)) ids.add(id);
            onSelect([...ids]);
          } else if (!selected.has(id)) {
            ids = new Set([id]);
            onSelect([id]);
          } else if (selected.size > 1) {
            single = id;
          }
          drag.current = { kind: "move", from: world, before, ids, pivot: world, moved: false, single };
        } else {
          drag.current = { kind: "box", from: world, keep: e.shiftKey ? [...selected] : [] };
          if (!e.shiftKey) onSelect([]);
        }
      }
    }
    if (!editing || target.closest<HTMLElement>("[data-item]")?.dataset.item !== editing) (document.activeElement as HTMLElement | null)?.blur?.();
    root.current!.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = positionOf(e);
    viewport.current.mouse = p;
    const d = drag.current;
    if (!d) return;
    if (d.kind === "pan") {
      if (!d.moved && Math.hypot(p.x - d.from.x, p.y - d.from.y) < 4) return;
      if (!d.moved) setPanning(true);
      d.moved = true;
      d.trail = [...d.trail.slice(-5), { ...p, t: performance.now() }];
      return setView({ ...d.view, x: d.view.x + p.x - d.from.x, y: d.view.y + p.y - d.from.y });
    }
    const v = latest.current.view;
    const world = toWorld(p, v);
    if (d.kind === "box") {
      const area = {
        l: Math.min(d.from.x, world.x),
        t: Math.min(d.from.y, world.y),
        r: Math.max(d.from.x, world.x),
        b: Math.max(d.from.y, world.y),
      };
      setMarquee(area);
      onSelect([...new Set([...d.keep, ...latest.current.items.filter((i) => overlaps(bounds([i])!, area)).map((i) => i.id)])]);
      return;
    }
    if (!d.moved && Math.hypot(world.x - d.from.x, world.y - d.from.y) * v.z < 3) return;
    d.moved = true;
    show(applyDrag(d, world, e.shiftKey));
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    setPanning(false);
    setMarquee(null);
    if (d?.kind === "pan") {
      const [a, b] = [d.trail[0], d.trail[d.trail.length - 1]];
      if (d.right && !d.moved) onMenu(d.from);
      else if (a && b && b.t > a.t && performance.now() - b.t < 50) glide(((b.x - a.x) / (b.t - a.t)) * 1000, ((b.y - a.y) / (b.t - a.t)) * 1000);
      return;
    }
    if (d && "before" in d) {
      if (d.moved && !editing) commit(latest.current.items, d.before);
      else if (d.single) onSelect([d.single]);
    }
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    if (crop || (e.target as HTMLElement).closest("[data-tool]")) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-item]");
    if (!el) return (e.target as HTMLElement).closest("textarea, [data-grip]") ? undefined : onZoomTo([]);
    if (el.dataset.kind === "note") onEdit(el.dataset.item!);
    else onZoomTo([el.dataset.item!]);
  };

  const margin = 150 / view.z;
  const a = toWorld({ x: 0, y: 0 }, view);
  const b = toWorld({ x: size.w, y: size.h }, view);
  const seen = { l: a.x - margin, t: a.y - margin, r: b.x + margin, b: b.y + margin };
  const dots = window.devicePixelRatio * view.z;
  const gap = 32 * view.z * 2 ** Math.round(-Math.log2(view.z));
  const onText = useRef((id: string, text: string) =>
    show(latest.current.items.map((i) => (i.id === id ? fitNoteToText({ ...i, text }) : i)))
  ).current;
  const latestOnTool = useRef(onTool);
  latestOnTool.current = onTool;
  const tool = useRef((id: string, t: NoteTool) => latestOnTool.current(id, t)).current;

  return (
    <div
      ref={root}
      data-testid="stage"
      className="absolute inset-0 overflow-hidden touch-none"
      style={{
        cursor: panning ? "grabbing" : space ? "grab" : undefined,
        ...(dotted
          ? {
              backgroundImage: "radial-gradient(circle, rgba(255,255,255,.055) 1px, transparent 1.4px)",
              backgroundSize: `${gap}px ${gap}px`,
              backgroundPosition: `${view.x}px ${view.y}px`,
            }
          : {}),
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => (viewport.current.mouse = null)}
      onDoubleClick={onDoubleClick}
      onContextMenu={(e) => e.preventDefault()}
      onMouseDown={(e) => e.button === 1 && e.preventDefault()}
    >
      <div
        className={`absolute left-0 top-0 h-0 w-0 ${gliding ? "gliding" : ""}`}
        style={{
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`,
          transformOrigin: "0 0",
          filter: grey ? "grayscale(1)" : undefined,
        }}
      >
        {items
          .filter((i) => i.id !== crop?.id && (i.id === editing || overlaps(bounds([i])!, seen)))
          .map((i) => (
            <ItemView
              key={i.id}
              item={i}
              board={board.id}
              big={i.kind === "note" ? noteScale(i) * view.z > 0.45 : Math.max(uncropped(i).w, uncropped(i).h) * dots > 1100}
              editing={editing === i.id}
              fresh={justAdded.has(i.id)}
              onText={onText}
              onTool={tool}
            />
          ))}
      </div>

      {crop ? (
        <CropBox item={items.find((i) => i.id === crop.id)!} board={board.id} view={view} crop={crop.crop} onCrop={onCrop} />
      ) : (
        !gliding && <SelectionFrame items={selectedItems} box={box} view={view} editing={!!editing} />
      )}
      {marquee && (
        <div
          className="pointer-events-none absolute rounded-lg bg-[#8AB4FF]/15 ring-1 ring-inset ring-[#8AB4FF]/60"
          style={screenRect(toScreen({ x: marquee.l, y: marquee.t }, view), toScreen({ x: marquee.r, y: marquee.b }, view))}
        />
      )}
    </div>
  );
}
