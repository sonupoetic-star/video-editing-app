import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type AspectRatioPreset = '2.39:1' | '2.35:1' | '2.00:1' | '1.85:1' | '16:9' | '4:3' | '1:1' | '4:5' | '9:16'

const ASPECT_RATIOS: Record<AspectRatioPreset, number> = {
  '2.39:1': 2.39,
  '2.35:1': 2.35,
  '2.00:1': 2.0,
  '1.85:1': 1.85,
  '16:9': 16 / 9,
  '4:3': 4 / 3,
  '1:1': 1.0,
  '4:5': 4 / 5,
  '9:16': 9 / 16,
}

/** Adds cinematic letterbox/pillarbox bars to reach a target aspect ratio. */
export async function applyLetterbox(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  ratio: AspectRatioPreset = '2.35:1',
  color = 'black',
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, hasAudio } = info
  const targetRatio = ASPECT_RATIOS[ratio] ?? 2.35
  const currentRatio = w / h

  let vf: string
  if (currentRatio > targetRatio) {
    const newW = Math.round(h * targetRatio)
    const padX = Math.floor((w - newW) / 2)
    vf = `crop=${newW}:${h}:${padX}:0`
  } else {
    const newH = Math.round(w / targetRatio)
    const padY = Math.floor((h - newH) / 2)
    vf = `crop=${w}:${newH}:0:${padY},pad=${w}:${h}:0:${padY}:${color}`
  }

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${ratio} letterbox...`)
  await ffmpeg.exec(args)
}

export type FillMode = 'crop' | 'pad' | 'blur_pad'

/** Converts to a target aspect ratio via crop, black padding, or blurred-background padding. */
export async function applyAspectRatioConvert(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  target: '9:16' | '1:1' | '4:5' | '16:9' | '4:3' = '9:16',
  fillMode: FillMode = 'blur_pad',
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const ratios: Record<string, [number, number]> = {
    '9:16': [1080, 1920],
    '1:1': [1080, 1080],
    '4:5': [1080, 1350],
    '16:9': [1920, 1080],
    '4:3': [1440, 1080],
  }
  const [outW, outH] = ratios[target] ?? [1080, 1920]

  const args = ['-i', inputName]

  if (fillMode === 'blur_pad') {
    const filterComplex =
      `[0:v]scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},boxblur=30:10[bg];` +
      `[0:v]scale=${outW}:${outH}:force_original_aspect_ratio=decrease[fg];` +
      `[bg][fg]overlay=(W-w)/2:(H-h)/2`
    args.push('-filter_complex', filterComplex)
  } else if (fillMode === 'crop') {
    args.push('-vf', `scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH}`)
  } else {
    args.push('-vf', `scale=${outW}:${outH}:force_original_aspect_ratio=decrease,pad=${outW}:${outH}:(ow-iw)/2:(oh-ih)/2:black`)
  }

  args.push('-c:v', 'libx264', '-preset', 'fast', '-crf', '18')
  args.push(...(info.hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Converting to ${target} (${fillMode})...`)
  await ffmpeg.exec(args)
}
