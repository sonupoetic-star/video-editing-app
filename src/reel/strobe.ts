import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type StrobeStyle = 'white' | 'black' | 'color'

export interface StrobeOptions {
  at?: number
  duration?: number
  hz?: number
  style?: StrobeStyle
  color?: string
}

/** Hard strobe flash at a fixed Hz within a time window. */
export async function applyStrobe(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: StrobeOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { at = 0.0, duration = 1.0, hz = 8, style = 'white', color = 'white' } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, duration: totalDur, hasAudio } = info

  const tEnd = Math.min(at + duration, totalDur)
  const period = 1.0 / hz
  const flashDur = period * 0.45

  let vf: string
  if (style === 'black') {
    // Chain of geq darken windows; ffmpeg applies each in sequence.
    const parts: string[] = []
    for (let t = at; t < tEnd; t += period) {
      const flashEnd = Math.min(t + flashDur, tEnd)
      parts.push(
        `geq=r='r(X,Y)*if(between(t\\,${t.toFixed(4)}\\,${flashEnd.toFixed(4)})\\,0\\,1)':` +
          `g='g(X,Y)*if(between(t\\,${t.toFixed(4)}\\,${flashEnd.toFixed(4)})\\,0\\,1)':` +
          `b='b(X,Y)*if(between(t\\,${t.toFixed(4)}\\,${flashEnd.toFixed(4)})\\,0\\,1)'`,
      )
    }
    vf = parts.length ? parts.join(',') : 'null'
  } else {
    const flashColor = style === 'color' ? color : 'white'
    const alpha = 0.95
    const parts: string[] = []
    for (let t = at; t < tEnd; t += period) {
      const flashEnd = Math.min(t + flashDur, tEnd)
      parts.push(
        `drawbox=x=0:y=0:w=${w}:h=${h}:color=${flashColor}@${alpha}:t=fill:` +
          `enable='between(t,${t.toFixed(4)},${flashEnd.toFixed(4)})'`,
      )
    }
    vf = parts.length ? parts.join(',') : 'null'
  }

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${hz}Hz strobe...`)
  await ffmpeg.exec(args)
}

export type FlickerSpeed = 'slow' | 'medium' | 'fast'

export interface FlickerOptions {
  intensity?: number
  speed?: FlickerSpeed
  at?: number
  duration?: number
  seed?: number
}

/** Organic film-projector-style flicker via a sum of seeded sine waves. */
export async function applyFlicker(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: FlickerOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { intensity = 0.3, speed = 'medium', at, duration, seed = 42 } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { duration: totalDur, hasAudio } = info

  const tStart = at ?? 0.0
  const tEnd = Math.min(duration ? tStart + duration : totalDur, totalDur)

  const freqMap: Record<FlickerSpeed, number> = { slow: 4.0, medium: 10.0, fast: 24.0 }
  const freq = freqMap[speed]

  // Simple deterministic PRNG (mulberry32) so results are stable across runs.
  let s = seed
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const terms: string[] = []
  for (let i = 0; i < 6; i++) {
    const phase = rand() * 6.28
    const amp = 0.3 + rand() * 0.7
    const f = freq * (0.5 + rand() * 0.5)
    terms.push(`${((amp * intensity) / 6).toFixed(4)}*sin(${f.toFixed(2)}*t+${phase.toFixed(4)})`)
  }
  const noiseExpr = terms.join(' + ')
  const enable = `between(t\\,${tStart.toFixed(4)}\\,${tEnd.toFixed(4)})`
  const flickerMult = `(1 + if(${enable}\\, ${noiseExpr}\\, 0))`

  const vf =
    `geq=r='clip(r(X,Y)*${flickerMult},0,255)':` +
    `g='clip(g(X,Y)*${flickerMult},0,255)':` +
    `b='clip(b(X,Y)*${flickerMult},0,255)'`

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${speed} flicker...`)
  await ffmpeg.exec(args)
}
