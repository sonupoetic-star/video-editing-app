import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type ColorGrade =
  | 'orange_teal'
  | 'moody_dark'
  | 'matte_film'
  | 'golden_hour'
  | 'neon_cyber'
  | 'vintage_film'
  | 'clean_crisp'
  | 'desert_earth'
  | 'blue_hour'
  | 'bleach_bypass'
  | 'faded_pastel'
  | 'high_contrast_bw'

const GRADES: Record<ColorGrade, string[]> = {
  orange_teal: [
    "curves=r='0/0 0.25/0.28 0.75/0.82 1/1':g='0/0 0.5/0.48 1/0.96':b='0/0.04 0.5/0.44 1/0.88'",
    'hue=s=1.2',
    'eq=contrast=1.08:brightness=-0.02:saturation=1.1',
  ],
  moody_dark: [
    "curves=all='0/0 0.15/0.08 0.5/0.45 0.85/0.80 1/1'",
    "curves=b='0/0.05 0.5/0.48 1/0.92'",
    'eq=contrast=1.15:brightness=-0.05:saturation=0.8',
    'vignette=PI/3',
  ],
  matte_film: [
    "curves=all='0/0.06 0.5/0.52 1/0.94'",
    "curves=r='0/0.05 1/1':g='0/0.02 1/0.97':b='0/0.02 1/0.88'",
    'eq=contrast=0.95:saturation=0.85',
  ],
  golden_hour: [
    "curves=r='0/0.05 0.5/0.60 1/1':g='0/0 0.5/0.50 1/0.94':b='0/0 0.5/0.38 1/0.78'",
    'eq=saturation=1.3:contrast=1.05:brightness=0.03',
    'hue=h=8',
  ],
  neon_cyber: [
    "curves=r='0/0 0.3/0.32 0.7/0.78 1/1':b='0/0.02 0.5/0.60 1/1'",
    'hue=s=1.8',
    'eq=contrast=1.2:brightness=-0.05:saturation=1.5',
    "curves=b='0/0.05 0.5/0.62 1/1'",
  ],
  vintage_film: [
    "curves=r='0/0.06 0.5/0.56 1/0.98':g='0/0.04 0.5/0.53 1/0.95':b='0/0.02 0.5/0.46 1/0.82'",
    'noise=alls=8:allf=t+u',
    'eq=saturation=0.75:contrast=0.95:brightness=0.04',
    'vignette=PI/4',
  ],
  clean_crisp: [
    "curves=all='0/0 0.25/0.27 0.75/0.78 1/1'",
    'eq=contrast=1.1:saturation=1.15:brightness=0.04',
    'unsharp=5:5:0.8:3:3:0',
  ],
  desert_earth: [
    "curves=r='0/0.02 0.5/0.55 1/1':g='0/0 0.5/0.50 1/0.95':b='0/0 0.5/0.42 1/0.82'",
    'hue=s=0.9:h=5',
    'eq=contrast=1.05:brightness=0.02',
  ],
  blue_hour: [
    "curves=r='0/0 0.5/0.44 1/0.92':g='0/0 0.5/0.48 1/0.96':b='0/0.04 0.5/0.56 1/1'",
    'eq=saturation=0.9:contrast=1.1:brightness=-0.03',
    'hue=h=-10',
  ],
  bleach_bypass: [
    'hue=s=0.4',
    "curves=all='0/0 0.2/0.12 0.5/0.50 0.8/0.88 1/1'",
    'eq=contrast=1.3:brightness=-0.03',
    'vignette=PI/3',
  ],
  faded_pastel: [
    "curves=all='0/0.08 0.5/0.54 1/0.92'",
    'hue=s=0.65',
    "curves=r='0/0.08 1/0.98':g='0/0.06 1/0.94':b='0/0.08 1/1'",
    'eq=brightness=0.05',
  ],
  high_contrast_bw: [
    'hue=s=0',
    "curves=all='0/0 0.2/0.10 0.5/0.50 0.8/0.90 1/1'",
    'eq=contrast=1.4:brightness=-0.03',
    'vignette=PI/3.5',
  ],
}

export function listGrades(): ColorGrade[] {
  return Object.keys(GRADES) as ColorGrade[]
}

/** Applies a cinematic color grade preset (no LUT files needed - pure ffmpeg filters). */
export async function applyColorGrade(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  grade: ColorGrade,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const vf = GRADES[grade].join(',')

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(info.hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.(`Applying ${grade} color grade...`)
  await ffmpeg.exec(args)
}
