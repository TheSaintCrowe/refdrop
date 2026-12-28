import type { LucideIcon } from "lucide-react";

export function IconButton({ icon: Icon, label, id, on, onClick, tone = "" }: { icon: LucideIcon; label: string; id: string; on?: boolean; onClick: () => void; tone?: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      data-testid={id}
      onClick={onClick}
      className={`press flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${on ? "bg-white text-[#1B1C20]" : "text-white/80 hover:bg-white/10 hover:text-white"} ${tone}`}
    >
      <Icon className="h-4 w-4" strokeWidth={2} />
    </button>
  );
}

export function DockButton({
  icon: Icon,
  name,
  label,
  id,
  on,
  onClick,
  disabled,
  danger,
}: {
  icon: LucideIcon;
  name: string;
  label?: string;
  id: string;
  on?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label ?? name}
      aria-label={label ?? name}
      aria-pressed={on}
      data-testid={id}
      disabled={disabled}
      onClick={onClick}
      className={`press flex h-[52px] min-w-[58px] shrink-0 flex-col items-center justify-center gap-1 rounded-[14px] px-2 max-[520px]:h-10 max-[520px]:min-w-9 max-[520px]:px-0 disabled:opacity-35 ${
        on ? "bg-white text-[#1B1C20]" : danger ? "text-[#FF9C96] enabled:hover:bg-[#FF6B62]/20" : "text-white/90 enabled:hover:bg-white/10"
      }`}
    >
      <Icon className="h-[19px] w-[19px]" strokeWidth={1.9} />
      <span className="text-[11px] font-medium leading-none tracking-[0.01em] max-[520px]:hidden">{name}</span>
    </button>
  );
}

export const plainButton = "press h-9 px-4 rounded-full bg-white/10 enabled:hover:bg-white/[.16] text-[13px] font-medium whitespace-nowrap disabled:opacity-40";
export const mainButton = "press h-9 px-4 rounded-full bg-white hover:bg-[#EDEDF0] text-[#1B1C20] text-[13px] font-semibold whitespace-nowrap";
