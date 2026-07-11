import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type MirrorMode = 'horizontal' | 'vertical' | 'quad' | 'diagonal_lr' | 'diagonal_rl'

/** Mirrors the frame on itself for a symmetric aesthetic. */
export async function applyMirror(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  mode: MirrorMode = 'horizontal',
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, hasAudio } = info
  const hw = Math.floor(w / 2)
  const hh = Math.floor(h / 2)

  let filterComplex: string
  if (mode === 'horizontal') {
    filterComplex = `[0:v]crop=${hw}:${h}:0:0[left_half];[left_half]hflip[right_half];[left_half][right_half]hstack=inputs=2`
  } else if (mode === 'vertical') {
    filterComplex = `[0:v]crop=${w}:${hh}:0:0[top_half];[top_half]vflip[bot_half];[top_half][bot_half]vstack=inputs=2`
  } else if (mode === 'quad') {
    // A labeled pad can only feed one filter, so split into 4 copies before
    // deriving tl/tr/bl/br (each pad may only have a single consumer).
    filterComplex =
      `[0:v]crop=${hw}:${hh}:0:0,split=4[tl0][tl1][tl2][tl3];` +
      `[tl1]hflip[tr];[tl2]vflip[bl];[tl3]hflip,vflip[br];` +
      `[tl0][tr]hstack=inputs=2[top];[bl][br]hstack=inputs=2[bot];[top][bot]vstack=inputs=2`
  } else if (mode === 'diagonal_lr') {
    filterComplex = `[0:v]split=2[orig][flipped];[flipped]hflip[hf];[orig][hf]blend=all_expr='if(gt(Y*${w}\\,X*${h})\\,A\\,B)'`
  } else {
    filterComplex = `[0:v]split=2[orig][flipped];[flipped]hflip[hf];[orig][hf]blend=all_expr='if(gt(Y*${w}\\,${w}*${h}-X*${h})\\,A\\,B)'`
  }

  const args = ['-i', inputName, '-filter_complex', filterComplex, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${mode} mirror...`)
  await ffmpeg.exec(args)
}

/** Kaleidoscope pattern via quad-mirroring a center crop, optionally rotating over time. */
export async function applyKaleidoscope(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  rotate = true,
  rotationSpeed = 0.2,
  centerCrop = 0.5,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, hasAudio } = info
  const qs = Math.round((w * centerCrop) / 2)

  let filterComplex =
    `[0:v]crop=${qs * 2}:${qs * 2}:(iw-${qs * 2})/2:(ih-${qs * 2})/2[src];` +
    `[src]crop=${qs}:${qs}:0:0,split=4[tl0][tl1][tl2][tl3];` +
    `[tl1]hflip[tr];[tl2]vflip[bl];[tl3]hflip,vflip[br];` +
    `[tl0][tr]hstack=inputs=2[top];[bl][br]hstack=inputs=2[bot];[top][bot]vstack=inputs=2[quad];` +
    `[quad]scale=${w}:${h}:flags=lanczos`

  if (rotate) {
    filterComplex += `,rotate='${rotationSpeed.toFixed(4)}*2*PI*t':c=black:ow=${w}:oh=${h},crop=${w}:${h}:(iw-${w})/2:(ih-${h})/2`
  }

  const args = ['-i', inputName, '-filter_complex', filterComplex, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.('Applying kaleidoscope...')
  await ffmpeg.exec(args)
}
