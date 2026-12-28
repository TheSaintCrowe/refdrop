import { useEffect, useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteBoard, listBoards, newBoard, renameBoard, type BoardInfo } from "../api";
import { mainButton, plainButton } from "./Buttons";
import { Popover } from "./Popover";

export function BoardList({
  current,
  rename,
  open,
  flush,
  showToast,
  onClose,
}: {
  current: string;
  rename: (name: string) => Promise<void>;
  open: (id: string) => Promise<void>;
  flush: () => Promise<void>;
  showToast: (message: string) => void;
  onClose: () => void;
}) {
  const [boards, setBoards] = useState<BoardInfo[] | null>(null);
  const [naming, setNaming] = useState<{ id: string; name: string } | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const refresh = () => flush().then(listBoards).then(setBoards, (e) => showToast(String(e)));
  useEffect(() => void refresh(), []);

  const keepName = async () => {
    const next = naming;
    setNaming(null);
    if (!next?.name.trim()) return;
    try {
      await (next.id === current ? rename(next.name.trim()) : renameBoard(next.id, next.name.trim()));
      await refresh();
    } catch (e) {
      showToast(String(e));
    }
  };
  const add = async () => {
    try {
      const id = await newBoard(`Board ${(boards?.length ?? 0) + 1}`);
      await open(id);
      const all = await listBoards();
      setBoards(all);
      setNaming({ id, name: "" });
    } catch (e) {
      showToast(String(e));
    }
  };
  const remove = async (id: string) => {
    setAsking(null);
    try {
      if (id === current) await open(boards?.find((b) => b.id !== id)?.id ?? (await newBoard("My board")));
      await deleteBoard(id);
      showToast("The board is in the Recycle Bin");
      await refresh();
    } catch (e) {
      showToast(String(e));
    }
  };

  const small = "press flex h-7 w-7 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white";
  return (
    <Popover onClose={() => (void keepName(), onClose())} className="left-2.5 top-[56px] w-[288px] origin-top-left p-1.5">
      <ul className="max-h-[50vh] overflow-y-auto">
        {boards?.map((b) => (
          <li key={b.id} data-testid="board" className="group flex min-h-[42px] items-center rounded-[14px] hover:bg-white/[.08]">
            {asking === b.id ? (
              <div className="flex w-full items-center justify-between gap-2 py-1.5 pl-3 pr-1.5">
                <span className="truncate text-[13px]">Delete it?</span>
                <span className="flex gap-1.5">
                  <button type="button" className={`${plainButton} !h-8`} onClick={() => setAsking(null)}>
                    Keep
                  </button>
                  <button type="button" data-testid="board-delete-yes" className={`${mainButton} !h-8`} onClick={() => void remove(b.id)}>
                    Delete
                  </button>
                </span>
              </div>
            ) : naming?.id === b.id ? (
              <input
                autoFocus
                aria-label="Name of the board"
                data-testid="board-name"
                placeholder={b.name}
                value={naming.name}
                maxLength={60}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setNaming({ id: b.id, name: e.target.value })}
                onBlur={() => void keepName()}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") void keepName();
                }}
                className="mx-1 h-[34px] w-full rounded-[11px] bg-black/30 px-3 text-[13.5px] select-text placeholder:text-white/45"
              />
            ) : (
              <>
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 self-stretch pl-3 text-left"
                  onClick={() => (b.id !== current && void open(b.id).catch((e) => showToast(String(e))), onClose())}
                >
                  <Check className={`h-4 w-4 shrink-0 ${b.id === current ? "" : "invisible"}`} strokeWidth={2.4} />
                  <span className="truncate text-[13.5px]">{b.name}</span>
                  <span className="text-[12px] text-white/50">{b.count || ""}</span>
                </button>
                <span className="flex pr-1.5 opacity-0 focus-within:opacity-100 group-hover:opacity-100">
                  <button type="button" title="Rename" aria-label={`Rename ${b.name}`} data-testid="board-rename" onClick={() => setNaming({ id: b.id, name: b.name })} className={small}>
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" title="Delete" aria-label={`Delete ${b.name}`} data-testid="board-delete" onClick={() => setAsking(b.id)} className={small}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
      <button type="button" data-testid="board-new" onClick={() => void add()} className="flex h-[42px] w-full items-center gap-2 rounded-[14px] pl-3 text-[13.5px] hover:bg-white/[.08]">
        <Plus className="h-4 w-4" strokeWidth={2.2} />
        New board
      </button>
    </Popover>
  );
}
