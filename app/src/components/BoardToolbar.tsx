import { Eye, ImagePlus, LayoutGrid, Pipette, StickyNote } from "lucide-react";
import { DockButton } from "./Buttons";

interface Props {
  canTidyUp: boolean;
  lookOpen: boolean;
  onAddFiles: () => void;
  onAddNote: () => void;
  onTidyUp: () => void;
  onPickColor: () => void;
  onToggleLook: () => void;
}

export function BoardToolbar({ canTidyUp, lookOpen, onAddFiles, onAddNote, onTidyUp, onPickColor, onToggleLook }: Props) {
  return (
    <div data-testid="dock" className="glass pop pointer-events-auto flex max-w-full items-center rounded-[20px] p-1.5">
      <DockButton icon={ImagePlus} id="btn-add" name="Add" label="Add files (Ctrl+O)" onClick={onAddFiles} />
      <DockButton icon={StickyNote} id="btn-note" name="Note" label="New note (N)" onClick={onAddNote} />
      <DockButton icon={LayoutGrid} id="btn-arrange" name="Tidy up" label="Tidy up (L)" onClick={onTidyUp} disabled={!canTidyUp} />
      <DockButton icon={Pipette} id="btn-color" name="Color" label="Pick a color from the screen (P)" onClick={onPickColor} />
      <span data-opens>
        <DockButton icon={Eye} id="btn-look" name="See-through" on={lookOpen} onClick={onToggleLook} />
      </span>
    </div>
  );
}
