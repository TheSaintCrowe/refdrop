import { useCallback, useEffect, useRef, useState } from "react";
import { openBoard, saveBoard, type Item, type View } from "../api";
import { upgradeNote } from "../note";
import { START_VIEW, useCamera } from "./useCamera";

const UNDO_STEPS = 100;

export function useBoard(showToast: (message: string) => void) {
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const latest = useRef({ id: "", name: "", items: [] as Item[], view: START_VIEW as View });
  const past = useRef<Item[][]>([]);
  const future = useRef<Item[][]>([]);
  const timer = useRef<number>();
  const dirty = useRef(false);
  const saving = useRef<Promise<void>>(Promise.resolve());

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    if (!dirty.current || !latest.current.id) return saving.current;
    dirty.current = false;
    const { id, name, items, view } = latest.current;
    saving.current = saving.current
      .then(() => saveBoard(id, { name, items, view }))
      .catch((e) => {
        dirty.current = true;
        showToast(String(e));
      });
    return saving.current;
  }, [showToast]);

  const saveSoon = useCallback(() => {
    dirty.current = true;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 500);
  }, [flush]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const camera = useCamera(latest, saveSoon);
  const { resetView } = camera;

  const show = useCallback((next: Item[]) => {
    latest.current.items = next;
    setItems(next);
  }, []);

  const commit = useCallback(
    (next: Item[], before: Item[] = latest.current.items) => {
      if (next !== before) {
        past.current = [...past.current.slice(1 - UNDO_STEPS), before];
        future.current = [];
      }
      show(next);
      saveSoon();
    },
    [show, saveSoon]
  );

  const step = useCallback(
    (from: typeof past, to: typeof past) => {
      const next = from.current.pop();
      if (!next) return false;
      to.current.push(latest.current.items);
      show(next);
      saveSoon();
      return true;
    },
    [show, saveSoon]
  );

  const open = useCallback(
    async (next: string) => {
      await flush();
      const board = await openBoard(next);
      board.items = board.items.map(upgradeNote);
      past.current = [];
      future.current = [];
      latest.current = { id: next, name: board.name, items: board.items, view: board.view ?? START_VIEW };
      setId(next);
      setName(board.name);
      setItems(board.items);
      resetView(latest.current.view);
      return board;
    },
    [flush, resetView]
  );

  const rename = useCallback(
    (next: string) => {
      latest.current.name = next;
      setName(next);
      saveSoon();
      return flush();
    },
    [flush, saveSoon]
  );

  return {
    id,
    name,
    items,
    latest,
    ...camera,
    show,
    commit,
    undo: useCallback(() => step(past, future), [step]),
    redo: useCallback(() => step(future, past), [step]),
    open,
    rename,
    flush,
  };
}
