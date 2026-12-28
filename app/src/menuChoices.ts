import type { MenuChoice } from "./components/Menu";
import type { ItemActions } from "./hooks/useItemActions";
import type { Notes } from "./hooks/useNotes";
import { isPicture, type Workspace } from "./hooks/useWorkspace";

type Choices = (MenuChoice | null)[];

export function itemChoices(workspace: Workspace, actions: ItemActions, notes: Notes, copy: () => void): Choices {
  const { selectedItems, showAll } = workspace;
  const { onlyItem } = actions;
  const pictures = selectedItems.filter(isPicture);
  const choices: Choices = [];

  if (onlyItem?.kind === "note") {
    choices.push(
      { name: "Write", act: () => notes.edit(onlyItem.id) },
      { name: "Text size", act: () => notes.applyTool(onlyItem.id, "size") },
      { name: onlyItem.open ? "Unfold" : "Fold up", act: () => notes.applyTool(onlyItem.id, "fold") }
    );
  }
  if (onlyItem && isPicture(onlyItem)) choices.push({ name: "Crop", keys: "C", act: actions.startCrop });
  if (pictures.length) {
    choices.push(
      { name: "Flip sideways", keys: "H", act: actions.flip("flipX") },
      { name: "Flip upside down", keys: "V", act: actions.flip("flipY") },
      { name: pictures.every((i) => i.grey) ? "Back to color" : "Black and white", keys: "G", act: actions.toggleGrey }
    );
  }
  choices.push({ name: "Turn by 90°", keys: "R", act: actions.turnQuarter });
  if (selectedItems.length > 1) choices.push({ name: "Tidy these up", keys: "L", act: actions.tidyUp });
  choices.push(
    null,
    { name: "Zoom to it", keys: "F", act: () => showAll(selectedItems, 40) },
    { name: "To the front", keys: "]", act: () => actions.reorder(true) },
    { name: "To the back", keys: "[", act: () => actions.reorder(false) },
    null,
    { name: "Copy", keys: "Ctrl C", act: copy },
    { name: "Duplicate", keys: "Ctrl D", act: actions.duplicate },
    { name: "Delete", keys: "Del", act: actions.remove, danger: true }
  );
  return choices;
}

interface BoardChoiceActions {
  paste: () => void;
  addFiles: () => void;
  addNote: () => void;
}

export function boardChoices(workspace: Workspace, actions: ItemActions, { paste, addFiles, addNote }: BoardChoiceActions): Choices {
  const { board, select, showAll } = workspace;
  const { items } = board;
  return [
    { name: "Paste here", keys: "Ctrl V", act: paste },
    { name: "Add files", keys: "Ctrl O", act: addFiles },
    { name: "New note", keys: "N", act: addNote },
    null,
    { name: "Show everything", keys: "F", act: () => showAll(items), off: !items.length },
    { name: "Real size", keys: "1", act: actions.realSize },
    { name: "Tidy up", keys: "L", act: actions.tidyUp, off: items.length < 2 },
    { name: "Select all", keys: "Ctrl A", act: () => select(items.map((i) => i.id)), off: !items.length },
    null,
    { name: "Undo", keys: "Ctrl Z", act: () => void board.undo() },
    { name: "Redo", keys: "Ctrl Y", act: () => void board.redo() },
  ];
}
