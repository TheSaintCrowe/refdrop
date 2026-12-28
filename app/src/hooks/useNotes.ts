import { useRef, useState } from "react";
import type { Item } from "../api";
import { foldNote, newNote, nextTextSize, rememberColor, type NoteTool } from "../note";
import { newItemId, type Workspace } from "./useWorkspace";

export type Notes = ReturnType<typeof useNotes>;

export function useNotes(workspace: Workspace, showToast: (message: string) => void) {
  const { board, select, glideOnce, mousePosition } = workspace;
  const [editing, setEditing] = useState<string | null>(null);
  const beforeEdit = useRef<Item[] | null>(null);
  const edit = (id: string | null) => {
    if (id) {
      if (editing && editing !== id) edit(null);
      beforeEdit.current ??= board.latest.current.items;
      if (board.latest.current.items.some((i) => i.id === id && i.open)) board.show(board.latest.current.items.map((i) => (i.id === id ? foldNote(i) : i)));
      setEditing(id);
      return select([id]);
    }
    const before = beforeEdit.current;
    beforeEdit.current = null;
    setEditing(null);
    if (!before || !editing) return;
    const note = board.latest.current.items.find((i) => i.id === editing);
    if (note && !note.text?.trim()) board.commit(board.latest.current.items.filter((i) => i.id !== editing), before);
    else if (board.latest.current.items !== before) board.commit(board.latest.current.items, before);
  };
  const addNote = () => {
    beforeEdit.current = board.latest.current.items;
    const position = mousePosition();
    const note = newNote(newItemId(), "", position.x, position.y, 250, 1 / board.latest.current.view.z);
    board.show([...board.latest.current.items, note]);
    select([note.id]);
    setEditing(note.id);
  };

  const applyTool = (id: string, tool: NoteTool) => {
    if (tool === "done") return edit(null);
    if (tool === "edit") return edit(editing === id ? null : id);
    if (editing && (editing !== id || tool === "fold" || tool === "delete")) edit(null);
    if (!board.latest.current.items.some((i) => i.id === id)) return;
    const next = (f: (i: Item) => Item) => board.latest.current.items.map((i) => (i.id === id ? f(i) : i));
    const apply = editing === id && tool !== "fold" ? board.show : board.commit;
    if (tool === "delete") {
      board.commit(board.latest.current.items.filter((i) => i.id !== id));
      showToast("Note deleted. Ctrl+Z brings it back");
    } else if (tool === "fold") {
      glideOnce();
      apply(next(foldNote));
    } else if (tool === "size") apply(next(nextTextSize));
    else {
      rememberColor(tool.color);
      apply(next((i) => ({ ...i, color: tool.color })));
    }
  };

  return { editing, edit, addNote, applyTool };
}
