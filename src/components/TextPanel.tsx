import type { TextAnimation, TextLayer } from '../textLayers'
import { FONTS, type FontId } from '../reel/fontRegistry'

interface TextPanelProps {
  layers: TextLayer[]
  selectedId: string | null
  onSelect: (id: string) => void
  onAdd: () => void
  onRemove: (id: string) => void
  onUpdate: (id: string, patch: Partial<TextLayer>) => void
  disabled?: boolean
}

export function TextPanel({ layers, selectedId, onSelect, onAdd, onRemove, onUpdate, disabled }: TextPanelProps) {
  const selected = layers.find((l) => l.id === selectedId) ?? null

  return (
    <div className="text-panel">
      <div className="layer-list">
        {layers.map((layer) => (
          <button
            key={layer.id}
            type="button"
            className={layer.id === selectedId ? 'layer-chip active' : 'layer-chip'}
            onClick={() => onSelect(layer.id)}
            disabled={disabled}
          >
            {layer.text || 'Untitled text'}
          </button>
        ))}
        <button type="button" className="btn btn-secondary" onClick={onAdd} disabled={disabled}>
          + Add text
        </button>
      </div>

      {selected && (
        <div className="effect-controls">
          <label className="field">
            <span>Text</span>
            <input
              type="text"
              value={selected.text}
              onChange={(e) => onUpdate(selected.id, { text: e.target.value })}
              disabled={disabled}
            />
          </label>

          <label className="field">
            <span>Font</span>
            <select
              value={selected.fontId}
              onChange={(e) => onUpdate(selected.id, { fontId: e.target.value as FontId })}
              disabled={disabled}
            >
              {FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Size (% of frame height)</span>
            <input
              type="range"
              min={2}
              max={20}
              step={0.5}
              value={selected.fontSizePct}
              onChange={(e) => onUpdate(selected.id, { fontSizePct: Number(e.target.value) })}
              disabled={disabled}
            />
          </label>

          <label className="field">
            <span>Color</span>
            <input
              type="color"
              value={selected.color}
              onChange={(e) => onUpdate(selected.id, { color: e.target.value })}
              disabled={disabled}
            />
          </label>

          <label className="toggle-inline">
            <input
              type="checkbox"
              checked={selected.bold}
              onChange={(e) => onUpdate(selected.id, { bold: e.target.checked })}
              disabled={disabled}
            />
            Bold
          </label>

          <label className="toggle-inline">
            <input
              type="checkbox"
              checked={selected.background}
              onChange={(e) => onUpdate(selected.id, { background: e.target.checked })}
              disabled={disabled}
            />
            Background box
          </label>

          {selected.background && (
            <label className="field">
              <span>Background color</span>
              <input
                type="color"
                value={selected.backgroundColor}
                onChange={(e) => onUpdate(selected.id, { backgroundColor: e.target.value })}
                disabled={disabled}
              />
            </label>
          )}

          <label className="field">
            <span>Animation</span>
            <select
              value={selected.animation}
              onChange={(e) => onUpdate(selected.id, { animation: e.target.value as TextAnimation })}
              disabled={disabled}
            >
              <option value="none">None (static)</option>
              <option value="fade_in">Fade in</option>
              <option value="slide_up">Slide up</option>
              <option value="pop_in">Pop in</option>
              <option value="typewriter">Typewriter</option>
            </select>
          </label>

          {selected.animation !== 'none' && (
            <>
              <label className="field">
                <span>Starts at (s)</span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={selected.animAt}
                  onChange={(e) => onUpdate(selected.id, { animAt: Number(e.target.value) })}
                  disabled={disabled}
                />
              </label>
              <label className="field">
                <span>Animation duration (s)</span>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  value={selected.animDuration}
                  onChange={(e) => onUpdate(selected.id, { animDuration: Number(e.target.value) })}
                  disabled={disabled}
                />
              </label>
            </>
          )}

          <p className="hint">Drag the text directly on the video preview to reposition it.</p>

          <button type="button" className="btn btn-secondary" onClick={() => onRemove(selected.id)} disabled={disabled}>
            Delete this text
          </button>
        </div>
      )}
    </div>
  )
}
