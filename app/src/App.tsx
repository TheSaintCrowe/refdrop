import { useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { getStart, saved, setThrough } from "./api";
import { pickScreenColor } from "./colorPicker";
import { BoardList } from "./components/BoardList";
import { BoardToolbar } from "./components/BoardToolbar";
import { plainButton } from "./components/Buttons";
import { CropBar } from "./components/CropBar";
import { EmptyBoard } from "./components/EmptyBoard";
import { ItemToolbar } from "./components/ItemToolbar";
import { LookPanel } from "./components/LookPanel";
import { Menu } from "./components/Menu";
import { SettingsDialog } from "./components/SettingsDialog";
import { Stage } from "./components/Stage";
import { StatusToast } from "./components/StatusToast";
import { TopBar } from "./components/TopBar";
import { bounds, fit, toWorld, type Point } from "./geometry";
import { useImports } from "./hooks/useImports";
import { useItemActions } from "./hooks/useItemActions";
import { useNotes } from "./hooks/useNotes";
import { useSettings } from "./hooks/useSettings";
import { useShortcuts } from "./hooks/useShortcuts";
import { useToast } from "./hooks/useToast";
import { useWorkspace } from "./hooks/useWorkspace";
import { boardChoices, itemChoices } from "./menuChoices";

const appWindow = getCurrentWindow();

type Panel = "boards" | "look" | "settings";

export function App() {
  const { toast, showToast } = useToast();
  const { start, setStart, settings, save, update } = useSettings(showToast);
  const workspace = useWorkspace(showToast);
  const { board, viewport, selected, selectedItems, select, gliding, boardCenter, mousePosition } = workspace;
  const { items } = board;
  const imports = useImports(workspace, showToast);
  const notes = useNotes(workspace, showToast);
  const actions = useItemActions(workspace, () => void save({ grey: !settings?.grey }));
  const { crop, setCrop } = actions;

  const [failed, setFailed] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [menuAt, setMenuAt] = useState<Point | null>(null);
  const [mouseInside, setMouseInside] = useState(true);
  const [draggingOver, setDraggingOver] = useState(false);
  const [clickThrough, setClickThrough] = useState(false);
  const [maximized, setMaximized] = useState(false);

  const openBoard = async (id: string) => {
    notes.edit(null);
    actions.reset();
    const opened = await board.open(id);
    const box = !opened.view && bounds(opened.items);
    if (box) board.setView(fit(box, viewport.current.size));
  };

  const pasteInCenter = () => void imports.pasteAt(boardCenter());
  const pickColor = () => void pickScreenColor(showToast);
  const toggleOnTop = () => settings && update({ onTop: !settings.onTop });

  const latestActions = useRef({ pasteInCenter, edit: notes.edit });
  latestActions.current = { pasteInCenter, edit: notes.edit };

  useEffect(() => {
    const trackMaximized = () => void appWindow.isMaximized().then(setMaximized);
    const listeners = [
      appWindow.onResized(trackMaximized),
      listen("leave", () => {
        latestActions.current.edit(null);
        void board.flush().then(saved, saved);
      }),
      listen<boolean>("through", (e) => setClickThrough(e.payload)),
      listen("add-copied", () => board.latest.current.id && latestActions.current.pasteInCenter()),
    ];
    void (async () => {
      try {
        const loaded = await getStart();
        setStart(loaded);
        setClickThrough(loaded.through);
        await openBoard(loaded.settings.board);
        if (loaded.addCopied) latestActions.current.pasteInCenter();
      } catch (e) {
        setFailed(String(e));
      }
    })();
    trackMaximized();
    const onEnter = () => setMouseInside(true);
    const onLeave = () => setMouseInside(false);
    document.documentElement.addEventListener("mouseenter", onEnter);
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      listeners.forEach((listener) => void listener.then((stop) => stop()));
      document.documentElement.removeEventListener("mouseenter", onEnter);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  useShortcuts({
    enabled: !!settings && panel !== "settings" && !menuAt,
    workspace,
    actions,
    paste: () => void imports.pasteAt(mousePosition()),
    copy: imports.copy,
    addFiles: imports.addFiles,
    addNote: notes.addNote,
    pickColor,
    toggleOnTop,
    openSettings: () => setPanel("settings"),
  });

  const rounded = maximized ? "" : "rounded-[18px]";
  if (failed) {
    return (
      <div className={`flex h-full flex-col items-center justify-center gap-4 bg-[#1A1B1F] p-6 text-center ${rounded}`}>
        <p className="text-[13.5px]">{failed}</p>
        <button type="button" className={plainButton} onClick={() => void appWindow.close()}>
          Close
        </button>
      </div>
    );
  }
  if (!start || !settings) return <div className={`h-full bg-[#1A1B1F] ${rounded}`} />;

  const showControls = !clickThrough && (mouseInside || !!panel || !!menuAt || !items.length);
  const hiddenClass = (slide: string) => (showControls ? "" : `pointer-events-none opacity-0 ${slide}`);
  const togglePanel = (which: Panel) => () => setPanel(panel === which ? null : which);
  const closePanel = () => setPanel(null);

  const turnOnClickThrough = () => {
    closePanel();
    select([]);
    void setThrough(true);
    showToast(`Clicks go through. ${settings.hotkeys.through || "The icon next to the clock"} brings it back`);
  };

  const menuChoices = () => {
    if (selectedItems.length) return itemChoices(workspace, actions, notes, () => void imports.copy());
    const pastePoint = menuAt ? toWorld(menuAt, board.latest.current.view) : boardCenter();
    return boardChoices(workspace, actions, {
      paste: () => void imports.pasteAt(pastePoint),
      addFiles: imports.addFiles,
      addNote: notes.addNote,
    });
  };

  const outline = draggingOver
    ? "inset 0 0 0 3px #8AB4FF"
    : showControls || !settings.bare
      ? "inset 0 0 0 1px rgba(255,255,255,.08)"
      : "none";

  return (
    <div
      data-testid="window"
      className={`relative h-full overflow-hidden ${rounded}`}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setDraggingOver(true);
      }}
      onDragLeave={(e) => !e.relatedTarget && setDraggingOver(false)}
      onDrop={(e) => {
        setDraggingOver(false);
        imports.drop(e);
      }}
    >
      <div
        className="absolute inset-0"
        data-testid="look"
        style={{ opacity: 1 - settings.seeThrough / 100, background: settings.bare ? "transparent" : "#1A1B1F" }}
      >
        {board.id && (
          <Stage
            board={board}
            selected={selected}
            onSelect={select}
            editing={notes.editing}
            onEdit={notes.edit}
            onTool={notes.applyTool}
            crop={crop}
            onCrop={(next) => crop && setCrop({ ...crop, crop: next })}
            onZoomTo={actions.zoomTo}
            viewport={viewport}
            grey={settings.grey}
            justAdded={imports.justAdded}
            gliding={gliding}
            dotted={!settings.bare}
            onMenu={setMenuAt}
          />
        )}
      </div>

      {!items.length && !imports.busy && board.id && <EmptyBoard over={draggingOver} onAdd={imports.addFiles} />}

      <div
        className={`pointer-events-none absolute inset-0 transition-shadow duration-200 ${rounded}`}
        style={{ boxShadow: outline }}
      />

      <TopBar
        boardName={board.name}
        boardsOpen={panel === "boards"}
        onTop={settings.onTop}
        hiddenClass={hiddenClass("-translate-y-2")}
        onToggleBoards={togglePanel("boards")}
        onToggleOnTop={toggleOnTop}
        onOpenSettings={() => setPanel("settings")}
      />

      {panel === "boards" && (
        <BoardList current={board.id} rename={board.rename} open={openBoard} flush={board.flush} showToast={showToast} onClose={closePanel} />
      )}
      {panel === "look" && (
        <LookPanel settings={settings} onChange={update} onClickThrough={turnOnClickThrough} onClose={closePanel} />
      )}
      {panel === "settings" && (
        <SettingsDialog settings={settings} refused={start.refusedHotkeys} version={start.version} save={save} onClose={closePanel} />
      )}
      {menuAt && <Menu at={menuAt} choices={menuChoices()} onClose={() => setMenuAt(null)} />}

      <div
        className={`chrome pointer-events-none absolute inset-x-2 bottom-3 flex justify-center ${crop || !notes.editing ? hiddenClass("translate-y-2") : "opacity-0"}`}
      >
        {crop ? (
          <CropBar onReset={() => setCrop({ ...crop, crop: [0, 0, 0, 0] })} onFinish={actions.finishCrop} />
        ) : selectedItems.length && !notes.editing ? (
          <ItemToolbar selectedItems={selectedItems} actions={actions} onMore={setMenuAt} />
        ) : (
          <BoardToolbar
            canTidyUp={items.length >= 2}
            lookOpen={panel === "look"}
            onAddFiles={imports.addFiles}
            onAddNote={notes.addNote}
            onTidyUp={actions.tidyUp}
            onPickColor={pickColor}
            onToggleLook={togglePanel("look")}
          />
        )}
      </div>

      <StatusToast toast={toast} busy={imports.busy} />
    </div>
  );
}
