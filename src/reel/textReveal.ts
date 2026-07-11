import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'
import { ensureFont } from './font'

export type TextStyle = 'slide_up' | 'fade_up' | 'typewriter' | 'word_pop' | 'cinematic' | 'drop_in'
export type TextPosition = 'top' | 'center' | 'bottom'

const Y_POSITIONS: Record<TextPosition, number> = { top: 0.12, center: 0.5, bottom: 0.82 }

export function escapeDrawtext(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/:/g, '\\:').replace(/,/g, '\\,')
}

export interface TextOverlayOptions {
  style?: TextStyle
  at?: number
  duration?: number
  position?: TextPosition
  fontSize?: number
  color?: string
  stroke?: boolean
}

/** Animated text overlay: slide up, fade up, typewriter, word-pop, cinematic, or drop-in. */
export async function applyTextOverlay(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  text: string,
  opts: TextOverlayOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { style = 'slide_up', at = 0.5, duration = 3.0, position = 'bottom', fontSize = 72, color = 'white', stroke = true } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { height: h, duration: totalDur, hasAudio } = info
  const fontFile = await ensureFont(ffmpeg)

  const safeText = escapeDrawtext(text)
  const tEnd = Math.min(at + duration, totalDur)
  const yBase = Math.round(h * (Y_POSITIONS[position] ?? 0.82))
  const strokeStr = (stroke ? ':borderw=4:bordercolor=black@0.9' : '') + `:fontfile=${fontFile}`

  let vf: string
  if (style === 'slide_up') {
    const slideDist = 60
    const yExpr =
      `if(lt(t\\,${at.toFixed(3)})\\,${h}\\,` +
      `if(lt(t\\,${(at + 0.3).toFixed(3)})\\,${yBase}+${slideDist}*(1-(t-${at.toFixed(3)})/0.3)\\,` +
      `if(lt(t\\,${(tEnd - 0.2).toFixed(3)})\\,${yBase}\\,${yBase}+(t-${(tEnd - 0.2).toFixed(3)})*${slideDist}/0.2)))`
    const alphaExpr =
      `if(lt(t\\,${at.toFixed(3)})\\,0\\,` +
      `if(lt(t\\,${(at + 0.25).toFixed(3)})\\,(t-${at.toFixed(3)})/0.25\\,` +
      `if(lt(t\\,${(tEnd - 0.2).toFixed(3)})\\,1\\,(1-(t-${(tEnd - 0.2).toFixed(3)})/0.2))))`
    vf = `drawtext=text='${safeText}':fontsize=${fontSize}:fontcolor=${color}@1:x=(w-text_w)/2:y='${yExpr}':alpha='${alphaExpr}'${strokeStr}`
  } else if (style === 'fade_up') {
    const yDrift = 20
    const yExpr = `${yBase}+${yDrift}*(1-min((t-${at.toFixed(3)})/0.5,1))`
    const alphaExpr =
      `if(lt(t\\,${at.toFixed(3)})\\,0\\,` +
      `if(lt(t\\,${(at + 0.5).toFixed(3)})\\,(t-${at.toFixed(3)})/0.5\\,` +
      `if(lt(t\\,${(tEnd - 0.4).toFixed(3)})\\,1\\,(1-(t-${(tEnd - 0.4).toFixed(3)})/0.4))))`
    vf = `drawtext=text='${safeText}':fontsize=${fontSize}:fontcolor=${color}@1:x=(w-text_w)/2:y='${yExpr}':alpha='${alphaExpr}'${strokeStr}`
  } else if (style === 'drop_in') {
    vf =
      `drawtext=text='${safeText}':fontsize=${fontSize}:fontcolor=${color}@1:x=(w-text_w)/2:` +
      `y='if(lt(t\\,${at.toFixed(3)})\\,${-fontSize}\\,` +
      `if(lt(t\\,${(at + 0.25).toFixed(3)})\\,${yBase}-(${yBase}+${fontSize})*(1-(t-${at.toFixed(3)})/0.25)\\,${yBase}))':` +
      `alpha='if(lt(t\\,${at.toFixed(3)})\\,0\\,if(lt(t\\,${tEnd.toFixed(3)})\\,1\\,0))'${strokeStr}`
  } else if (style === 'typewriter') {
    const charDur = Math.min(0.08, duration / Math.max(text.length, 1))
    const parts: string[] = []
    const cap = Math.min(text.length, 40)
    for (let i = 0; i < cap; i++) {
      const tChar = at + i * charDur
      const tNext = at + (i + 1) * charDur
      const partial = escapeDrawtext(text.slice(0, i + 1))
      parts.push(
        `drawtext=text='${partial}':fontsize=${fontSize}:fontcolor=${color}@1:x=(w-text_w)/2:y=${yBase}:` +
          `enable='between(t,${tChar.toFixed(4)},${Math.min(tNext, tEnd).toFixed(4)})'${strokeStr}`,
      )
    }
    parts.push(
      `drawtext=text='${safeText}':fontsize=${fontSize}:fontcolor=${color}@1:x=(w-text_w)/2:y=${yBase}:` +
        `enable='between(t,${(at + text.length * charDur).toFixed(4)},${tEnd.toFixed(4)})'${strokeStr}`,
    )
    vf = parts.join(',')
  } else if (style === 'cinematic') {
    const smallSize = Math.round(fontSize * 0.85)
    vf =
      `drawtext=text='${escapeDrawtext(text.toUpperCase())}':fontsize=${smallSize}:fontcolor=${color}@1:x=(w-text_w)/2:y=${yBase}:` +
      `alpha='if(lt(t\\,${at.toFixed(3)})\\,0\\,if(lt(t\\,${(at + 0.8).toFixed(3)})\\,(t-${at.toFixed(3)})/0.8\\,` +
      `if(lt(t\\,${(tEnd - 0.6).toFixed(3)})\\,1\\,(1-(t-${(tEnd - 0.6).toFixed(3)})/0.6))))'${strokeStr}`
  } else {
    // word_pop
    const words = text.split(' ')
    const wordDur = duration / Math.max(words.length, 1)
    const parts: string[] = []
    for (let i = 0; i < words.length; i++) {
      const cumulative = escapeDrawtext(words.slice(0, i + 1).join(' '))
      const tWord = at + i * wordDur
      const tNext = at + (i + 1) * wordDur
      parts.push(
        `drawtext=text='${cumulative}':fontsize=${fontSize}:fontcolor=${color}@1:x=(w-text_w)/2:y=${yBase}:` +
          `enable='between(t,${tWord.toFixed(4)},${Math.min(tNext, tEnd).toFixed(4)})'${strokeStr}`,
      )
    }
    vf = parts.join(',')
  }

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${style} text overlay...`)
  await ffmpeg.exec(args)
}

export interface TitleCardOptions {
  duration?: number
  bgColor?: string
  textColor?: string
  width?: number
  height?: number
  fps?: number
}

/** Standalone title card clip (no input video needed) - text lines fading in on a solid background. */
export async function applyTitleCard(
  ffmpeg: FFmpeg,
  outputName: string,
  lines: string[],
  opts: TitleCardOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { duration = 3.0, bgColor = 'black', textColor = 'white', width = 1080, height = 1920, fps = 30 } = opts
  const fontFile = await ensureFont(ffmpeg)

  const sizes = [96, 56, 44]
  const n = lines.length
  const lineFilters = lines.map((line, i) => {
    const size = sizes[Math.min(i, sizes.length - 1)]
    const y = Math.round(height / 2 - (n * size) / 2 + i * (size + 20))
    const fadeAt = 0.3 + i * 0.2
    const safeLine = escapeDrawtext(line)
    return (
      `drawtext=text='${safeLine}':fontsize=${size}:fontcolor=${textColor}@1:x=(w-text_w)/2:y=${y}:` +
      `alpha='if(lt(t\\,${fadeAt})\\,0\\,if(lt(t\\,${(fadeAt + 0.5).toFixed(3)})\\,(t-${fadeAt})/0.5\\,` +
      `if(lt(t\\,${(duration - 0.5).toFixed(3)})\\,1\\,(1-(t-${(duration - 0.5).toFixed(3)})/0.5))))'` +
      `:borderw=3:bordercolor=black@0.5:fontfile=${fontFile}`
    )
  })
  const vf = lineFilters.join(',')

  onProgress?.(`Rendering title card (${lines.length} lines)...`)
  await ffmpeg.exec([
    '-f', 'lavfi',
    '-i', `color=c=${bgColor}:size=${width}x${height}:rate=${fps}`,
    '-t', duration.toString(),
    '-vf', vf,
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-an', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    outputName,
  ])
}
