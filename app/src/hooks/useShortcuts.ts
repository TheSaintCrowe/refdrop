import { useEffect, useRef } from "react";
import type { ItemActions } from "./useItemActions";
import type { Workspace } from "./useWorkspace";

const REPEATING_KEYS = ["z", "y", "arrowleft", "arrowright", "arrowup", "arrowdown"];

interface Options {
  enabled: boolean;
  workspace: Workspace;
  actions: ItemActions;
  paste: () => void;
  copy: () => Promise<void>;
  addFiles: () => void;
  addNote: () => void;
  pickColor: () => void;
  toggleOnTop: () => void;
  openSettings: () => void;
}

export function useShortcuts(options: Options) {
  const handler = useRef<(e: KeyboardEvent) => void>(() => undefined);

  handler.current = (e) => {
    const { enabled, workspace, actions } = options;
    const { board, selectedItems, select, showAll } = workspace;
    if (!enabled || (e.target as HTMLElement).closest?.("input, textarea, dialog")) return;
    if (actions.crop) {
      if (e.key === "Enter") actions.finishCrop(true);
      else if (e.key === "Escape") actions.finishCrop(false);
      return;
    }
    if (e.altKey) return;

    const key = e.key.toLowerCase();
    const step = e.shiftKey ? 10 : 1;
    const withCtrl: Record<string, () => void> = {
      v: options.paste,
      c: () => void options.copy(),
      x: () => void options.copy().then(actions.remove),
      a: () => select(board.latest.current.items.map((i) => i.id)),
      d: actions.duplicate,
      o: options.addFiles,
      z: () => void (e.shiftKey ? board.redo() : board.undo()),
      y: () => void board.redo(),
    };
    const alone: Record<string, () => void> = {
      delete: actions.remove,
      backspace: actions.remove,
      escape: () => select([]),
      f: () => showAll(selectedItems.length ? selectedItems : board.latest.current.items),
      "1": actions.realSize,
      g: actions.toggleGrey,
      h: actions.flip("flipX"),
      v: actions.flip("flipY"),
      r: actions.turnQuarter,
      c: actions.startCrop,
      n: options.addNote,
      p: options.pickColor,
      l: actions.tidyUp,
      t: options.toggleOnTop,
      "]": () => actions.reorder(true),
      "[": () => actions.reorder(false),
      f1: options.openSettings,
      arrowleft: () => actions.nudge(-step, 0),
      arrowright: () => actions.nudge(step, 0),
      arrowup: () => actions.nudge(0, -step),
      arrowdown: () => actions.nudge(0, step),
    };
    const run = (e.ctrlKey || e.metaKey ? withCtrl : alone)[key];
    if (!run || (e.repeat && !REPEATING_KEYS.includes(key))) return;
    e.preventDefault();
    run();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => handler.current(e);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
