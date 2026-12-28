import { useRef, useState } from "react";
import {
  addAddress,
  clipboardNumber,
  copyFiles,
  paste,
  pickFiles,
  uploadFile,
  type Added,
  type Arrived,
  type Item,
} from "../api";
import { arrange } from "../arrange";
import { bounds, toWorld, type Point } from "../geometry";
import { measure } from "../media";
import { newNote } from "../note";
import { newItemId, type Workspace } from "./useWorkspace";

const MAX_NEW_SIZE = 900;

function draggedAddress(data: DataTransfer): string | null {
  const html = data.getData("text/html");
  const src = html && new DOMParser().parseFromString(html, "text/html").querySelector("img")?.getAttribute("src");
  if (src && /^(https?:|data:image\/)/i.test(src)) return src;
  const uri = (data.getData("text/uri-list") || data.getData("text/plain")).split(/\r?\n/).find((l) => l && !l.startsWith("#"));
  return uri && /^https?:/i.test(uri) ? uri : null;
}

export function useImports(workspace: Workspace, showToast: (message: string) => void) {
  const { board, viewport, selectedItems, select, showAll, boardCenter } = workspace;
  const [justAdded, setJustAdded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(0);

  const place = (incoming: Item[], where: Point) => {
    if (!incoming.length) return;
    const wasEmpty = !board.latest.current.items.length;
    const { w, h } = viewport.current.size;
    const placed = incoming.length > 1 ? arrange(incoming, where, w / h) : [{ ...incoming[0], x: where.x, y: where.y }];
    board.commit([...board.latest.current.items, ...placed]);
    select(placed.map((i) => i.id));
    setJustAdded(new Set(placed.map((i) => i.id)));
    window.setTimeout(() => setJustAdded(new Set()), 450);
    const box = bounds(placed)!;
    const [topLeft, bottomRight] = [toWorld({ x: 0, y: 0 }, board.latest.current.view), toWorld({ x: w, y: h }, board.latest.current.view)];
    if (wasEmpty || box.l < topLeft.x || box.t < topLeft.y || box.r > bottomRight.x || box.b > bottomRight.y) showAll(placed, 1);
  };

  const receive = async (jobs: (() => Promise<Added>)[], where: Point, problems: string[] = []) => {
    const id = board.latest.current.id;
    const received: Item[] = [];
    setBusy((n) => n + jobs.length);
    for (const job of jobs) {
      try {
        const added = await job();
        const { w, h, small } = await measure(id, added);
        const scale = Math.min(1, MAX_NEW_SIZE / Math.max(w, h));
        received.push({ id: newItemId(), ...added, small, x: 0, y: 0, w: w * scale, h: h * scale, rot: 0 });
      } catch (e) {
        problems.push(String(e));
      }
      setBusy((n) => n - 1);
    }
    if (id !== board.latest.current.id) return;
    place(received, where);
    if (problems.length) showToast(problems.length === 1 ? problems[0] : `${problems.length} files didn't fit: ${problems[0]}`);
  };

  const addArrived = (arrived: Arrived, where: Point) => {
    if (arrived.text) {
      const text = arrived.text.trim().slice(0, 20000);
      const longest = Math.max(...text.split("\n").map((l) => l.length));
      const w = Math.min(420, Math.max(160, longest * 9 + 36));
      place([newNote(newItemId(), text, 0, 0, w)], where);
    }
    return receive(arrived.added.map((x) => async () => x), where, arrived.problems);
  };

  const copied = useRef<{ number: number; board: string; items: Item[] } | null>(null);

  const pasteAt = async (where: Point) => {
    const ownCopy = copied.current;
    const target = board.latest.current.id;
    setBusy((n) => n + 1);
    try {
      if (ownCopy && ownCopy.number === (await clipboardNumber())) {
        const files = ownCopy.items.flatMap((i) => [i.file, i.small]).filter((f): f is string => !!f);
        if (ownCopy.board !== target) await copyFiles(ownCopy.board, target, files);
        const box = bounds(ownCopy.items)!;
        const dx = where.x - (box.l + box.r) / 2;
        const dy = where.y - (box.t + box.b) / 2;
        const fresh = ownCopy.items.map((i) => ({ ...i, id: newItemId(), x: i.x + dx, y: i.y + dy }));
        if (target !== board.latest.current.id) return;
        board.commit([...board.latest.current.items, ...fresh]);
        select(fresh.map((i) => i.id));
      } else {
        const pasted = await paste(target);
        if (target === board.latest.current.id) await addArrived(pasted, where);
      }
    } catch (e) {
      showToast(String(e));
    } finally {
      setBusy((n) => n - 1);
    }
  };

  const copy = async () => {
    if (!selectedItems.length) return;
    const text = selectedItems.map((i) => i.text).filter(Boolean).join("\n\n") || "RefDrop";
    await navigator.clipboard.writeText(text).catch(() => undefined);
    copied.current = { number: await clipboardNumber(), board: board.id, items: selectedItems };
    showToast(selectedItems.length === 1 ? "Copied" : `Copied ${selectedItems.length}`);
  };

  const addFiles = () => void pickFiles(board.id).then((picked) => addArrived(picked, boardCenter()), (e) => showToast(String(e)));

  const drop = (e: React.DragEvent) => {
    e.preventDefault();
    const where = toWorld({ x: e.clientX, y: e.clientY }, board.latest.current.view);
    const id = board.id;
    const files = [...e.dataTransfer.files];
    const address = draggedAddress(e.dataTransfer);
    const text = e.dataTransfer.getData("text/plain");
    if (files.length) {
      const one = files.length === 1 && address;
      const jobs = files.map((f) => () => uploadFile(id, f).catch((err) => (one ? addAddress(id, one) : Promise.reject(`${f.name}: ${err}`))));
      void receive(jobs, where);
    } else if (address) void receive([() => addAddress(id, address)], where);
    else if (text.trim()) void addArrived({ added: [], text, problems: [] }, where);
  };

  return { justAdded, busy, pasteAt, copy, addFiles, drop };
}
