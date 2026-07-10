import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'
import { tmpName, concatFiles, cleanup } from './pipeline'

export interface GlitchOptions {
  glitchAt: number[]
  glitchDur?: number
  rgbShiftPx?: number
  intensity?: number
}

/**
 * RGB channel split (chromatic aberration) + a couple of color-band flashes,
 * applied only within the short glitch window(s) — not the whole timeline —
 * so the expensive per-pixel `geq` filter runs on seconds of footage instead
 * of the entire clip.
 */
function buildGlitchFilter(w: number, h: number, localDur: number, rgbShiftPx: number, intensity: number): string {
  const shift = Math.round(rgbShiftPx * intensity)
  const filters = [`geq=r='r(X+${shift},Y)':g='g(X,Y)':b='b(X-${shift},Y)'`]

  const noiseAt = localDur * 0.4
  const noiseEnd = noiseAt + 0.05
  filters.push(
    `drawbox=x=0:y=${Math.floor(h / 4)}:w=${w}:h=${Math.floor(h / 8)}:` +
      `color=cyan@0.15:t=fill:enable='between(t,${noiseAt.toFixed(4)},${noiseEnd.toFixed(4)})'`,
    `drawbox=x=0:y=${Math.floor(h / 2)}:w=${Math.floor(w / 2)}:h=${Math.floor(h / 6)}:` +
      `color=magenta@0.12:t=fill:enable='between(t,${noiseAt.toFixed(4)},${noiseEnd.toFixed(4)})'`,
  )

  return filters.join(',')
}

/** Applies a glitch transition at one or more timestamps within a single clip. */
export async function applyGlitchTransition(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: GlitchOptions,
  onProgress?: (message: string) => void,
): Promise<void> {
  const { glitchAt, glitchDur = 0.4, rgbShiftPx = 18, intensity = 0.8 } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, duration, hasAudio } = info

  const points = [...glitchAt].sort((a, b) => a - b)
  const segFiles: string[] = []
  let cursor = 0

  for (let i = 0; i < points.length; i++) {
    const t = points[i]
    const segStart = Math.max(cursor, t - glitchDur / 2)
    const segEnd = Math.min(duration, t + glitchDur / 2)
    if (segEnd <= segStart) continue

    if (segStart > cursor) {
      const pre = tmpName()
      await ffmpeg.exec([
        '-ss', cursor.toFixed(6),
        '-t', (segStart - cursor).toFixed(6),
        '-i', inputName,
        '-c', 'copy',
        pre,
      ])
      segFiles.push(pre)
    }

    const glitchClip = tmpName()
    const localDur = segEnd - segStart
    const vf = buildGlitchFilter(w, h, localDur, rgbShiftPx, intensity)
    const args = [
      '-ss', segStart.toFixed(6),
      '-t', localDur.toFixed(6),
      '-i', inputName,
      '-vf', vf,
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
    ]
    args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
    args.push('-pix_fmt', 'yuv420p', glitchClip)

    onProgress?.(`Rendering glitch ${i + 1}/${points.length}...`)
    await ffmpeg.exec(args)
    segFiles.push(glitchClip)

    cursor = segEnd
  }

  if (cursor < duration) {
    const post = tmpName()
    await ffmpeg.exec(['-ss', cursor.toFixed(6), '-i', inputName, '-c', 'copy', post])
    segFiles.push(post)
  }

  if (segFiles.length === 0) {
    throw new Error('No glitch segments were generated.')
  }

  onProgress?.('Concatenating...')
  await concatFiles(ffmpeg, segFiles, outputName)
  await cleanup(ffmpeg, segFiles)
}
