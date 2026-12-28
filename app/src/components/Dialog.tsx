import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement | null>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.target === ref.current && onClose()}
      className="glass pop w-[440px] max-w-[calc(100vw-20px)] max-h-[calc(100vh-20px)] overflow-hidden rounded-[24px] p-0 text-[#F4F4F6] !bg-[#2C2D33]/90"
    >
      <div className="flex max-h-[calc(100vh-20px)] flex-col">
        <div className="flex items-center justify-between px-6 pb-2 pt-5">
          <h2 className="text-[19px] font-semibold tracking-[-0.01em]">{title}</h2>
          <button type="button" aria-label="Close" data-testid="dialog-close" onClick={onClose} className="press -mr-1 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/[.18]">
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto px-6 pb-5">{children}</div>
      </div>
    </dialog>
  );
}
