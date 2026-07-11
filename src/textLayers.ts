import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { escapeDrawtext } from './reel/textReveal'
import { ensureFontFile, type FontId } from './reel/fontRegistry'

export type TextAnimation = 'none' | 'fade_in' | 'slide_up' | 'pop_in' | 'typewriter'

export interface TextLayer {
  id: string
  text: string
  /** Center-anchor position, 0-100 (percent of frame width/height). */
  xPct: number
  yPct: number
  fontId: FontId
  /** Font size as a percent of frame height, so it scales correctly at any resolution. */
  fontSizePct: number
  color: string
  bold: boolean
  animation: TextAnimation
  /** When the entrance animation starts, in seconds. */
  animAt: number
  /** How long the entrance animation takes, in seconds. */
  animDuration: number
  background: boolean
  backgroundColor: string
}

let counter = 0
export function createTextLayer(overrides: Partial<TextLayer> = {}): TextLayer {
  counter += 1
  return {
    id: `text_${Date.now()}_${counter}`,
    text: 'Your text here',
    xPct: 50,
    yPct: 80,
    fontId: 'inter',
    fontSizePct: 7,
    color: '#ffffff',
    bold: true,
    animation: 'none',
    animAt: 0,
    animDuration: 0.6,
    background: false,
    backgroundColor: '#000000',
    ...overrides,
  }
}

function styleSuffix(layer: TextLayer): string {
  const parts = [':borderw=2:bordercolor=black@0.6']
  if (layer.background) {
    parts.push(`:box=1:boxcolor=${layer.backgroundColor}@0.55:boxborderw=10`)
  }
  return parts.join('')
}

/** Builds the drawtext filter(s) for a single animated text layer. */
function buildLayerFilter(layer: TextLayer, fontFile: string): string {
  const safeText = escapeDrawtext(layer.text)
  const xBase = `(main_w*${(layer.xPct / 100).toFixed(4)})-text_w/2`
  const yBase = `(main_h*${(layer.yPct / 100).toFixed(4)})-text_h/2`
  const style = styleSuffix(layer)
  const at = layer.animAt
  const dur = Math.max(0.05, layer.animDuration)
  const tEnd = at + dur

  const base = (x: string, y: string, extra: string) =>
    `drawtext=text='${safeText}':fontfile=${fontFile}:fontsize=FONTSIZE:fontcolor=${layer.color}:x='${x}':y='${y}'${extra}${style}`

  if (layer.animation === 'fade_in') {
    const alpha = `if(lt(t\\,${at.toFixed(3)})\\,0\\,if(lt(t\\,${tEnd.toFixed(3)})\\,(t-${at.toFixed(3)})/${dur.toFixed(3)}\\,1))`
    return base(xBase, yBase, `:alpha='${alpha}'`)
  }

  if (layer.animation === 'slide_up') {
    const slideDist = 60
    const yExpr =
      `if(lt(t\\,${at.toFixed(3)})\\,${yBase}+${slideDist}\\,` +
      `if(lt(t\\,${tEnd.toFixed(3)})\\,${yBase}+${slideDist}*(1-(t-${at.toFixed(3)})/${dur.toFixed(3)})\\,${yBase}))`
    const alpha = `if(lt(t\\,${at.toFixed(3)})\\,0\\,if(lt(t\\,${tEnd.toFixed(3)})\\,(t-${at.toFixed(3)})/${dur.toFixed(3)}\\,1))`
    return base(xBase, yExpr, `:alpha='${alpha}'`)
  }

  if (layer.animation === 'pop_in') {
    // fontsize can't be a time expression directly in all builds, so approximate
    // the "pop" via a quick alpha+y settle instead (broadly supported).
    const bounce = `${yBase}-8*sin(PI*min(1\\,(t-${at.toFixed(3)})/${dur.toFixed(3)}))`
    const yExpr = `if(lt(t\\,${at.toFixed(3)})\\,${yBase}\\,if(lt(t\\,${tEnd.toFixed(3)})\\,${bounce}\\,${yBase}))`
    const alpha = `if(lt(t\\,${at.toFixed(3)})\\,0\\,if(lt(t\\,${tEnd.toFixed(3)})\\,(t-${at.toFixed(3)})/${dur.toFixed(3)}\\,1))`
    return base(xBase, yExpr, `:alpha='${alpha}'`)
  }

  if (layer.animation === 'typewriter') {
    const chars = [...layer.text]
    const charDur = Math.max(0.02, dur / Math.max(chars.length, 1))
    const parts: string[] = []
    for (let i = 0; i < chars.length; i++) {
      const partial = escapeDrawtext(chars.slice(0, i + 1).join(''))
      const tChar = at + i * charDur
      const tNext = i === chars.length - 1 ? Number.MAX_SAFE_INTEGER : at + (i + 1) * charDur
      parts.push(
        `drawtext=text='${partial}':fontfile=${fontFile}:fontsize=FONTSIZE:fontcolor=${layer.color}:x='${xBase}':y='${yBase}':` +
          `enable='between(t,${tChar.toFixed(4)},${tNext === Number.MAX_SAFE_INTEGER ? '999999' : tNext.toFixed(4)})'${style}`,
      )
    }
    return parts.join(',')
  }

  // none / cinematic-static
  return base(xBase, yBase, '')
}

/** Builds the combined `-vf` drawtext filter chain for all text layers, baking each layer's font into ffmpeg's FS first. */
export async function buildDrawtextFilters(ffmpeg: FFmpeg, layers: TextLayer[], videoHeight: number): Promise<string> {
  const parts: string[] = []
  for (const layer of layers) {
    if (!layer.text.trim()) continue
    const fontFile = await ensureFontFile(ffmpeg, layer.fontId, layer.bold)
    const fontSizePx = Math.max(8, Math.round((layer.fontSizePct / 100) * videoHeight))
    const filter = buildLayerFilter(layer, fontFile).replaceAll('FONTSIZE', String(fontSizePx))
    parts.push(filter)
  }
  return parts.join(',')
}
