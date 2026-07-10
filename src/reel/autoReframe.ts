import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type ReframeMode = 'center' | 'follow_motion' | 'rule_of_thirds'
export type TargetAspect = '9:16' | '1:1' | '4:5' | '4:3'

const TARGET_RATIOS: Record<TargetAspect, [number, number]> = {
  '9:16': [9, 16],
  '1:1': [1, 1],
  '4:5': [4, 5],
  '4:3': [4, 3],
}

export interface AutoReframeOptions {
  mode?: ReframeMode
  targetAr?: TargetAspect
  zoom?: number
}

/**
 * Reframes horizontal video to vertical (or other aspect) for Reels.
 * `follow_motion` uses a gentle sinusoidal pan rather than real motion
 * tracking (which needs a library like OpenCV, unavailable in-browser).
 */
export async function applyAutoReframe(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: AutoReframeOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { mode = 'follow_motion', targetAr = '9:16', zoom = 1.0 } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, duration: dur, hasAudio } = info

  const [arW, arH] = TARGET_RATIOS[targetAr]
  let cropW = Math.min(Math.round((h * arW) / arH), w)
  let cropH = h
  if (zoom > 1.0) {
    cropW = Math.round(cropW / zoom)
    cropH = Math.round(cropH / zoom)
  }

  const outW = 1080
  const outH = Math.round((outW * arH) / arW)

  let vf: string
  if (mode === 'center') {
    const cx = Math.round((w - cropW) / 2)
    const cy = Math.round((h - cropH) / 2)
    vf = `crop=${cropW}:${cropH}:${cx}:${cy},scale=${outW}:${outH}:flags=lanczos`
  } else if (mode === 'rule_of_thirds') {
    const offset = Math.round(cropW / 6)
    const cx = Math.max(0, Math.min(Math.round((w - cropW) / 2) - offset, w - cropW))
    const cy = Math.round((h - cropH) / 2)
    vf = `crop=${cropW}:${cropH}:${cx}:${cy},scale=${outW}:${outH}:flags=lanczos`
  } else {
    const maxPan = Math.round((w - cropW) / 2)
    const cy = Math.round((h - cropH) / 2)
    const cxExpr = `(iw-${cropW})/2+${Math.floor(maxPan / 4)}*sin(2*PI*t/${dur.toFixed(2)})`
    vf = `crop=${cropW}:${cropH}:'${cxExpr}':${cy}:eval=frame,scale=${outW}:${outH}:flags=lanczos`
  }

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Reframing (${mode}, ${targetAr})...`)
  await ffmpeg.exec(args)
}

export interface FloatingCropOptions {
  floatAmount?: number
  speed?: number
  targetAr?: TargetAspect
}

/** Subtle continuous horizontal drift crop - makes static horizontal footage feel alive. */
export async function applyFloatingCrop(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: FloatingCropOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { floatAmount = 0.04, speed = 0.3, targetAr = '9:16' } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, hasAudio } = info

  const [arW, arH] = TARGET_RATIOS[targetAr]
  const cropW = Math.min(Math.round((h * arW) / arH), w)
  const outW = 1080
  const outH = Math.round((outW * arH) / arW)

  const floatPx = Math.round(w * floatAmount)
  const centerX = Math.round((w - cropW) / 2)
  const minX = Math.max(0, centerX - floatPx)
  const maxX = Math.min(w - cropW, centerX + floatPx)
  const rangeX = maxX - minX

  const cxExpr = `${minX}+${rangeX}*(0.5+0.5*sin(2*PI*${speed.toFixed(2)}*t))`
  const vf = `crop=${cropW}:${h}:'${cxExpr}':0:eval=frame,scale=${outW}:${outH}:flags=lanczos`

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.('Applying floating crop...')
  await ffmpeg.exec(args)
}
