import type { Toast } from "../hooks/useToast";

export function StatusToast({ toast, busy }: { toast: Toast | null; busy: number }) {
  return (
    <div role="status" data-testid="toast" className="pointer-events-none absolute inset-x-0 bottom-[92px] flex justify-center px-4">
      {(busy > 0 || toast) && (
        <span className="glass pop flex items-center gap-2 rounded-full px-4 py-2.5 text-[13px]">
          {busy > 0 ? (
            busy > 1 ? `Adding ${busy} more` : "Adding"
          ) : (
            <>
              {toast!.color && <span className="h-4 w-4 rounded-full ring-1 ring-white/40" style={{ background: toast!.color }} />}
              {toast!.text}
            </>
          )}
        </span>
      )}
    </div>
  );
}
