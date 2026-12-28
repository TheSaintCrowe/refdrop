import { getCurrentWindow } from "@tauri-apps/api/window";
import { ChevronDown, Minus, Pin, Settings2, X } from "lucide-react";
import { IconButton } from "./Buttons";

const appWindow = getCurrentWindow();

interface Props {
  boardName: string;
  boardsOpen: boolean;
  onTop: boolean;
  hiddenClass: string;
  onToggleBoards: () => void;
  onToggleOnTop: () => void;
  onOpenSettings: () => void;
}

export function TopBar({ boardName, boardsOpen, onTop, hiddenClass, onToggleBoards, onToggleOnTop, onOpenSettings }: Props) {
  return (
    <div data-testid="bar" className={`chrome absolute inset-x-2.5 top-2.5 flex items-start gap-2 ${hiddenClass}`}>
      <button
        type="button"
        data-opens
        data-testid="boards"
        onClick={onToggleBoards}
        className="glass press flex h-10 min-w-0 shrink items-center gap-1.5 rounded-full pl-4 pr-3 text-[13.5px] font-semibold"
      >
        <span className="truncate">{boardName}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-white/60 transition-transform duration-200 ${boardsOpen ? "rotate-180" : ""}`} strokeWidth={2.2} />
      </button>
      <div data-tauri-drag-region data-testid="drag" className="flex h-10 min-w-8 flex-1 items-center justify-center">
        <span className="pointer-events-none h-[5px] w-10 rounded-full bg-white/25" />
      </div>
      <div className="glass flex h-10 shrink-0 items-center gap-0.5 rounded-full px-1">
        <IconButton icon={Pin} id="btn-top" label={onTop ? "Stays on top (T)" : "Keep on top (T)"} on={onTop} onClick={onToggleOnTop} />
        <IconButton icon={Settings2} id="btn-settings" label="Settings and keys (F1)" onClick={onOpenSettings} />
        <IconButton icon={Minus} id="btn-min" label="Minimize" onClick={() => void appWindow.minimize()} />
        <IconButton icon={X} id="btn-close" label="Close" tone="hover:!bg-[#F0524A]" onClick={() => void appWindow.close()} />
      </div>
    </div>
  );
}
