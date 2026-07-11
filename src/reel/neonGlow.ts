import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type NeonColor = 'cyan' | 'magenta' | 'green' | 'yellow' | 'orange' | 'pink' | 'white' | 'blue' | 'rainbow'

const NEON_COLORS: Record<string, [number, number, number]> = {
  cyan: [0, 255, 255],
  magenta: [255, 0, 255],
  green: [0, 255, 80],
  yellow: [255, 230, 0],
  orange: [255, 120, 0],
  pink: [255, 50, 180],
  white: [255, 255, 255],
  blue: [30, 100, 255],
}

/** Edge-detects the subject and adds a glowing colored halo (darkening the rest of the frame). */
export async function applyNeonGlow(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  color: NeonColor = 'cyan',
  intensity = 0.7,
  blurSize = 12,
  darkenBg = 0.5,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)

  let glowGeq: string
  if (color === 'rainbow') {
    glowGeq =
      `geq=r='r(X,Y)*(sin(2*PI*t/3+0)*127+128)/128':` +
      `g='g(X,Y)*(sin(2*PI*t/3+2.09)*127+128)/128':` +
      `b='b(X,Y)*(sin(2*PI*t/3+4.19)*127+128)/128'`
  } else {
    const [nr, ng, nb] = NEON_COLORS[color] ?? NEON_COLORS.cyan
    glowGeq = `geq=r='r(X,Y)*${nr}/128':g='g(X,Y)*${ng}/128':b='b(X,Y)*${nb}/128'`
  }

  const filterComplex =
    `[0:v]split=2[orig][edge_src];` +
    `[edge_src]edgedetect=low=0.04:high=0.12[edges];` +
    `[edges]${glowGeq}[colored];` +
    `[colored]boxblur=${blurSize}:${Math.floor(blurSize / 2)}[glow];` +
    `[orig]geq=r='r(X,Y)*(1-${darkenBg.toFixed(2)})':g='g(X,Y)*(1-${darkenBg.toFixed(2)})':b='b(X,Y)*(1-${darkenBg.toFixed(2)})'[dark];` +
    `[dark][glow]blend=all_expr='A+B*${intensity.toFixed(2)}'`

  const args = ['-i', inputName, '-filter_complex', filterComplex, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(info.hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${color} neon glow...`)
  await ffmpeg.exec(args)
}

export type OutlineStyle = 'neon' | 'sketch' | 'emboss' | 'comic'

/** Edge-based outline effect: sketch, neon glow, emboss, or comic-book style. */
export async function applyEdgeOutline(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  style: OutlineStyle = 'neon',
  color: NeonColor = 'white',
  thickness = 2,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const [nr, ng, nb] = NEON_COLORS[color] ?? NEON_COLORS.white
  const t = thickness

  const args = ['-i', inputName]

  if (style === 'sketch') {
    args.push('-vf', 'edgedetect=low=0.03:high=0.1:mode=colormix,negate,hue=s=0,eq=contrast=1.5')
  } else if (style === 'emboss') {
    args.push(
      '-vf',
      "convolution='-2 -1 0 -1 1 1 0 1 2':'-2 -1 0 -1 1 1 0 1 2':'-2 -1 0 -1 1 1 0 1 2':'-2 -1 0 -1 1 1 0 1 2':scale=1:delta=128",
    )
  } else if (style === 'comic') {
    args.push(
      '-filter_complex',
      `[0:v]split=2[orig][edges_src];` +
        `[edges_src]edgedetect=low=0.05:high=0.18[edges];` +
        `[edges]negate[outline];` +
        `[orig]eq=saturation=0.7[desaturated];` +
        `[desaturated][outline]blend=all_expr='A*B/255'`,
    )
  } else {
    args.push(
      '-filter_complex',
      `[0:v]split=2[orig][edges_src];` +
        `[edges_src]edgedetect=low=0.04:high=0.12[edges];` +
        `[edges]geq=r='r(X,Y)*${nr}/128':g='g(X,Y)*${ng}/128':b='b(X,Y)*${nb}/128'[colored];` +
        `[colored]boxblur=${t * 3}:${t}[glow];` +
        `[orig]geq=r='r(X,Y)*0.4':g='g(X,Y)*0.4':b='b(X,Y)*0.4'[dark];` +
        `[dark][glow]blend=all_expr='A+B'`,
    )
  }

  args.push('-c:v', 'libx264', '-preset', 'fast', '-crf', '18')
  args.push(...(info.hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${style} edge outline...`)
  await ffmpeg.exec(args)
}
