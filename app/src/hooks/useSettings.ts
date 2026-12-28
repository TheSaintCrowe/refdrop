import { useRef, useState } from "react";
import { saveSettings, type Settings, type Start } from "../api";

export function useSettings(showToast: (message: string) => void) {
  const [start, setStart] = useState<Start | null>(null);
  const settings = start?.settings;
  const latest = useRef<Settings>();
  latest.current = settings;

  const save = async (patch: Partial<Settings>): Promise<string | null> => {
    const before = latest.current!;
    const next = { ...before, ...patch };
    latest.current = next;
    setStart((s) => s && { ...s, settings: next });
    try {
      const { refusedHotkeys } = await saveSettings(next);
      setStart((s) => s && { ...s, refusedHotkeys });
      return null;
    } catch (e) {
      setStart((s) => s && { ...s, settings: before });
      return String(e);
    }
  };

  const update = (patch: Partial<Settings>) => void save(patch).then((problem) => problem && showToast(problem));

  return { start, setStart, settings, save, update };
}
