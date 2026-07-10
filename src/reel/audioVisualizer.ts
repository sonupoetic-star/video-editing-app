import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type WaveStyle = 'line' | 'mirror' | 'filled'
export type VisPosition = 'top' | 'center' | 'bottom'

export interface WaveformOptions {
  style?: WaveStyle
  position?: VisPosition
  color?: string
  size?: number
  opacity?: number
}

/** Overlays an animated audio waveform using ffmpeg's showwaves filter. */
export async function applyWaveform(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: WaveformOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { style = 'mirror', position = 'bottom', color = 'white', size = 0.15, opacity = 0.85 } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, fps } = info

  const waveH = Math.round(h * size)
  const yPositions: Record<VisPosition, number> = { top: 0, center: Math.round((h - waveH) / 2), bottom: h - waveH }
  const yPos = yPositions[position]
  const waveMode = { line: 'line', mirror: 'cline', filled: 'p2p' }[style]

  const filterComplex =
    `[0:a]showwaves=s=${w}x${waveH}:mode=${waveMode}:rate=${Math.round(fps)}:colors=${color}:scale=sqrt[wave];` +
    `[wave]format=rgba,colorchannelmixer=aa=${opacity.toFixed(2)}[wave_a];` +
    `[0:v][wave_a]overlay=0:${yPos}:format=auto[out]`

  onProgress?.(`Rendering ${style} waveform...`)
  await ffmpeg.exec([
    '-i', inputName,
    '-filter_complex', filterComplex,
    '-map', '[out]', '-map', '0:a',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
    '-c:a', 'aac', '-b:a', '192k',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    outputName,
  ])
}

export type SpectrumColorMode = 'solid' | 'gradient' | 'rainbow'

export interface SpectrumBarsOptions {
  position?: VisPosition
  colorMode?: SpectrumColorMode
  size?: number
  opacity?: number
}

/** Overlays an animated frequency spectrum (equalizer bars) via showspectrum. */
export async function applySpectrumBars(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: SpectrumBarsOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { position = 'bottom', colorMode = 'gradient', size = 0.2, opacity = 0.8 } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, fps } = info

  const barH = Math.round(h * size)
  const yPositions: Record<VisPosition, number> = { top: 0, center: Math.round((h - barH) / 2), bottom: h - barH }
  const yPos = yPositions[position]
  const colorMap: Record<SpectrumColorMode, string> = { solid: 'channel', gradient: 'intensity', rainbow: 'rainbow' }
  const color = colorMap[colorMode]

  const filterComplex =
    `[0:a]showspectrum=s=${w}x${barH}:mode=bar:color=${color}:scale=sqrt:fscale=log:win_size=2048:fps=${Math.round(fps)}[spec];` +
    `[spec]format=rgba,colorchannelmixer=aa=${opacity.toFixed(2)}[spec_a];` +
    `[0:v][spec_a]overlay=0:${yPos}:format=auto[out]`

  onProgress?.(`Rendering ${colorMode} spectrum bars...`)
  await ffmpeg.exec([
    '-i', inputName,
    '-filter_complex', filterComplex,
    '-map', '[out]', '-map', '0:a',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
    '-c:a', 'aac', '-b:a', '192k',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    outputName,
  ])
}

export interface CircularVisualizerOptions {
  radius?: number
  opacity?: number
}

/** Circular audio visualizer ring (avectorscope) centered in the frame. */
export async function applyCircularVisualizer(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: CircularVisualizerOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { radius = 200, opacity = 0.75 } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h } = info

  const size = radius * 2
  const px = Math.round(w / 2 - radius)
  const py = Math.round(h / 2 - radius)

  const filterComplex =
    `[0:a]avectorscope=s=${size}x${size}:zoom=1.3:rc=200:gc=200:bc=200:rf=50:gf=50:bf=50:draw=line[scope];` +
    `[scope]format=rgba,colorchannelmixer=aa=${opacity.toFixed(2)}[scope_a];` +
    `[0:v][scope_a]overlay=${px}:${py}:format=auto[out]`

  onProgress?.(`Rendering circular visualizer (r=${radius})...`)
  await ffmpeg.exec([
    '-i', inputName,
    '-filter_complex', filterComplex,
    '-map', '[out]', '-map', '0:a',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
    '-c:a', 'aac', '-b:a', '192k',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    outputName,
  ])
}

export interface BassPulseOptions {
  pulseScale?: number
}

/** Whole-frame subtle zoom pulse approximating a bass "breathing" effect (fixed 2Hz/120BPM). */
export async function applyBassPulse(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: BassPulseOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { pulseScale = 0.05 } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, hasAudio } = info

  const scaleExpr = `1+${pulseScale.toFixed(4)}*abs(sin(2*PI*2*t))`
  const vf =
    `crop='iw/(${scaleExpr})':'ih/(${scaleExpr})':` +
    `'(iw-iw/(${scaleExpr}))/2':'(ih-ih/(${scaleExpr}))/2':eval=frame,` +
    `scale=${w}:${h}:flags=lanczos`

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.('Applying bass pulse...')
  await ffmpeg.exec(args)
}
