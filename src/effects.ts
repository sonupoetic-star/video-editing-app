export interface Effects {
  brightness: number // -100..100, 0 = no change
  contrast: number // -100..100, 0 = no change
  saturation: number // -100..100, 0 = no change
  blur: number // 0..20, 0 = no blur
  grayscale: boolean
  sepia: boolean
  invert: boolean
}

export const DEFAULT_EFFECTS: Effects = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  blur: 0,
  grayscale: false,
  sepia: false,
  invert: false,
}

/** Builds a CSS `filter` value for live <video> preview. */
export function toCssFilter(effects: Effects): string {
  const parts: string[] = []
  const brightnessPct = 100 + effects.brightness
  const contrastPct = 100 + effects.contrast
  const saturatePct = 100 + effects.saturation

  parts.push(`brightness(${brightnessPct}%)`)
  parts.push(`contrast(${contrastPct}%)`)
  parts.push(`saturate(${saturatePct}%)`)
  if (effects.blur > 0) parts.push(`blur(${effects.blur}px)`)
  if (effects.grayscale) parts.push('grayscale(100%)')
  if (effects.sepia) parts.push('sepia(100%)')
  if (effects.invert) parts.push('invert(100%)')

  return parts.join(' ')
}

/** Builds an ffmpeg `-vf` filter chain matching the preview as closely as possible. */
export function toFfmpegFilter(effects: Effects): string {
  const parts: string[] = []

  const brightness = (effects.brightness / 100).toFixed(2) // -1..1
  const contrast = (1 + effects.contrast / 100).toFixed(2) // 0..2
  const saturation = (1 + effects.saturation / 100).toFixed(2) // 0..2
  parts.push(`eq=brightness=${brightness}:contrast=${contrast}:saturation=${saturation}`)

  if (effects.grayscale) parts.push('hue=s=0')
  if (effects.sepia) {
    parts.push(
      'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131:0',
    )
  }
  if (effects.invert) parts.push('negate')
  if (effects.blur > 0) {
    const radius = Math.round(effects.blur)
    parts.push(`boxblur=${radius}:1`)
  }

  return parts.join(',')
}
