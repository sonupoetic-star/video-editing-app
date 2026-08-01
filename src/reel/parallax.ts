import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type PanDirection = 'left' | 'right'

/** Layered depth pan: foreground strip moves faster than background, simulating parallax. */
export async function applyParallaxPan(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  speed = 0.03,
  direction: PanDirection = 'right',
  zoom = 1.15,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, hasAudio } = info

  const zoomW = Math.round(w * zoom)
  const zoomH = Math.round(h * zoom)
  const maxPan = zoomW - w
  const sign = direction === 'right' ? 1 : -1
  const bgSpeed = speed * 0.4
  const midSpeed = speed * 0.7
  const fgSpeed = speed * 1.0

  const filterComplex =
    `[0:v]scale=${zoomW}:${zoomH}:flags=lanczos[zoomed];` +
    `[zoomed]crop=${w}:${h}:'${Math.floor(maxPan / 2)}+${sign}*${(bgSpeed * w).toFixed(2)}*t':'${Math.floor((zoomH - h) / 2)}'[bg];` +
    `[zoomed]crop=${w}:${h}:'${Math.floor(maxPan / 2)}+${sign}*${(midSpeed * w).toFixed(2)}*t':'${Math.floor((zoomH - h) / 2)}'[mid];` +
    `[zoomed]crop=${w}:${Math.round(h * 0.35)}:'${Math.floor(maxPan / 2)}+${sign}*${(fgSpeed * w).toFixed(2)}*t':'${zoomH - Math.round(h * 0.35)}'[fg_strip];` +
    `[bg][mid]blend=all_expr='if(gt(Y\\,${Math.round(h * 0.3)})\\,B*min((Y-${Math.round(h * 0.3)})/${(h * 0.3).toFixed(1)}\\,0.6)+A*(1-min((Y-${Math.round(h * 0.3)})/${(h * 0.3).toFixed(1)}\\,0.6))\\,A)'[blended];` +
    `[blended][fg_strip]overlay=0:${Math.round(h * 0.65)}`

  const args = ['-i', inputName, '-filter_complex', filterComplex, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying parallax pan (${direction})...`)
  await ffmpeg.exec(args)
}

/** Background zooms slowly while the bottom half (foreground) zooms faster, for a depth-pull effect. */
export async function applyParallaxZoom(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  fgZoom = 1.08,
  bgZoom = 1.02,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, duration: dur, hasAudio } = info
  const halfH = Math.floor(h / 2)

  const bgZ = `1+(${bgZoom}-1)*(t/${dur.toFixed(3)})`
  const fgZ = `1+(${fgZoom}-1)*(t/${dur.toFixed(3)})`

  const filterComplex =
    `[0:v]split=2[full][bottom];` +
    `[full]zoompan=z='${bgZ}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${w}x${h}:fps=30[bg];` +
    `[bottom]crop=${w}:${halfH}:0:${halfH},zoompan=z='${fgZ}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${w}x${halfH}:fps=30[fg];` +
    `[bg][fg]overlay=0:${halfH}`

  const args = ['-i', inputName, '-filter_complex', filterComplex, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.('Applying parallax zoom...')
  await ffmpeg.exec(args)
}
