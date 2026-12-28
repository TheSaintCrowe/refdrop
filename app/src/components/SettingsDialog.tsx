import { useEffect, useState } from "react";
import { pauseHotkeys, quit, type Hotkeys, type Settings } from "../api";
import { formatKeyEvent } from "../utils/hotkeys";
import { plainButton } from "./Buttons";
import { Dialog } from "./Dialog";
import { Row, Switch } from "./SettingRow";

const GLOBAL_SHORTCUTS: [keyof Hotkeys, string, string][] = [
  ["show", "Show or hide RefDrop", ""],
  ["add", "Add what I copied", "Works with a SnapClip snip, too"],
  ["through", "Click through", "Your clicks reach the app behind the board"],
];

const BOARD_KEYS: [string, string][] = [
  ["Ctrl V", "Paste pictures, files, links or text"],
  ["Wheel", "Zoom"],
  ["Right-click", "Everything you can do"],
  ["Space or right drag", "Move around"],
  ["Double-click", "Zoom to a picture, again for everything"],
  ["F", "Show the selection, or everything"],
  ["1", "Real size"],
  ["C", "Crop"],
  ["H and V", "Flip"],
  ["R", "Turn by 90°"],
  ["G", "Black and white"],
  ["L", "Tidy up"],
  ["N", "New note"],
  ["P", "Pick a color and copy it"],
  ["[ and ]", "To the back, to the front"],
  ["T", "Always on top"],
  ["Ctrl D", "Duplicate"],
  ["Ctrl Z, Ctrl Y", "Undo, redo"],
];

export function SettingsDialog({
  settings,
  refused,
  version,
  save,
  onClose,
}: {
  settings: Settings;
  refused: string[];
  version: string;
  save: (patch: Partial<Settings>) => Promise<string | null>;
  onClose: () => void;
}) {
  const [page, setPage] = useState<"general" | "keys">("general");
  const [recording, setRecording] = useState<keyof Hotkeys | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const set = (patch: Partial<Settings>) => void save(patch).then(setProblem);

  useEffect(() => {
    if (!recording) return;
    setProblem(null);
    const paused = pauseHotkeys(true);
    const stop = () => setRecording(null);
    const key = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") return stop();
      const combo = e.key === "Backspace" ? "" : formatKeyEvent(e);
      if (combo === null) return;
      stop();
      void paused.then(() => pauseHotkeys(false)).then(() => set({ hotkeys: { ...settings.hotkeys, [recording]: combo } }));
    };
    window.addEventListener("keydown", key, true);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("blur", stop);
      void paused.then(() => pauseHotkeys(false));
    };
  }, [recording]);

  const tab = (name: "general" | "keys", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={page === name}
      data-testid={`tab-${name}`}
      onClick={() => setPage(name)}
      className={`h-8 flex-1 rounded-full text-[13px] font-medium transition-colors ${page === name ? "bg-white/[.18]" : "text-white/65 hover:text-white"}`}
    >
      {label}
    </button>
  );

  return (
    <Dialog title="Settings" onClose={onClose}>
      <div role="tablist" className="mb-2 flex rounded-full bg-black/25 p-1">
        {tab("general", "General")}
        {tab("keys", "Keys")}
      </div>
      {page === "general" ? (
        <>
          <Row label="Keep running next to the clock" hint="X only closes the window, the shortcuts keep working">
            <Switch id="set-tray" label="Keep running next to the clock" on={settings.tray} onChange={(tray) => set({ tray })} />
          </Row>
          <Row label="Start with Windows">
            <Switch id="set-start" label="Start with Windows" on={settings.startWithWindows} onChange={(startWithWindows) => set({ startWithWindows })} />
          </Row>
          <h3 className="mt-4 text-[13px] font-semibold text-white/60">Shortcuts that work everywhere</h3>
          {GLOBAL_SHORTCUTS.map(([id, label, hint]) => (
            <Row key={id} label={label} hint={refused.includes(id) ? "Another program already uses this one. Pick a different one" : hint}>
              <button
                type="button"
                data-testid={`key-${id}`}
                onClick={() => setRecording(id)}
                className={`${plainButton} min-w-[118px] ${recording === id ? "!bg-white !text-[#1B1C20]" : refused.includes(id) ? "!text-[#FFD08A]" : ""}`}
              >
                {recording === id ? "Press the keys" : settings.hotkeys[id] || "Off"}
              </button>
            </Row>
          ))}
          {recording && <p className="pt-1 text-[12px] text-white/60">Backspace switches it off, Esc keeps it</p>}
          {problem && (
            <p role="alert" className="pt-2 text-[13px] text-[#FF9C96]">
              {problem}
            </p>
          )}
          <div className="mt-5 flex items-center justify-between">
            <span className="text-[12px] text-white/50">RefDrop {version}</span>
            <button type="button" data-testid="btn-quit" className={plainButton} onClick={() => void quit()}>
              Quit RefDrop
            </button>
          </div>
        </>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 pt-2 text-[13px]">
          {BOARD_KEYS.map(([key, what]) => (
            <div key={key} className="contents">
              <dt className="font-medium">{key}</dt>
              <dd className="text-white/65">{what}</dd>
            </div>
          ))}
        </dl>
      )}
    </Dialog>
  );
}
