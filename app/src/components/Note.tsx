import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Pencil, Trash2 } from "lucide-react";
import type { Item } from "../api";
import { BAR_HEIGHT, textSize, noteColor, NOTE_COLORS, TEXT_PADDING, noteScale, type NoteTool } from "../note";

interface Props {
  item: Item;
  editing: boolean;
  tools: boolean;
  onText: (id: string, text: string) => void;
  onTool: (id: string, tool: NoteTool) => void;
}

function NoteButton({ id, label, round, onClick, children }: { id: string; label: string; round?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      data-tool={id}
      aria-label={label}
      title={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`press flex shrink-0 cursor-pointer items-center justify-center ${round ? "h-[26px] w-6 hover:scale-110" : "h-7 w-7 rounded-[9px] opacity-65 hover:bg-[color-mix(in_srgb,currentColor_12%,transparent)] hover:opacity-100"}`}
    >
      {children}
    </button>
  );
}

export function Note({ item, editing, tools, onText, onTool }: Props) {
  const box = useRef<HTMLTextAreaElement | null>(null);
  const bar = useRef<HTMLDivElement | null>(null);
  const [picking, setPicking] = useState(false);
  const color = noteColor(item);
  const unit = noteScale(item);
  const folded = !!item.open;
  const text = { fontSize: textSize(item), lineHeight: 1.4, padding: TEXT_PADDING };

  useEffect(() => {
    if (!editing) return;
    box.current?.focus();
    box.current?.setSelectionRange(box.current.value.length, box.current.value.length);
  }, [editing]);
  useEffect(() => {
    if (!picking) return;
    const away = (e: PointerEvent) => !bar.current?.contains(e.target as Node) && setPicking(false);
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [picking]);

  const dot = "flex h-[15px] w-[15px] items-center justify-center rounded-full";
  const faint = { background: `color-mix(in srgb, ${color.ink} 20%, transparent)` };
  return (
    <div
      className="absolute left-0 top-0 flex flex-col"
      style={{ width: item.w / unit, height: (item.open ?? item.h) / unit, transform: `scale(${unit})`, transformOrigin: "0 0", background: color.back, color: color.ink }}
    >
      <div
        ref={bar}
        data-testid="note-bar"
        onMouseDown={(e) => editing && e.preventDefault()}
        className={`flex shrink-0 items-center pl-2.5 pr-2 ${tools ? "" : "pointer-events-none [&_[data-tool]]:opacity-0"}`}
        style={{ height: BAR_HEIGHT, background: color.bar }}
      >
        {picking ? (
          <span className="pop flex flex-1 items-center justify-between">
            {Object.entries(NOTE_COLORS).map(([name, c]) => (
              <NoteButton
                key={name}
                round
                id={`color-${name}`}
                label={`Make it ${name}`}
                onClick={() => {
                  setPicking(false);
                  onTool(item.id, { color: name });
                }}
              >
                <span
                  className="h-[18px] w-[18px] rounded-full"
                  style={{ background: c.dot, boxShadow: c === color ? `0 0 0 2px ${color.bar}, 0 0 0 3.5px ${color.ink}` : `0 0 0 1px color-mix(in srgb, ${color.ink} 30%, transparent)` }}
                />
              </NoteButton>
            ))}
          </span>
        ) : (
          <>
            <NoteButton round id="color" label="Color" onClick={() => setPicking(true)}>
              <span className={dot} style={{ background: "conic-gradient(#D9A9AC, #DCC79A, #A9C4A6, #A3BBD3, #B9AAD0, #D9A9AC)" }} />
            </NoteButton>
            <NoteButton round id="size" label="Text size" onClick={() => onTool(item.id, "size")}>
              <span className={`${dot} text-[10px] font-bold leading-none`} style={faint}>
                A
              </span>
            </NoteButton>
            <NoteButton round id="fold" label={folded ? "Unfold" : "Fold up"} onClick={() => onTool(item.id, "fold")}>
              <span className={dot} style={faint}>
                <ChevronDown className={`h-[11px] w-[11px] transition-transform duration-200 ${folded ? "-rotate-90" : ""}`} strokeWidth={3} />
              </span>
            </NoteButton>
            <span className="min-w-0 flex-1 truncate px-2 text-[13px] opacity-75">{folded && item.text?.trim().split("\n")[0]}</span>
            <NoteButton id="edit" label={editing ? "Done" : "Edit"} onClick={() => onTool(item.id, "edit")}>
              {editing ? <Check className="h-4 w-4" strokeWidth={2.4} /> : <Pencil className="h-[15px] w-[15px]" strokeWidth={2} />}
            </NoteButton>
            <NoteButton id="delete" label="Delete" onClick={() => onTool(item.id, "delete")}>
              <Trash2 className="h-[15px] w-[15px]" strokeWidth={2} />
            </NoteButton>
          </>
        )}
      </div>
      {editing ? (
        <textarea
          ref={box}
          data-testid="note-text"
          aria-label="Note"
          placeholder="Write something"
          value={item.text ?? ""}
          onChange={(e) => onText(item.id, e.target.value)}
          onBlur={() => onTool(item.id, "done")}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") e.currentTarget.blur();
          }}
          className="block w-full flex-1 resize-none overflow-hidden bg-transparent outline-none select-text placeholder:text-current placeholder:opacity-45"
          style={text}
        />
      ) : (
        <div className="w-full flex-1 overflow-hidden whitespace-pre-wrap break-words" style={text}>
          {item.text || <span className="opacity-50">Double-click to write</span>}
        </div>
      )}
    </div>
  );
}
