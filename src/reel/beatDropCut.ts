import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type BeatDropStyle = 'black' | 'white' | 'flash'

export interface BeatDropOptions {
  beatTimes: number[]
  style?: BeatDropStyle
  shake?: boolean
  shakePx?: number
  flashDur?: number
}

/** Evenly-spaced beat timestamps, used when the user hasn't tapped/entered real beats. */
export function evenlySpacedBeats(duration: number, nBeats: number): number[] {
  const interval = duration / (nBeats + 1)
  return Array.from({ length: nBeats }, (_, i) => interval * (i + 1))
}

/** Hard cuts to black/white/flash + optional screen shake on each beat timestamp. */
export async function applyBeatDropCut(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: BeatDropOptions,
  onProgress?: (message: string) => void,
): Promise<void> {
  const { beatTimes, style = 'flash', shake = true, shakePx = 10, flashDur = 0.08 } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, hasAudio } = info

  const color = style === 'black' ? 'black' : 'white'
  const alpha = style !== 'black' ? 0.95 : 1.0

  const drawboxFilters = beatTimes.map((t) => {
    const tStart = Math.max(0, t - 0.01)
    const tEnd = t + flashDur
    return (
      `drawbox=x=0:y=0:w=${w}:h=${h}:color=${color}@${alpha}:t=fill:` +
      `enable='between(t,${tStart.toFixed(4)},${tEnd.toFixed(4)})'`
    )
  })

  const filters: string[] = []
  if (shake) {
    // Commas inside this expression are backslash-escaped rather than quoted:
    // ffmpeg's filtergraph tokenizer mis-parses long quoted crop expressions
    // with several nested comma-bearing function calls (verified empirically).
    const shakeExprs = beatTimes.map(
      (t) =>
        `if(between(t\\,${t.toFixed(4)}\\,${(t + 0.25).toFixed(4)})\\,` +
        `${shakePx}*sin(40*(t-${t.toFixed(4)}))*exp(-12*(t-${t.toFixed(4)}))\\,0)`,
    )
    const dx = shakeExprs.join('+') || '0'
    filters.push(
      `crop=w=${w - shakePx * 2}:h=${h}:x=(${dx})+${shakePx}:y=0`,
      `scale=${w}:${h}`,
    )
  }
  filters.push(...drawboxFilters)

  const vf = filters.length ? filters.join(',') : 'null'

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying beat drop cut (${beatTimes.length} beats)...`)
  await ffmpeg.exec(args)
}
