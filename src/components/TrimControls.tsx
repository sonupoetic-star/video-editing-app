interface TrimControlsProps {
  duration: number
  trimStart: number
  trimEnd: number
  onChange: (start: number, end: number) => void
  disabled?: boolean
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = (seconds % 60).toFixed(1)
  return `${m}:${s.padStart(4, '0')}`
}

export function TrimControls({
  duration,
  trimStart,
  trimEnd,
  onChange,
  disabled,
}: TrimControlsProps) {
  return (
    <fieldset className="trim-controls" disabled={disabled || duration === 0}>
      <legend>Trim</legend>

      <label className="slider-row">
        <span>Start</span>
        <input
          type="range"
          min={0}
          max={duration}
          step={0.1}
          value={trimStart}
          onChange={(e) => {
            const start = Math.min(Number(e.target.value), trimEnd - 0.1)
            onChange(Math.max(0, start), trimEnd)
          }}
        />
        <span className="value">{formatTime(trimStart)}</span>
      </label>

      <label className="slider-row">
        <span>End</span>
        <input
          type="range"
          min={0}
          max={duration}
          step={0.1}
          value={trimEnd}
          onChange={(e) => {
            const end = Math.max(Number(e.target.value), trimStart + 0.1)
            onChange(trimStart, Math.min(duration, end))
          }}
        />
        <span className="value">{formatTime(trimEnd)}</span>
      </label>
    </fieldset>
  )
}
