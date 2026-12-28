import { useCallback, useMemo, useRef, useState } from "react";
import type { Item } from "../api";
import { bounds, fit, toWorld, type Point, type Size } from "../geometry";
import { useBoard } from "./useBoard";

const GLIDE_MS = 440;

export interface Viewport {
  size: Size;
  mouse: Point | null;
}

export type Workspace = ReturnType<typeof useWorkspace>;

export const newItemId = () => crypto.randomUUID().slice(0, 13);

export const isPicture = (i: Item) => i.kind !== "note";

export function useWorkspace(showToast: (message: string) => void) {
  const board = useBoard(showToast);
  const { items, latest, commit, fly } = board;
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [gliding, setGliding] = useState(false);
  const viewport = useRef<Viewport>({ size: { w: 960, h: 640 }, mouse: null });

  const select = useCallback((ids: string[]) => setSelected(new Set(ids)), []);
  const selectedItems = useMemo(() => items.filter((i) => selected.has(i.id)), [items, selected]);

  const showAll = useCallback(
    (which: Item[], maxZoom?: number) => {
      const box = bounds(which);
      if (box) fly(fit(box, viewport.current.size, maxZoom), viewport.current.size);
    },
    [fly]
  );

  const changeSelected = (change: (i: Item) => Item, only?: (i: Item) => boolean) => {
    const before = latest.current.items;
    const next = before.map((i) => (selected.has(i.id) && (!only || only(i)) ? change(i) : i));
    if (next.some((i, n) => i !== before[n])) commit(next);
  };

  const glideOnce = () => {
    setGliding(true);
    window.setTimeout(() => setGliding(false), GLIDE_MS);
  };

  const boardCenter = (): Point => {
    const { w, h } = viewport.current.size;
    return toWorld({ x: w / 2, y: h / 2 }, latest.current.view);
  };
  const mousePosition = (): Point =>
    viewport.current.mouse ? toWorld(viewport.current.mouse, latest.current.view) : boardCenter();

  return {
    board,
    viewport,
    selected,
    selectedItems,
    select,
    showAll,
    changeSelected,
    gliding,
    glideOnce,
    boardCenter,
    mousePosition,
  };
}
