import { useRef, useState } from "react";
import type { Crop, View } from "../api";
import { arrange } from "../arrange";
import { bounds, centerOf, turnAbout, withCrop, zoomAt } from "../geometry";
import { rememberColor } from "../note";
import { isPicture, newItemId, type Workspace } from "./useWorkspace";

export type ItemActions = ReturnType<typeof useItemActions>;

export function useItemActions(workspace: Workspace, toggleBoardGrey: () => void) {
  const { board, viewport, selected, selectedItems, select, showAll, changeSelected, glideOnce } = workspace;
  const [crop, setCrop] = useState<{ id: string; crop: Crop } | null>(null);

  const remove = () => {
    if (!selectedItems.length) return;
    board.commit(board.latest.current.items.filter((i) => !selected.has(i.id)));
    select([]);
  };
  const duplicate = () => {
    const shift = 24 / board.latest.current.view.z;
    const copies = selectedItems.map((i) => ({ ...i, id: newItemId(), x: i.x + shift, y: i.y + shift }));
    if (!copies.length) return;
    board.commit([...board.latest.current.items, ...copies]);
    select(copies.map((i) => i.id));
  };
  const tidyUp = () => {
    const targets = selectedItems.length > 1 ? selectedItems : board.latest.current.items;
    if (targets.length < 2) return;
    const box = bounds(targets)!;
    const { w, h } = viewport.current.size;
    const arranged = new Map(arrange(targets, centerOf(box), w / h).map((i) => [i.id, i]));
    glideOnce();
    board.commit(board.latest.current.items.map((i) => arranged.get(i.id) ?? i));
    showAll([...arranged.values()]);
  };
  const reorder = (front: boolean) => {
    const rest = board.latest.current.items.filter((i) => !selected.has(i.id));
    if (selectedItems.length) board.commit(front ? [...rest, ...selectedItems] : [...selectedItems, ...rest]);
  };
  const turnQuarter = () => {
    const box = bounds(selectedItems);
    if (box) changeSelected((i) => turnAbout(i, centerOf(box), 90));
  };
  const flip = (axis: "flipX" | "flipY") => () => changeSelected((i) => ({ ...i, [axis]: !i[axis] }), isPicture);
  const toggleGrey = () => {
    const pictures = selectedItems.filter(isPicture);
    if (pictures.length) changeSelected((i) => ({ ...i, grey: !pictures.every((p) => p.grey) }), isPicture);
    else toggleBoardGrey();
  };

  const onlyItem = selectedItems.length === 1 ? selectedItems[0] : null;
  const startCrop = () => onlyItem && isPicture(onlyItem) && setCrop({ id: onlyItem.id, crop: onlyItem.crop ?? [0, 0, 0, 0] });
  const finishCrop = (keep: boolean) => {
    if (crop && keep) board.commit(board.latest.current.items.map((i) => (i.id === crop.id ? withCrop(i, crop.crop) : i)));
    setCrop(null);
  };

  const realSize = () => {
    const { w, h } = viewport.current.size;
    board.fly(zoomAt(board.latest.current.view, { x: w / 2, y: h / 2 }, 1 / board.latest.current.view.z), { w, h });
  };

  const viewBefore = useRef<{ id: string; view: View } | null>(null);
  const zoomTo = (ids: string[]) => {
    const item = board.latest.current.items.find((i) => i.id === ids[0]);
    if (item && viewBefore.current?.id !== item.id) {
      viewBefore.current ??= { id: item.id, view: board.latest.current.view };
      viewBefore.current.id = item.id;
      return showAll([item], 40);
    }
    if (item && viewBefore.current) board.fly(viewBefore.current.view, viewport.current.size);
    else showAll(board.latest.current.items);
    viewBefore.current = null;
  };

  const nudge = (dx: number, dy: number) => {
    const { z } = board.latest.current.view;
    changeSelected((i) => ({ ...i, x: i.x + dx / z, y: i.y + dy / z }));
  };
  const togglePlaying = () => changeSelected((i) => ({ ...i, paused: !i.paused }));
  const toggleSound = () => changeSelected((i) => ({ ...i, sound: !i.sound }));
  const setNoteColor = (color: string) => {
    rememberColor(color);
    changeSelected((i) => ({ ...i, color }));
  };
  const reset = () => {
    setCrop(null);
    select([]);
    viewBefore.current = null;
  };

  return {
    onlyItem,
    crop,
    setCrop,
    startCrop,
    finishCrop,
    remove,
    duplicate,
    tidyUp,
    reorder,
    turnQuarter,
    flip,
    toggleGrey,
    nudge,
    togglePlaying,
    toggleSound,
    setNoteColor,
    realSize,
    zoomTo,
    reset,
  };
}
