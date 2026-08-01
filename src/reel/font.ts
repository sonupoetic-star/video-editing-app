import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { withBase } from '../baseUrl'

const FONT_FILENAME = 'font.woff'
let loaded = false

/**
 * Writes the bundled Inter font into ffmpeg's virtual filesystem so
 * `drawtext` filters have a `fontfile` to render with - ffmpeg.wasm's core
 * has no default font (fontconfig isn't available in the sandbox).
 */
export async function ensureFont(ffmpeg: FFmpeg): Promise<string> {
  if (loaded) return FONT_FILENAME
  const res = await fetch(withBase('/fonts/inter-bold.woff'))
  const bytes = new Uint8Array(await res.arrayBuffer())
  await ffmpeg.writeFile(FONT_FILENAME, bytes)
  loaded = true
  return FONT_FILENAME
}
