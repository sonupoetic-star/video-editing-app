import type { AudioMixMode } from '../reel/audioMix'

export interface AudioSettings {
  file: File | null
  mode: AudioMixMode
  gain: number
  fadeInDur: number
  fadeOutDur: number
  keyframesText: string
}

interface AudioPanelProps {
  value: AudioSettings
  onChange: (value: AudioSettings) => void
  disabled?: boolean
}

export function AudioPanel({ value, onChange, disabled }: AudioPanelProps) {
  const update = (patch: Partial<AudioSettings>) => onChange({ ...value, ...patch })

  return (
    <div className="effect-controls">
      <label className="uploader small">
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => update({ file: e.target.files?.[0] ?? null })}
          disabled={disabled}
        />
        <span>{value.file ? value.file.name : 'Click to choose an audio track'}</span>
      </label>

      <label className="field">
        <span>Mode</span>
        <select value={value.mode} onChange={(e) => update({ mode: e.target.value as AudioMixMode })} disabled={disabled}>
          <option value="replace">Replace video's audio</option>
          <option value="mix">Mix with video's audio</option>
        </select>
      </label>

      <label className="field">
        <span>Volume boost ({value.gain.toFixed(2)}x)</span>
        <input
          type="range"
          min={0}
          max={3}
          step={0.05}
          value={value.gain}
          onChange={(e) => update({ gain: Number(e.target.value) })}
          disabled={disabled}
        />
      </label>

      <label className="field">
        <span>Fade in (s)</span>
        <input
          type="number"
          min={0}
          step="0.1"
          value={value.fadeInDur}
          onChange={(e) => update({ fadeInDur: Number(e.target.value) })}
          disabled={disabled}
        />
      </label>

      <label className="field">
        <span>Fade out (s)</span>
        <input
          type="number"
          min={0}
          step="0.1"
          value={value.fadeOutDur}
          onChange={(e) => update({ fadeOutDur: Number(e.target.value) })}
          disabled={disabled}
        />
      </label>

      <label className="field">
        <span>Volume automation (optional, "time:volume" pairs)</span>
        <input
          type="text"
          placeholder="e.g. 0:1, 5:0.3, 8:1 (duck down at 5s, back up at 8s)"
          value={value.keyframesText}
          onChange={(e) => update({ keyframesText: e.target.value })}
          disabled={disabled}
        />
      </label>
    </div>
  )
}
