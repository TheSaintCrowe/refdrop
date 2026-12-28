export function Switch({ on, label, id, onChange }: { on: boolean; label: string; id: string; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      data-testid={id}
      onClick={() => onChange(!on)}
      className={`h-[26px] w-[44px] shrink-0 rounded-full p-[3px] transition-colors duration-200 ${on ? "bg-[#5E96FF]" : "bg-white/20"}`}
    >
      <span className={`block h-5 w-5 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,.35)] transition-transform duration-200 ease-out ${on ? "translate-x-[18px]" : ""}`} />
    </button>
  );
}

export function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[48px] items-center justify-between gap-4 py-1.5">
      <div className="min-w-0">
        <p className="text-[13.5px]">{label}</p>
        {hint && <p className="text-[12px] leading-snug text-white/60">{hint}</p>}
      </div>
      {children}
    </div>
  );
}
