import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type DuotonePreset =
  | 'spotify_green' | 'spotify_pink' | 'cyberpunk' | 'fire' | 'royal'
  | 'golden' | 'ice' | 'rose_gold' | 'matrix' | 'vintage_red'

const PRESETS: Record<DuotonePreset, [[number, number, number], [number, number, number]]> = {
  spotify_green: [[25, 20, 20], [30, 215, 96]],
  spotify_pink: [[25, 20, 20], [255, 100, 130]],
  cyberpunk: [[10, 0, 40], [0, 240, 255]],
  fire: [[10, 5, 0], [255, 80, 0]],
  royal: [[10, 5, 50], [180, 140, 255]],
  golden: [[30, 15, 0], [255, 200, 50]],
  ice: [[0, 10, 40], [180, 230, 255]],
  rose_gold: [[40, 10, 20], [255, 180, 150]],
  matrix: [[0, 10, 0], [0, 255, 70]],
  vintage_red: [[20, 5, 5], [220, 80, 50]],
}

export function listDuotonePresets(): DuotonePreset[] {
  return Object.keys(PRESETS) as DuotonePreset[]
}

/** Maps shadows to a dark color and highlights to a light color, based on luma. */
export async function applyDuotone(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  preset: DuotonePreset,
  intensity = 1.0,
  onProgress?: (message: string) => void,
): Promise<void> {
  const [[dr, dg, db], [lr, lg, lb]] = PRESETS[preset]
  const info = await probeVideo(ffmpeg, inputName)

  const chan = (dark: number, light: number, orig: string) => {
    const duo = `${dark}+(lum(X,Y)/255)*(${light}-${dark})`
    if (intensity < 1.0) {
      return `${orig}(X,Y)*(1-${intensity.toFixed(3)})+(${duo})*${intensity.toFixed(3)}`
    }
    return duo
  }

  const vf = `geq=r='clip(${chan(dr, lr, 'r')},0,255)':g='clip(${chan(dg, lg, 'g')},0,255)':b='clip(${chan(db, lb, 'b')},0,255)'`

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(info.hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${preset} duotone...`)
  await ffmpeg.exec(args)
}

export type BlendMode = 'multiply' | 'screen' | 'overlay' | 'add'

/** Washes a solid color over the frame using a blend mode. */
export async function applyColorWash(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  color: [number, number, number],
  opacity = 0.35,
  blendMode: BlendMode = 'overlay',
  onProgress?: (message: string) => void,
): Promise<void> {
  const [r, g, b] = color
  const info = await probeVideo(ffmpeg, inputName)

  let exprR: string, exprG: string, exprB: string
  if (blendMode === 'multiply') {
    exprR = `r(X,Y)*${r}/255`
    exprG = `g(X,Y)*${g}/255`
    exprB = `b(X,Y)*${b}/255`
  } else if (blendMode === 'screen') {
    exprR = `255-(255-r(X,Y))*(255-${r})/255`
    exprG = `255-(255-g(X,Y))*(255-${g})/255`
    exprB = `255-(255-b(X,Y))*(255-${b})/255`
  } else if (blendMode === 'add') {
    exprR = `r(X,Y)+${r}`
    exprG = `g(X,Y)+${g}`
    exprB = `b(X,Y)+${b}`
  } else {
    exprR = `if(lt(r(X,Y)\\,128)\\,2*r(X,Y)*${r}/255\\,255-2*(255-r(X,Y))*(255-${r})/255)`
    exprG = `if(lt(g(X,Y)\\,128)\\,2*g(X,Y)*${g}/255\\,255-2*(255-g(X,Y))*(255-${g})/255)`
    exprB = `if(lt(b(X,Y)\\,128)\\,2*b(X,Y)*${b}/255\\,255-2*(255-b(X,Y))*(255-${b})/255)`
  }

  const vf =
    `geq=r='clip(r(X,Y)*(1-${opacity.toFixed(3)})+(${exprR})*${opacity.toFixed(3)},0,255)':` +
    `g='clip(g(X,Y)*(1-${opacity.toFixed(3)})+(${exprG})*${opacity.toFixed(3)},0,255)':` +
    `b='clip(b(X,Y)*(1-${opacity.toFixed(3)})+(${exprB})*${opacity.toFixed(3)},0,255)'`

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(info.hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${blendMode} color wash...`)
  await ffmpeg.exec(args)
}

/** Comic-book halftone dot pattern based on per-cell brightness. */
export async function applyHalftone(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  dotSize = 6,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const d = dotSize
  const half = Math.floor(d / 2)

  const chan = (ch: 'r' | 'g' | 'b') =>
    `${ch}='${ch}(X-mod(X\\,${d})+${half}\\,Y-mod(Y\\,${d})+${half})*` +
    `if(lt(sqrt((mod(X\\,${d})-${half})^2+(mod(Y\\,${d})-${half})^2)\\,` +
    `(lum(X-mod(X\\,${d})+${half}\\,Y-mod(Y\\,${d})+${half})/255)*${half})\\,1\\,0)'`

  const vf = `geq=${chan('r')}:${chan('g')}:${chan('b')}`

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(info.hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.('Applying halftone...')
  await ffmpeg.exec(args)
}
