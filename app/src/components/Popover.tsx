import { useRef } from "react";
import { useClickAway } from "../hooks/useClickAway";

export function Popover({ onClose, className, children }: { onClose: () => void; className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useClickAway(ref, onClose);
  return (
    <div ref={ref} className={`glass pop absolute z-20 max-w-[calc(100vw-20px)] rounded-[20px] ${className}`}>
      {children}
    </div>
  );
}
