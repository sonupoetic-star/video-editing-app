import { useState } from 'react'
import { groupedEffects, type ViralEffect } from '../reel/effectRegistry'
import { withBase } from '../baseUrl'

interface EffectCardGridProps {
  value: ViralEffect
  onChange: (id: ViralEffect) => void
  disabled?: boolean
}

export function EffectCardGrid({ value, onChange, disabled }: EffectCardGridProps) {
  const groups = groupedEffects()
  const activeGroup = groups.find((g) => g.effects.some((e) => e.id === value))?.group ?? groups[0].group
  const [openGroup, setOpenGroup] = useState(activeGroup)

  return (
    <div className="effect-grid-wrap">
      <div className="effect-group-tabs">
        {groups.map((g) => (
          <button
            key={g.group}
            type="button"
            className={g.group === openGroup ? 'group-tab active' : 'group-tab'}
            onClick={() => setOpenGroup(g.group)}
            disabled={disabled}
          >
            {g.group}
          </button>
        ))}
      </div>

      <div className="effect-card-grid">
        {groups
          .find((g) => g.group === openGroup)
          ?.effects.map((e) => (
            <button
              key={e.id}
              type="button"
              className={e.id === value ? 'effect-card selected' : 'effect-card'}
              onClick={() => onChange(e.id)}
              disabled={disabled}
            >
              <span className="effect-thumb">
                {e.thumb ? (
                  <img src={withBase(e.thumb)} alt="" loading="lazy" onError={(ev) => ((ev.currentTarget.style.display = 'none'))} />
                ) : null}
                <span className="effect-thumb-fallback">{e.label.slice(0, 1)}</span>
              </span>
              <span className="effect-card-label">{e.label}</span>
            </button>
          ))}
      </div>
    </div>
  )
}
