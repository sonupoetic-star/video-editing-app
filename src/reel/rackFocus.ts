import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type FocusPosition = 'foreground' | 'background' | 'center'

function focusRegion(pos: FocusPosition, h: number): [number, number] {
  if (pos === 'foreground') return [Math.round(h * 0.55), h]
  if (pos === 'background') return [0, Math.round(h * 0.45)]
  return [Math.round(h * 0.25), Math.round(h * 0.75)]
}

/** Simulates a cinema lens rack focus: blur crossfades from one region to another mid-clip. */
export async function applyRackFocus(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  focusFrom: FocusPosition = 'background',
  focusTo: FocusPosition = 'foreground',
  rackAt = 2.0,
  rackDur = 0.6,
  blurStrength = 18,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const { height: h, hasAudio } = info
  const [fromTop, fromBot] = focusRegion(focusFrom, h)
  const [toTop, toBot] = focusRegion(focusTo, h)
  const rackEnd = rackAt + rackDur
  const b = blurStrength

  const progress = `if(lt(t\\,${rackAt.toFixed(4)})\\,0\\,if(lt(t\\,${rackEnd.toFixed(4)})\\,(t-${rackAt.toFixed(4)})/${rackDur.toFixed(4)}\\,1))`
  const sharpA = `(between(Y\\,${fromTop}\\,${fromBot}))*(1-${progress})+(between(Y\\,${toTop}\\,${toBot}))*${progress}`
  const blurAlpha = `1-min(1\\,${sharpA})`

  const filterComplex =
    `[0:v]split=2[orig][to_blur];` +
    `[to_blur]boxblur=${b}:${Math.floor(b / 2)}[blurred];` +
    `[orig][blurred]blend=all_expr='${blurAlpha}*B+(1-${blurAlpha})*A'`

  const args = ['-i', inputName, '-filter_complex', filterComplex, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying rack focus (${focusFrom} to ${focusTo})...`)
  await ffmpeg.exec(args)
}

/** Opens blurry and pulls into sharp focus - a dramatic reveal opener. */
export async function applyFocusPullReveal(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  blurInDur = 0.8,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const b = 24

  const filterComplex =
    `[0:v]split=2[orig][blr];` +
    `[blr]boxblur=${b}:${Math.floor(b / 2)}[blurred];` +
    `[orig][blurred]blend=all_expr='if(lt(t\\,${blurInDur.toFixed(3)})\\,B*(1-t/${blurInDur.toFixed(3)})+A*(t/${blurInDur.toFixed(3)})\\,A)'`

  const args = ['-i', inputName, '-filter_complex', filterComplex, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(info.hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.('Applying focus pull reveal...')
  await ffmpeg.exec(args)
}
