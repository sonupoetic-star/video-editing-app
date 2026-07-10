import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'
import { tmpName, concatFiles, cleanup } from './pipeline'

export interface PixelateOptions {
  blockSize?: number
  region?: { x: number; y: number; w: number; h: number }
  at?: number
  duration?: number
}

/** Pixelates the full frame or a region, optionally only within a time window. */
export async function applyPixelate(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: PixelateOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { blockSize = 20, region } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, duration: totalDur, hasAudio } = info

  const tStart = opts.at ?? 0.0
  const tEnd = opts.duration ? tStart + opts.duration : totalDur
  const enable = `between(t\\,${tStart.toFixed(4)}\\,${tEnd.toFixed(4)})`

  let filterComplex: string
  if (!region) {
    const pxW = Math.max(1, Math.floor(w / blockSize))
    const pxH = Math.max(1, Math.floor(h / blockSize))
    filterComplex =
      `split=2[orig][px];` +
      `[px]scale=${pxW}:${pxH}:flags=neighbor,scale=${w}:${h}:flags=neighbor[pixelated];` +
      `[orig][pixelated]blend=all_expr='if(${enable}\\,B\\,A)'`
  } else {
    const { x: rx, y: ry, w: rw, h: rh } = region
    const pxW = Math.max(1, Math.floor(rw / blockSize))
    const pxH = Math.max(1, Math.floor(rh / blockSize))
    filterComplex =
      `[0:v]crop=${rw}:${rh}:${rx}:${ry},scale=${pxW}:${pxH}:flags=neighbor,` +
      `scale=${rw}:${rh}:flags=neighbor[pixelated_region];` +
      `[0:v][pixelated_region]overlay=${rx}:${ry}:enable='between(t,${tStart.toFixed(4)},${tEnd.toFixed(4)})'`
  }

  const args = ['-i', inputName, '-filter_complex', filterComplex, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying pixelate (block=${blockSize})...`)
  await ffmpeg.exec(args)
}

export interface MosaicRevealOptions {
  at?: number
  duration?: number
  direction?: 'in' | 'out'
  maxBlock?: number
}

/** Animated reveal from pixelated to clear (or reverse), via stepped segments + concat. */
export async function applyMosaicReveal(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: MosaicRevealOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { at = 0.0, duration = 1.5, direction = 'in', maxBlock = 48 } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, duration: totalDur } = info

  const tEnd = Math.min(at + duration, totalDur)
  const steps = 8
  const stepDur = duration / steps

  const stepClips: string[] = []
  for (let i = 0; i < steps; i++) {
    const progress = i / (steps - 1)
    const block = direction === 'in' ? Math.max(1, Math.round(maxBlock * (1 - progress))) : Math.max(1, Math.round(maxBlock * progress))

    const tStepStart = at + i * stepDur
    const tStepEnd = Math.min(tStepStart + stepDur, tEnd)
    const segDur = tStepEnd - tStepStart
    if (segDur <= 0) break

    const stepOut = tmpName()
    if (block <= 1) {
      await ffmpeg.exec(['-ss', tStepStart.toFixed(4), '-t', segDur.toFixed(4), '-i', inputName, '-c', 'copy', stepOut])
    } else {
      const pxW = Math.max(1, Math.floor(w / block))
      const pxH = Math.max(1, Math.floor(h / block))
      onProgress?.(`Rendering reveal step ${i + 1}/${steps}...`)
      await ffmpeg.exec([
        '-ss', tStepStart.toFixed(4),
        '-t', segDur.toFixed(4),
        '-i', inputName,
        '-vf', `scale=${pxW}:${pxH}:flags=neighbor,scale=${w}:${h}:flags=neighbor`,
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-an', '-pix_fmt', 'yuv420p',
        stepOut,
      ])
    }
    stepClips.push(stepOut)
  }

  const clipsToConcat: string[] = []
  if (at > 0) {
    const pre = tmpName()
    await ffmpeg.exec(['-i', inputName, '-t', at.toFixed(4), '-c', 'copy', pre])
    clipsToConcat.push(pre)
  }
  clipsToConcat.push(...stepClips)
  if (tEnd < totalDur) {
    const post = tmpName()
    await ffmpeg.exec(['-ss', tEnd.toFixed(4), '-i', inputName, '-c', 'copy', post])
    clipsToConcat.push(post)
  }

  onProgress?.('Concatenating...')
  await concatFiles(ffmpeg, clipsToConcat, outputName)
  await cleanup(ffmpeg, clipsToConcat)
}
