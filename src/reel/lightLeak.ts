import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type LightLeakStyle = 'warm_left' | 'warm_right' | 'golden' | 'cool' | 'rose' | 'multi'

const LEAK_STYLES: Record<LightLeakStyle, [number | null, number | null, number | null, string]> = {
  warm_left: [255, 160, 50, 'left'],
  warm_right: [255, 140, 40, 'right'],
  golden: [255, 200, 30, 'center'],
  cool: [100, 160, 255, 'right'],
  rose: [255, 100, 140, 'left'],
  multi: [null, null, null, 'sweep'],
}

function leakFilter(
  w: number,
  h: number,
  r: number | null,
  g: number | null,
  b: number | null,
  direction: string,
  intensity: number,
  tStart: number,
  tEnd: number,
): string {
  // Commas in nested if()/between() calls are backslash-escaped - see probe.ts note.
  const enable = `between(t\\,${tStart.toFixed(4)}\\,${tEnd.toFixed(4)})`
  const alpha = intensity * 0.65
  const dur = tEnd - tStart
  const envelope = `if(${enable}\\,${alpha.toFixed(4)}*sin(PI*(t-${tStart.toFixed(4)})/${dur.toFixed(4)})\\,0)`

  let xFalloff: string
  let yFalloff: string
  if (direction === 'left') {
    xFalloff = `(1 - X/${w})`
    yFalloff = '1'
  } else if (direction === 'right') {
    xFalloff = `(X/${w})`
    yFalloff = '1'
  } else if (direction === 'center') {
    xFalloff = `(1 - 2*abs(X/${w} - 0.5))`
    yFalloff = `(1 - 2*abs(Y/${h} - 0.5))`
  } else {
    xFalloff = `sin(PI*X/${w})`
    yFalloff = '1'
  }

  let leakR: string
  let leakG: string
  let leakB: string
  if (r === null) {
    const s = `sin(PI*(t-${tStart.toFixed(4)})/${dur.toFixed(4)})`
    leakR = `r(X,Y) + ${(intensity * 0.65).toFixed(4)}*255*${xFalloff}*${s}`
    leakG = `g(X,Y) + ${(intensity * 0.65).toFixed(4)}*200*${xFalloff}*${s}`
    leakB = `b(X,Y) + ${(intensity * 0.65).toFixed(4)}*100*${xFalloff}*${s}`
  } else {
    leakR = `r(X,Y) + (${envelope})*${r}*${xFalloff}*${yFalloff}`
    leakG = `g(X,Y) + (${envelope})*${g}*${xFalloff}*${yFalloff}`
    leakB = `b(X,Y) + (${envelope})*${b}*${xFalloff}*${yFalloff}`
  }

  return `geq=r='clip(${leakR},0,255)':g='clip(${leakG},0,255)':b='clip(${leakB},0,255)'`
}

export interface LightLeakOptions {
  style?: LightLeakStyle
  intensity?: number
  at?: number
  duration?: number
}

/** Warm/organic light-wash overlay generated entirely via ffmpeg (no overlay files). */
export async function applyLightLeak(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: LightLeakOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { style = 'warm_left', intensity = 0.6, at, duration } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, duration: totalDur, hasAudio } = info

  const tStart = at ?? 0.0
  let tEnd = duration ? tStart + duration : totalDur
  tEnd = Math.min(tEnd, totalDur)

  const [r, g, b, direction] = LEAK_STYLES[style] ?? LEAK_STYLES.warm_left
  const vf = leakFilter(w, h, r, g, b, direction, intensity, tStart, tEnd)

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${style} light leak...`)
  await ffmpeg.exec(args)
}
