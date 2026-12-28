import { useCallback, useEffect, useState } from "react";

const MIN_TOAST_MS = 2600;
const MS_PER_LETTER = 65;

export interface Toast {
  text: string;
  color?: string;
  shownAt: number;
}

export function useToast() {
  const [toast, setToast] = useState<Toast | null>(null);

  const showToast = useCallback((text: string, color?: string) => setToast({ text, color, shownAt: Date.now() }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), Math.max(MIN_TOAST_MS, toast.text.length * MS_PER_LETTER));
    return () => window.clearTimeout(timer);
  }, [toast]);

  return { toast, showToast };
}
