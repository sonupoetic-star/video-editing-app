import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export interface ZoomBlurOptions {
  at?: number[]
  duration?: number
  intensity?: number
}

/** Radial "warp speed" blur burst(s) at one or more timestamps. */
export async function applyZoomBlur(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: ZoomBlurOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { duration = 0.3, intensity = 0.8 } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { duration: totalDur, hasAudio } = info
  const at = opts.at ?? [totalDur / 2]

  const maxBlur = Math.round(intensity * 10)
  // Chained if/else (not summed) so overlapping/adjacent windows don't double-count
  // the base image - each burst point is mutually exclusive with the others.
  let expr = 'A'
  for (let i = at.length - 1; i >= 0; i--) {
    const t = at[i]
    const tEnd = Math.min(t + duration, totalDur)
    const mixAmount = `${intensity}*sin(PI*(t-${t.toFixed(4)})/${duration.toFixed(4)})`
    expr = `if(between(t\\,${t.toFixed(4)}\\,${tEnd.toFixed(4)})\\,B*(${mixAmount})+A*(1-(${mixAmount}))\\,${expr})`
  }

  const filterComplex =
    `split=2[orig][blur];` +
    `[blur]boxblur=${maxBlur}:${Math.floor(maxBlur / 2)}[blurred];` +
    `[orig][blurred]blend=all_expr='${expr}'`

  const args = ['-i', inputName, '-filter_complex', filterComplex, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying zoom blur (${at.length} bursts)...`)
  await ffmpeg.exec(args)
}
