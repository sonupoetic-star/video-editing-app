import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export interface TiltShiftOptions {
  focusCenter?: number
  focusBand?: number
  blurStrength?: number
  saturation?: number
  speed?: number
  vignette?: boolean
}

/** Blurs top/bottom of frame, keeps a center band sharp - makes footage look like a miniature model. */
export async function applyTiltShift(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: TiltShiftOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { focusCenter = 0.5, focusBand = 0.25, blurStrength = 20, saturation = 1.4, speed = 1.0, vignette = true } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { height: h, hasAudio } = info

  const focusY = Math.round(h * focusCenter)
  const halfBand = Math.round((h * focusBand) / 2)
  const sharpTop = Math.max(0, focusY - halfBand)
  const sharpBot = Math.min(h, focusY + halfBand)
  const halfH = Math.floor(h / 2)

  const blendExpr =
    `if(between(Y\\,${sharpTop}\\,${sharpBot})\\,A\\,` +
    `A*(1-min(1\\,max(0\\,abs(Y-${focusY})-${halfBand})/${halfH}))` +
    `+B*min(1\\,max(0\\,abs(Y-${focusY})-${halfBand})/${halfH}))`

  const preFilter = speed !== 1.0 ? `setpts=${(1 / speed).toFixed(4)}*PTS,` : ''

  const filterComplex =
    `[0:v]${preFilter}split=2[sharp][blur_in];` +
    `[blur_in]boxblur=${blurStrength}:${Math.floor(blurStrength / 2)}[blurred];` +
    `[sharp][blurred]blend=all_expr='${blendExpr}'[tilt];` +
    `[tilt]eq=saturation=${saturation.toFixed(2)}` +
    (vignette ? ',vignette=PI/4' : '') +
    '[out]'

  const args = ['-i', inputName, '-filter_complex', filterComplex, '-map', '[out]']
  if (hasAudio) {
    args.push('-map', '0:a')
    if (speed !== 1.0) {
      args.push('-af', `atempo=${Math.min(Math.max(speed, 0.5), 2.0).toFixed(3)}`, '-c:a', 'aac', '-b:a', '192k')
    } else {
      args.push('-c:a', 'aac', '-b:a', '192k')
    }
  } else {
    args.push('-an')
  }
  args.push('-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying tilt-shift (focus=${(focusCenter * 100).toFixed(0)}%)...`)
  await ffmpeg.exec(args)
}
