import { memo, useEffect, useRef, useState } from "react";
import { fileUrl, type Item } from "../api";
import { uncropped } from "../geometry";
import { noteScale, type NoteTool } from "../note";
import { Note } from "./Note";

export const cornerRadius = (i: Item) => (i.kind === "note" ? 15 * noteScale(i) : Math.min(24, Math.min(i.w, i.h) * 0.08));

interface Props {
  item: Item;
  board: string;
  big: boolean;
  editing: boolean;
  fresh?: boolean;
  onText: (id: string, text: string) => void;
  onTool: (id: string, tool: NoteTool) => void;
}

export const ItemView = memo(function ItemView({ item, board, big, editing, fresh, onText, onTool }: Props) {
  const all = uncropped(item);
  const [l, t] = item.crop ?? [0, 0];
  const part = (n: number) => `${n * 100}%`;
  const style = { left: part((-l * all.w) / item.w), top: part((-t * all.h) / item.h), width: part(all.w / item.w), height: part(all.h / item.h) };
  return (
    <div
      data-item={item.id}
      data-kind={item.kind}
      className={`absolute overflow-hidden ${fresh ? "arrive" : ""}`}
      style={{
        borderRadius: cornerRadius(item),
        left: item.x - item.w / 2,
        top: item.y - item.h / 2,
        width: item.w,
        height: item.h,
        boxShadow: item.kind === "note" ? `0 ${8 * noteScale(item)}px ${26 * noteScale(item)}px rgba(0,0,0,.26)` : undefined,
        transform: item.rot ? `rotate(${item.rot}deg)` : undefined,
        filter: item.grey ? "grayscale(1)" : undefined,
      }}
    >
      {item.kind === "note" ? (
        <Note item={item} editing={editing} tools={big} onText={onText} onTool={onTool} />
      ) : (
        <div
          className="absolute inset-0"
          style={{ transform: item.flipX || item.flipY ? `scale(${item.flipX ? -1 : 1}, ${item.flipY ? -1 : 1})` : undefined }}
        >
          {item.kind === "video" ? (
            <Video item={item} src={fileUrl(board, item.file!)} style={style} />
          ) : (
            <Picture item={item} board={board} big={big} style={style} />
          )}
        </div>
      )}
    </div>
  );
});

function Picture({ item, board, big, style }: { item: Item; board: string; big: boolean; style: React.CSSProperties }) {
  const [ready, setReady] = useState(false);
  const real = big || !item.small;
  useEffect(() => {
    if (!real) setReady(false);
  }, [real]);
  const common = { draggable: false, alt: "", style, className: "absolute max-w-none", decoding: "async" as const };
  return (
    <>
      {item.small && !(real && ready) && <img {...common} src={fileUrl(board, item.small)} />}
      {real && <img {...common} src={fileUrl(board, item.file!)} onLoad={() => setReady(true)} />}
    </>
  );
}

function Video({ item, src, style }: { item: Item; src: string; style: React.CSSProperties }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const video = ref.current!;
    video.muted = !item.sound;
    if (item.paused) video.pause();
    else void video.play().catch(() => undefined);
  }, [item.paused, item.sound]);
  return <video ref={ref} src={src} loop muted playsInline preload="auto" style={style} className="absolute max-w-none object-fill" />;
}
