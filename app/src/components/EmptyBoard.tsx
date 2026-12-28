export function EmptyBoard({ over, onAdd }: { over: boolean; onAdd: () => void }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 pb-24">
      <button
        type="button"
        data-testid="empty-add"
        onClick={onAdd}
        className={`pointer-events-auto group flex flex-col items-center rounded-[28px] px-10 py-7 text-center transition-transform duration-300 ease-out ${over ? "scale-105" : ""}`}
      >
        <span aria-hidden="true" className="relative mb-6 block h-[92px] w-[150px]">
          <i className={`absolute left-2 top-4 h-[70px] w-[62px] rounded-[14px] bg-gradient-to-br from-[#6FA8C9] to-[#3E5F8A] shadow-lg transition-transform duration-300 ease-out ${over ? "-translate-x-3 -rotate-[16deg]" : "-rotate-[9deg] group-hover:-translate-x-1.5 group-hover:-rotate-12"}`} />
          <i className={`absolute right-2 top-4 h-[70px] w-[62px] rounded-[14px] bg-gradient-to-br from-[#E9B872] to-[#B5684E] shadow-lg transition-transform duration-300 ease-out ${over ? "translate-x-3 rotate-[16deg]" : "rotate-[9deg] group-hover:translate-x-1.5 group-hover:rotate-12"}`} />
          <i className={`absolute left-[42px] top-0 h-[84px] w-[66px] rounded-[14px] bg-gradient-to-br from-[#F6F3EC] to-[#CFCBD6] shadow-xl transition-transform duration-300 ease-out ${over ? "-translate-y-2" : "group-hover:-translate-y-1"}`} />
        </span>
        <span className="text-[21px] font-semibold tracking-[-0.015em]">{over ? "Let go" : "Drop pictures here"}</span>
        <span className="mt-1.5 max-w-[280px] text-[13.5px] leading-snug text-white/65">Drag them in from a folder or your browser, press Ctrl+V, or click to choose files.</span>
      </button>
    </div>
  );
}
