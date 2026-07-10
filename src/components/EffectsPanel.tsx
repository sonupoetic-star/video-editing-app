import type { Effects } from '../effects'

interface EffectsPanelProps {
  effects: Effects
  onChange: (effects: Effects) => void
  disabled?: boolean
}

export function EffectsPanel({ effects, onChange, disabled }: EffectsPanelProps) {
  const update = <K extends keyof Effects>(key: K, value: Effects[K]) => {
    onChange({ ...effects, [key]: value })
  }

  return (
    <fieldset className="effects-panel" disabled={disabled}>
      <legend>Effects</legend>

      <label className="slider-row">
        <span>Brightness</span>
        <input
          type="range"
          min={-100}
          max={100}
          value={effects.brightness}
          onChange={(e) => update('brightness', Number(e.target.value))}
        />
        <span className="value">{effects.brightness}</span>
      </label>

      <label className="slider-row">
        <span>Contrast</span>
        <input
          type="range"
          min={-100}
          max={100}
          value={effects.contrast}
          onChange={(e) => update('contrast', Number(e.target.value))}
        />
        <span className="value">{effects.contrast}</span>
      </label>

      <label className="slider-row">
        <span>Saturation</span>
        <input
          type="range"
          min={-100}
          max={100}
          value={effects.saturation}
          onChange={(e) => update('saturation', Number(e.target.value))}
        />
        <span className="value">{effects.saturation}</span>
      </label>

      <label className="slider-row">
        <span>Blur</span>
        <input
          type="range"
          min={0}
          max={20}
          value={effects.blur}
          onChange={(e) => update('blur', Number(e.target.value))}
        />
        <span className="value">{effects.blur}</span>
      </label>

      <div className="toggle-row">
        <label>
          <input
            type="checkbox"
            checked={effects.grayscale}
            onChange={(e) => update('grayscale', e.target.checked)}
          />
          Grayscale
        </label>
        <label>
          <input
            type="checkbox"
            checked={effects.sepia}
            onChange={(e) => update('sepia', e.target.checked)}
          />
          Sepia
        </label>
        <label>
          <input
            type="checkbox"
            checked={effects.invert}
            onChange={(e) => update('invert', e.target.checked)}
          />
          Invert
        </label>
      </div>
    </fieldset>
  )
}
