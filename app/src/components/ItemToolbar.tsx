import { Contrast, Copy, Crop, Ellipsis, FlipHorizontal2, LayoutGrid, Pause, Play, RotateCw, Trash2, Volume2, VolumeX } from "lucide-react";
import type { Item } from "../api";
import type { Point } from "../geometry";
import type { ItemActions } from "../hooks/useItemActions";
import { isPicture } from "../hooks/useWorkspace";
import { NOTE_COLORS } from "../note";
import { DockButton } from "./Buttons";

interface Props {
  selectedItems: Item[];
  actions: ItemActions;
  onMore: (at: Point) => void;
}

export function ItemToolbar({ selectedItems, actions, onMore }: Props) {
  const { onlyItem } = actions;
  const video = onlyItem?.kind === "video" ? onlyItem : null;
  const pictures = selectedItems.filter(isPicture);
  const notes = selectedItems.filter((i) => !isPicture(i));
  const allGrey = pictures.length > 0 && pictures.every((i) => i.grey);

  return (
    <div data-testid="tools" className="glass pop pointer-events-auto flex max-w-full items-center overflow-x-auto rounded-[20px] p-1.5">
      {video && (
        <>
          <DockButton icon={video.paused ? Play : Pause} id="tool-play" name={video.paused ? "Play" : "Pause"} onClick={actions.togglePlaying} />
          <DockButton icon={video.sound ? Volume2 : VolumeX} id="tool-sound" name="Sound" on={!!video.sound} onClick={actions.toggleSound} />
        </>
      )}
      {onlyItem && isPicture(onlyItem) && <DockButton icon={Crop} id="tool-crop" name="Crop" onClick={actions.startCrop} />}
      {pictures.length > 0 && (
        <>
          <DockButton icon={FlipHorizontal2} id="tool-flip" name="Flip" onClick={actions.flip("flipX")} />
          <DockButton icon={RotateCw} id="tool-turn" name="Turn" onClick={actions.turnQuarter} />
          <DockButton icon={Contrast} id="tool-grey" name="B&W" label="Black and white" on={allGrey} onClick={actions.toggleGrey} />
        </>
      )}
      {notes.length === selectedItems.length && (
        <span className="flex items-center gap-1 px-2">
          {Object.entries(NOTE_COLORS).map(([name, c]) => (
            <button
              key={name}
              type="button"
              aria-label={`Make it ${name}`}
              data-testid={`note-${name}`}
              onClick={() => actions.setNoteColor(name)}
              className="press flex h-9 w-8 items-center justify-center"
            >
              <span
                style={{ background: c.dot }}
                className={`h-6 w-6 rounded-full ${notes.every((n) => (n.color ?? "dark") === name) ? "ring-2 ring-white ring-offset-2 ring-offset-[#33343A]" : "ring-1 ring-white/25"}`}
              />
            </button>
          ))}
        </span>
      )}
      {selectedItems.length > 1 && <DockButton icon={LayoutGrid} id="tool-arrange" name="Tidy up" onClick={actions.tidyUp} />}
      <DockButton icon={Copy} id="tool-copy" name="Duplicate" onClick={actions.duplicate} />
      <DockButton
        icon={Ellipsis}
        id="tool-more"
        name="More"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onMore({ x: r.left, y: r.top - 12 });
        }}
      />
      <DockButton icon={Trash2} id="tool-delete" name="Delete" danger onClick={actions.remove} />
    </div>
  );
}
