import { useLayoutEffect, useRef, useState } from "react";
import { useClickAway } from "../hooks/useClickAway";

export interface MenuChoice {
  name: string;
  keys?: string;
  act: () => void;
  off?: boolean;
  danger?: boolean;
}

export function Menu({ at, choices, onClose }: { at: { x: number; y: number }; choices: (MenuChoice | null)[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState(at);
  useClickAway(ref, onClose);
  useLayoutEffect(() => {
    const { offsetWidth: w, offsetHeight: h } = ref.current!;
    setPosition({ x: Math.max(8, Math.min(at.x, window.innerWidth - w - 8)), y: Math.max(8, Math.min(at.y, window.innerHeight - h - 8)) });
    ref.current!.focus({ preventScroll: true });
  }, [at]);
  const move = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    e.stopPropagation();
    const all = [...ref.current!.querySelectorAll<HTMLElement>("button:enabled")];
    const here = all.indexOf(document.activeElement as HTMLElement);
    const next = here < 0 ? (e.key === "ArrowDown" ? 0 : -1) : here + (e.key === "ArrowDown" ? 1 : -1);
    all[(next + all.length) % all.length]?.focus();
  };
  return (
    <div
      ref={ref}
      role="menu"
      tabIndex={-1}
      data-testid="menu"
      onKeyDown={move}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: position.x, top: position.y, transformOrigin: `${at.x - position.x}px ${at.y - position.y}px` }}
      className="glass pop absolute z-30 max-h-[calc(100vh-16px)] w-[232px] overflow-y-auto rounded-[18px] p-1.5 !outline-none"
    >
      {choices.map((c, n) =>
        c ? (
          <button
            key={c.name}
            type="button"
            role="menuitem"
            disabled={c.off}
            onClick={() => {
              onClose();
              c.act();
            }}
            className={`flex h-8 w-full items-center justify-between rounded-[12px] px-3 text-[13px] !outline-none disabled:opacity-35 enabled:hover:bg-white/[.14] focus-visible:bg-white/[.14] ${c.danger ? "text-[#FF9C96]" : ""}`}
          >
            {c.name}
            {c.keys && <span className="text-[12px] text-white/50">{c.keys}</span>}
          </button>
        ) : (
          <div key={n} className="h-2" />
        )
      )}
    </div>
  );
}
