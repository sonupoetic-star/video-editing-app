import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'
import { ensureFont } from './font'
import { escapeDrawtext } from './textReveal'

/** Name/title banner that slides in from the left, holds, then slides out. */
export async function applyLowerThird(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  name: string,
  title = '',
  at = 0.5,
  duration = 4.0,
  accentColor = 'FF4444',
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const { width: w, height: h, hasAudio } = info
  const fontFile = await ensureFont(ffmpeg)

  const tEnd = at + duration
  const slideDur = 0.35
  const targetX = Math.round(w * 0.05)
  const yName = Math.round(h * 0.78)
  const yTitle = Math.round(h * 0.84)

  const xExpr =
    `if(lt(t\\,${at.toFixed(3)})\\,-text_w\\,` +
    `if(lt(t\\,${(at + slideDur).toFixed(3)})\\,${targetX}+((-text_w-${targetX})*(1-(t-${at.toFixed(3)})/${slideDur}))\\,` +
    `if(lt(t\\,${(tEnd - slideDur).toFixed(3)})\\,${targetX}\\,` +
    `if(lt(t\\,${tEnd.toFixed(3)})\\,${targetX}+(-text_w-${targetX})*((t-${(tEnd - slideDur).toFixed(3)})/${slideDur})\\,` +
    `-text_w))))`

  const alphaExpr =
    `if(lt(t\\,${at.toFixed(3)})\\,0\\,` +
    `if(lt(t\\,${(at + 0.2).toFixed(3)})\\,(t-${at.toFixed(3)})/0.2\\,` +
    `if(lt(t\\,${(tEnd - 0.2).toFixed(3)})\\,1\\,` +
    `if(lt(t\\,${tEnd.toFixed(3)})\\,(1-(t-${(tEnd - 0.2).toFixed(3)})/0.2)\\,0))))`

  const filters = [
    `drawbox=x=${targetX - 6}:y=${yName - 8}:w=6:h=60:color=0x${accentColor}@1.0:t=fill:enable='between(t,${at.toFixed(3)},${tEnd.toFixed(3)})'`,
    `drawtext=text='${escapeDrawtext(name)}':fontfile=${fontFile}:fontsize=44:fontcolor=white@1:x='${xExpr}':y=${yName}:borderw=2:bordercolor=black@0.7:alpha='${alphaExpr}'`,
  ]
  if (title) {
    filters.push(
      `drawtext=text='${escapeDrawtext(title)}':fontfile=${fontFile}:fontsize=30:fontcolor=white@0.85:x='${xExpr}':y=${yTitle}:borderw=2:bordercolor=black@0.5:alpha='${alphaExpr}'`,
    )
  }

  const args = ['-i', inputName, '-vf', filters.join(','), '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.('Applying lower third...')
  await ffmpeg.exec(args)
}

export type CtaStyle = 'bounce' | 'pulse' | 'slide'
export type CtaPosition = 'top' | 'center' | 'bottom'

/** "Follow for more"-style call-to-action overlay near the end of the clip. */
export async function applyCtaOverlay(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  text = 'Follow for more',
  duration = 2.5,
  position: CtaPosition = 'bottom',
  style: CtaStyle = 'bounce',
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const { height: h, duration: totalDur, hasAudio } = info
  const fontFile = await ensureFont(ffmpeg)

  const tStart = Math.max(0, totalDur - duration)
  const tEnd = tStart + duration
  const yMap: Record<CtaPosition, number> = { top: Math.round(h * 0.08), center: Math.round(h * 0.48), bottom: Math.round(h * 0.88) }
  const yBase = yMap[position]

  let yExpr: string
  if (style === 'bounce') {
    yExpr = `${yBase}+if(between(t\\,${tStart.toFixed(3)}\\,${tEnd.toFixed(3)})\\,sin(8*PI*(t-${tStart.toFixed(3)}))*12\\,0)`
  } else if (style === 'slide') {
    yExpr =
      `if(lt(t\\,${tStart.toFixed(3)})\\,${h + 100}\\,` +
      `if(lt(t\\,${(tStart + 0.3).toFixed(3)})\\,${yBase}+(${h + 100}-${yBase})*(1-(t-${tStart.toFixed(3)})/0.3)\\,${yBase}))`
  } else {
    yExpr = `${yBase}`
  }

  const alpha =
    `if(lt(t\\,${tStart.toFixed(3)})\\,0\\,` +
    `if(lt(t\\,${(tStart + 0.25).toFixed(3)})\\,(t-${tStart.toFixed(3)})/0.25\\,` +
    `if(lt(t\\,${(tEnd - 0.3).toFixed(3)})\\,1\\,(1-(t-${(tEnd - 0.3).toFixed(3)})/0.3))))`

  const size = 60
  const vf = `drawtext=text='${escapeDrawtext(text)}':fontfile=${fontFile}:fontsize=${size}:fontcolor=white@1:x=(w-text_w)/2:y='${yExpr}':borderw=4:bordercolor=black@0.8:alpha='${alpha}'`

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${style} CTA overlay...`)
  await ffmpeg.exec(args)
}

/** Countdown timer overlay (e.g. 3... 2... 1...) at evenly-spaced points. */
export async function applyCountdownOverlay(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  fromNumber = 3,
  fontSize = 180,
  color = 'white',
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const { duration: dur, hasAudio } = info
  const fontFile = await ensureFont(ffmpeg)

  const n = fromNumber
  const step = dur / (n + 1)
  const times = Array.from({ length: n }, (_, i) => step * (i + 1))

  const filters = times.map((t, i) => {
    const num = n - i
    const tEndNum = t + 0.9
    return (
      `drawtext=text='${num}':fontfile=${fontFile}:fontsize=${fontSize}:fontcolor=${color}@1:x=(w-text_w)/2:y=(h-text_h)/2:` +
      `borderw=6:bordercolor=black@0.8:enable='between(t,${t.toFixed(3)},${tEndNum.toFixed(3)})'`
    )
  })

  const args = ['-i', inputName, '-vf', filters.join(','), '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying countdown from ${fromNumber}...`)
  await ffmpeg.exec(args)
}
