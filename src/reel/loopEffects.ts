import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'
import { tmpName, concatFiles, cleanup } from './pipeline'

/** Reverses the clip (video + audio) entirely. */
export async function applyReverse(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const args = ['-i', inputName, '-vf', 'reverse']
  if (info.hasAudio) {
    args.push('-af', 'areverse', '-c:a', 'aac', '-b:a', '192k')
  } else {
    args.push('-an')
  }
  args.push('-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.('Reversing clip...')
  await ffmpeg.exec(args)
}

export interface BoomerangOptions {
  loops?: number
  speed?: number
  trimTo?: number
}

/** Boomerang loop: [forward + reverse] x loops. */
export async function applyBoomerang(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: BoomerangOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { loops = 2, speed = 1.5, trimTo } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const dur = trimTo ?? Math.min(info.duration, 3.0)

  const forward = tmpName()
  onProgress?.('Rendering forward segment...')
  await ffmpeg.exec([
    '-i', inputName, '-t', dur.toString(),
    '-vf', `setpts=${(1 / speed).toFixed(4)}*PTS`,
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-an', '-pix_fmt', 'yuv420p',
    forward,
  ])

  const backward = tmpName()
  onProgress?.('Rendering reversed segment...')
  await ffmpeg.exec([
    '-i', forward, '-vf', 'reverse',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-an', '-pix_fmt', 'yuv420p',
    backward,
  ])

  const clips: string[] = []
  for (let i = 0; i < loops; i++) {
    clips.push(forward, backward)
  }
  // concatFiles needs unique filenames per segment reference, but ffmpeg's
  // concat demuxer can reference the same file multiple times safely.
  onProgress?.('Concatenating loops...')
  await concatFiles(ffmpeg, clips, outputName)
  await cleanup(ffmpeg, [forward, backward])
}

export interface EchoTrailOptions {
  nEchoes?: number
  fade?: boolean
}

/** Motion-ghost trail: current frame blended with N previous frames via tmix. */
export async function applyEchoTrail(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: EchoTrailOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { nEchoes = 4, fade = true } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const frames = nEchoes + 1
  const weights = fade
    ? Array.from({ length: frames }, (_, i) => (1.0 - i / frames).toFixed(2)).join(' ')
    : Array.from({ length: frames }, () => '1').join(' ')

  const vf = `tmix=frames=${frames}:weights='${weights}':scale=1`

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(info.hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying echo trail (${nEchoes} echoes)...`)
  await ffmpeg.exec(args)
}

export interface SeamlessLoopOptions {
  crossfadeDur?: number
  loops?: number
}

/** Crossfades the clip's end back into its start, then repeats N times. */
export async function applySeamlessLoop(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: SeamlessLoopOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { crossfadeDur = 0.5, loops = 3 } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const loopOffset = Math.max(0.01, info.duration - crossfadeDur)

  const loopedOnce = tmpName()
  onProgress?.('Rendering crossfaded loop...')
  await ffmpeg.exec([
    '-i', inputName, '-i', inputName,
    '-filter_complex', `xfade=transition=fade:duration=${crossfadeDur.toFixed(3)}:offset=${loopOffset.toFixed(3)}`,
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-an', '-pix_fmt', 'yuv420p',
    loopedOnce,
  ])

  const clips = Array.from({ length: loops }, () => loopedOnce)
  onProgress?.('Concatenating repeats...')
  await concatFiles(ffmpeg, clips, outputName)
  await cleanup(ffmpeg, [loopedOnce])
}
