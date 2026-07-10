import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export interface VhsOptions {
  intensity?: number
  trackingGlitch?: boolean
  colorBleed?: boolean
}

/** Full VHS aesthetic: reduced resolution + color bleed + scanlines + grain + tracking glitch. */
export async function applyVhs(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: VhsOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { intensity = 0.8, trackingGlitch = true, colorBleed = true } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, hasAudio } = info

  const filters: string[] = []

  const vhsH = Math.max(240, Math.round(h * (1 - intensity * 0.3)))
  filters.push(`scale=${w}:${vhsH}:flags=lanczos,scale=${w}:${h}:flags=neighbor`)

  if (colorBleed) {
    const bleedPx = Math.round(intensity * 6)
    filters.push(`geq=r='r(X+${bleedPx},Y)':g='g(X,Y)':b='b(X-${bleedPx},Y)'`)
  }

  const scanlineAlpha = intensity * 0.3
  filters.push(
    `geq=r='r(X,Y)*(1-${scanlineAlpha.toFixed(2)}*mod(Y,2))':` +
      `g='g(X,Y)*(1-${scanlineAlpha.toFixed(2)}*mod(Y,2))':` +
      `b='b(X,Y)*(1-${scanlineAlpha.toFixed(2)}*mod(Y,2))'`,
  )

  const noiseStrength = Math.round(intensity * 12)
  filters.push(`noise=alls=${noiseStrength}:allf=t+u`)

  if (trackingGlitch) {
    // Deterministic "random" band, matching the Python port's seeded RNG intent.
    const glitchY = Math.round(h * 0.45)
    const glitchH = 12
    const shift = 8
    const glitchFreq = 3.0
    filters.push(
      `geq=` +
        `r='r(if(between(Y\\,${glitchY}\\,${glitchY + glitchH})*gt(sin(${glitchFreq}*PI*t)\\,0.9)\\,X+${shift}\\,X)\\,Y)':` +
        `g='g(if(between(Y\\,${glitchY}\\,${glitchY + glitchH})*gt(sin(${glitchFreq}*PI*t)\\,0.9)\\,X+${shift}\\,X)\\,Y)':` +
        `b='b(if(between(Y\\,${glitchY}\\,${glitchY + glitchH})*gt(sin(${glitchFreq}*PI*t)\\,0.9)\\,X+${shift}\\,X)\\,Y)'`,
    )
  }

  filters.push("curves=r='0/0.04 0.5/0.54 1/1':g='0/0 0.5/0.52 1/0.97':b='0/0 0.5/0.48 1/0.90'")

  const vf = filters.join(',')
  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '20']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying VHS effect (intensity=${intensity})...`)
  await ffmpeg.exec(args)
}

export interface Film8mmOptions {
  intensity?: number
  gateWeave?: boolean
}

/** Super 8mm film aesthetic: warm grade, grain, vignette, flicker, gate weave. */
export async function apply8mmFilm(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: Film8mmOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { intensity = 0.7, gateWeave = true } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { hasAudio } = info

  const filters: string[] = []
  filters.push("curves=r='0/0.04 0.5/0.58 1/0.98':g='0/0.02 0.5/0.50 1/0.93':b='0/0 0.5/0.42 1/0.80'")

  const grain = Math.round(intensity * 20)
  filters.push(`noise=alls=${grain}:allf=t`)

  filters.push(`vignette=PI/${Math.max(2, 4 - Math.round(intensity * 2))}:eval=frame`)

  const flickerAmt = intensity * 0.08
  filters.push(
    `geq=r='r(X,Y)*(1+${flickerAmt.toFixed(3)}*sin(73.1*t))':` +
      `g='g(X,Y)*(1+${flickerAmt.toFixed(3)}*sin(73.1*t))':` +
      `b='b(X,Y)*(1+${flickerAmt.toFixed(3)}*sin(73.1*t))'`,
  )

  if (gateWeave) {
    const weavePx = Math.max(1, Math.round(intensity * 3))
    const halfWeave = Math.floor(weavePx / 2)
    filters.push(
      `geq=r='r(X+${weavePx}*sin(7.3*t),Y+${halfWeave}*sin(11.1*t))':` +
        `g='g(X+${weavePx}*sin(7.3*t),Y+${halfWeave}*sin(11.1*t))':` +
        `b='b(X+${weavePx}*sin(7.3*t),Y+${halfWeave}*sin(11.1*t))'`,
    )
  }

  filters.push(`hue=s=${(1 - intensity * 0.3).toFixed(2)}`)

  const vf = filters.join(',')
  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '20']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.('Applying 8mm film effect...')
  await ffmpeg.exec(args)
}

export interface CrtOptions {
  scanlines?: boolean
  phosphorGlow?: boolean
}

/** CRT monitor look: scanlines + soft phosphor glow bleed. */
export async function applyCrtMonitor(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: CrtOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { scanlines = true, phosphorGlow = true } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { hasAudio } = info

  const scanlineFilter = "geq=r='r(X,Y)*(1-0.25*mod(Y,2))':g='g(X,Y)*(1-0.25*mod(Y,2))':b='b(X,Y)*(1-0.25*mod(Y,2))'"

  let filterComplex: string
  let useComplex = false
  if (phosphorGlow) {
    useComplex = true
    filterComplex =
      (scanlines ? scanlineFilter + ',' : '') +
      `split=2[sharp][glow];` +
      `[glow]boxblur=4:2,curves=all='0/0 0.5/0.7 1/1'[glowed];` +
      `[sharp][glowed]blend=all_expr='A+B*0.25'`
  } else {
    filterComplex = scanlines ? scanlineFilter : 'null'
  }

  const args = ['-i', inputName, useComplex ? '-filter_complex' : '-vf', filterComplex, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', outputName)

  onProgress?.('Applying CRT monitor effect...')
  await ffmpeg.exec(args)
}
