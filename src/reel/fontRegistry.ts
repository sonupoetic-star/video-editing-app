import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { withBase } from '../baseUrl'

export type FontId = 'inter' | 'playfair' | 'bebas' | 'mono'

export interface FontDef {
  id: FontId
  label: string
  cssFamily: string
  /** woff files to write into ffmpeg's virtual FS, keyed by weight. */
  weights: Partial<Record<'regular' | 'semibold' | 'bold', string>>
}

export const FONTS: FontDef[] = [
  {
    id: 'inter',
    label: 'Inter (sans)',
    cssFamily: 'Inter',
    weights: { regular: '/fonts/inter-regular.woff', semibold: '/fonts/inter-semibold.woff', bold: '/fonts/inter-bold.woff' },
  },
  {
    id: 'playfair',
    label: 'Playfair Display (serif)',
    cssFamily: 'Playfair Display',
    weights: { bold: '/fonts/playfair-display-bold.woff' },
  },
  {
    id: 'bebas',
    label: 'Bebas Neue (display)',
    cssFamily: 'Bebas Neue',
    weights: { regular: '/fonts/bebas-neue-regular.woff' },
  },
  {
    id: 'mono',
    label: 'Roboto Mono',
    cssFamily: 'Roboto Mono',
    weights: { regular: '/fonts/roboto-mono-regular.woff', bold: '/fonts/roboto-mono-bold.woff' },
  },
]

export function getFontDef(id: FontId): FontDef {
  return FONTS.find((f) => f.id === id) ?? FONTS[0]
}

const written = new Set<string>()

/**
 * Writes the given font's woff file into ffmpeg's virtual filesystem
 * (picking the boldest available weight for the "bold" request) and
 * returns the filename to use as `drawtext`'s `fontfile`.
 */
export async function ensureFontFile(ffmpeg: FFmpeg, id: FontId, bold: boolean): Promise<string> {
  const font = getFontDef(id)
  const weightKey = bold ? (font.weights.bold ? 'bold' : font.weights.semibold ? 'semibold' : 'regular') : font.weights.regular ? 'regular' : 'bold'
  const url = font.weights[weightKey] ?? Object.values(font.weights)[0]!
  const filename = `font_${id}_${weightKey}.woff`

  if (!written.has(filename)) {
    const res = await fetch(withBase(url))
    const bytes = new Uint8Array(await res.arrayBuffer())
    await ffmpeg.writeFile(filename, bytes)
    written.add(filename)
  }
  return filename
}
