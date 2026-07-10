import type { FFmpeg } from '@ffmpeg/ffmpeg'

export type KenBurnsDirection = 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'pan_up' | 'diagonal'
export type KenBurnsGrade = 'cinematic' | 'warm' | 'noir' | 'golden' | 'none'

const GRADES: Record<KenBurnsGrade, string> = {
  none: '',
  cinematic:
    "curves=r='0/0 0.25/0.22 0.75/0.80 1/1':g='0/0 0.25/0.23 0.75/0.78 1/0.95':b='0/0.05 0.5/0.48 1/0.90'," +
    'eq=contrast=1.08:saturation=0.85:brightness=-0.02',
  warm:
    "curves=r='0/0 0.5/0.56 1/1':g='0/0 0.5/0.50 1/0.96':b='0/0 0.5/0.44 1/0.85'," +
    'eq=contrast=1.05:saturation=1.1:brightness=0.02',
  noir: "hue=s=0,curves=all='0/0 0.25/0.20 0.75/0.82 1/1',eq=contrast=1.3:brightness=-0.04",
  golden:
    "curves=r='0/0.02 0.5/0.56 1/1':g='0/0 0.5/0.50 1/0.93':b='0/0 0.5/0.40 1/0.80'," +
    'eq=saturation=1.15:contrast=1.1',
}

function getZoompanParams(
  direction: KenBurnsDirection,
  zoomFrom: number,
  zoomTo: number,
  totalFrames: number,
): { z: string; x: string; y: string } {
  const zoomStep = (zoomTo - zoomFrom) / totalFrames
  const z = `'min(zoom+${zoomStep.toFixed(8)},${zoomTo})'`

  switch (direction) {
    case 'zoom_out':
      return {
        z: `'if(eq(on,1),${zoomTo},max(zoom-${zoomStep.toFixed(8)},${zoomFrom}))'`,
        x: "'iw/2-(iw/zoom/2)'",
        y: "'ih/2-(ih/zoom/2)'",
      }
    case 'pan_left':
      return {
        z: `'${(zoomFrom + zoomTo) / 2}'`,
        x: `'on/${totalFrames}*(iw-(iw/zoom))'`,
        y: "'ih/2-(ih/zoom/2)'",
      }
    case 'pan_right':
      return {
        z: `'${(zoomFrom + zoomTo) / 2}'`,
        x: `'(1-on/${totalFrames})*(iw-(iw/zoom))'`,
        y: "'ih/2-(ih/zoom/2)'",
      }
    case 'pan_up':
      return { z, x: "'iw/2-(iw/zoom/2)'", y: `'on/${totalFrames}*(ih-(ih/zoom))'` }
    case 'diagonal':
      return { z, x: `'on/${totalFrames}*(iw-(iw/zoom))'`, y: `'on/${totalFrames}*(ih-(ih/zoom))'` }
    case 'zoom_in':
    default:
      return { z, x: "'iw/2-(iw/zoom/2)'", y: "'ih/2-(ih/zoom/2)'" }
  }
}

export interface KenBurnsOptions {
  duration?: number
  direction?: KenBurnsDirection
  zoomFrom?: number
  zoomTo?: number
  grade?: KenBurnsGrade
  fps?: number
  width?: number
  height?: number
  fadeIn?: number
  fadeOut?: number
}

/** Converts a still image into a Ken Burns (slow pan + zoom) video clip. */
export async function applyKenBurns(
  ffmpeg: FFmpeg,
  imageName: string,
  outputName: string,
  opts: KenBurnsOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const {
    duration = 5.0,
    direction = 'zoom_in',
    zoomFrom = 1.0,
    zoomTo = 1.3,
    grade = 'cinematic',
    fps = 30,
    width = 1080,
    height = 1920,
    fadeIn = 0.3,
    fadeOut = 0.3,
  } = opts

  const totalFrames = Math.round(duration * fps)
  const { z, x, y } = getZoompanParams(direction, zoomFrom, zoomTo, totalFrames)

  const filters = [
    `scale=${Math.round(width * zoomTo * 1.1)}:${Math.round(height * zoomTo * 1.1)}:flags=lanczos`,
    `zoompan=z=${z}:x=${x}:y=${y}:d=${totalFrames}:s=${width}x${height}:fps=${fps}`,
  ]

  const gradeFilter = GRADES[grade]
  if (gradeFilter) filters.push(gradeFilter)
  filters.push('vignette=PI/4')
  if (fadeIn > 0) filters.push(`fade=t=in:st=0:d=${fadeIn}`)
  if (fadeOut > 0) filters.push(`fade=t=out:st=${(duration - fadeOut).toFixed(3)}:d=${fadeOut}`)

  const vf = filters.join(',')

  onProgress?.('Rendering Ken Burns clip...')
  await ffmpeg.exec([
    '-loop', '1',
    '-framerate', fps.toString(),
    '-i', imageName,
    '-vf', vf,
    '-t', duration.toString(),
    '-an',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    outputName,
  ])
}
