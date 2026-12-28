import type { Settings } from "../api";
import { plainButton } from "./Buttons";
import { Popover } from "./Popover";
import { Row, Switch } from "./SettingRow";

interface Props {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onClickThrough: () => void;
  onClose: () => void;
}

export function LookPanel({ settings, onChange, onClickThrough, onClose }: Props) {
  return (
    <Popover onClose={onClose} className="bottom-[84px] left-1/2 -ml-[155px] w-[310px] origin-bottom px-5 py-3 max-[330px]:left-2.5 max-[330px]:ml-0">
      <Row label="See-through">
        <span className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={90}
            step={5}
            aria-label="See-through"
            data-testid="see-through"
            value={settings.seeThrough}
            onChange={(e) => onChange({ seeThrough: Number(e.target.value) })}
            style={{ "--fill": `${(settings.seeThrough / 90) * 100}%` } as React.CSSProperties}
            className="w-[120px]"
          />
          <span className="w-9 text-right text-[13px] tabular-nums text-white/65">{settings.seeThrough}%</span>
        </span>
      </Row>
      <Row label="Only the pictures" hint="Hides the board behind them">
        <Switch id="set-bare" label="Only the pictures" on={settings.bare} onChange={(bare) => onChange({ bare })} />
      </Row>
      <Row label="Black and white">
        <Switch id="set-grey" label="Black and white" on={settings.grey} onChange={(grey) => onChange({ grey })} />
      </Row>
      <Row label="Click through" hint={settings.hotkeys.through ? `${settings.hotkeys.through} brings it back` : "The icon next to the clock brings it back"}>
        <button
          type="button"
          data-testid="btn-through"
          className={plainButton}
          onClick={onClickThrough}
        >
          Turn on
        </button>
      </Row>
    </Popover>
  );
}
