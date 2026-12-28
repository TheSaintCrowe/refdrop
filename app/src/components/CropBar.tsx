import { mainButton, plainButton } from "./Buttons";

export function CropBar({ onReset, onFinish }: { onReset: () => void; onFinish: (keep: boolean) => void }) {
  return (
    <div className="glass pop pointer-events-auto flex gap-1.5 rounded-full p-1.5">
      <button type="button" className={plainButton} onClick={onReset}>
        Reset
      </button>
      <button type="button" className={plainButton} onClick={() => onFinish(false)}>
        Cancel
      </button>
      <button type="button" data-testid="crop-done" className={mainButton} onClick={() => onFinish(true)}>
        Done
      </button>
    </div>
  );
}
