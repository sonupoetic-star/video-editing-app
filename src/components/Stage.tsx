import { useEffect, useRef, useState, type RefObject } from 'react'
import type { TextLayer } from '../textLayers'
import { getFontDef } from '../reel/fontRegistry'

interface StageProps {
  videoUrl: string
  videoRef: RefObject<HTMLVideoElement | null>
  onLoadedMetadata: () => void
  filterCss: string
  layers: TextLayer[]
  selectedId: string | null
  onSelect: (id: string) => void
  onDrag: (id: string, xPct: number, yPct: number) => void
}

export function Stage({ videoUrl, videoRef, onLoadedMetadata, filterCss, layers, selectedId, onSelect, onDrag }: StageProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const [stageHeight, setStageHeight] = useState(0)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return

    // Seed synchronously - some environments delay/skip the observer's
    // first async callback, so don't rely on it alone.
    setStageHeight(stage.getBoundingClientRect().height)

    const observer = new ResizeObserver((entries) => {
      setStageHeight(entries[0].contentRect.height)
    })
    observer.observe(stage)

    const onWindowResize = () => setStageHeight(stage.getBoundingClientRect().height)
    window.addEventListener('resize', onWindowResize)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', onWindowResize)
    }
  }, [])

  const handleLoadedMetadata = () => {
    // The video's intrinsic size (and thus the stage's auto height) is only
    // known once metadata loads - re-measure here rather than relying only
    // on ResizeObserver.
    if (stageRef.current) setStageHeight(stageRef.current.getBoundingClientRect().height)
    onLoadedMetadata()
  }

  const startDrag = (e: React.PointerEvent, id: string) => {
    e.preventDefault()
    onSelect(id)
    const stage = stageRef.current
    if (!stage) return

    const move = (ev: PointerEvent) => {
      const rect = stage.getBoundingClientRect()
      const xPct = Math.min(100, Math.max(0, ((ev.clientX - rect.left) / rect.width) * 100))
      const yPct = Math.min(100, Math.max(0, ((ev.clientY - rect.top) / rect.height) * 100))
      onDrag(id, xPct, yPct)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <div className="stage" ref={stageRef}>
      <video
        ref={videoRef}
        src={videoUrl}
        controls
        onLoadedMetadata={handleLoadedMetadata}
        className="preview stage-video"
        style={{ filter: filterCss }}
      />
      {layers.map((layer) => {
        const font = getFontDef(layer.fontId)
        const fontSizePx = Math.max(8, (layer.fontSizePct / 100) * stageHeight)
        return (
          <div
            key={layer.id}
            className={layer.id === selectedId ? 'stage-text selected' : 'stage-text'}
            style={{
              left: `${layer.xPct}%`,
              top: `${layer.yPct}%`,
              fontSize: `${fontSizePx}px`,
              color: layer.color,
              fontFamily: font.cssFamily,
              fontWeight: layer.bold ? 700 : 400,
              background: layer.background ? `${layer.backgroundColor}8c` : 'transparent',
              padding: layer.background ? '0.15em 0.4em' : undefined,
              borderRadius: layer.background ? '4px' : undefined,
            }}
            onPointerDown={(e) => startDrag(e, layer.id)}
          >
            {layer.text || 'Your text here'}
          </div>
        )
      })}
    </div>
  )
}
