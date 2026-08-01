import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'
import { tmpName, concatFiles, cleanup } from './pipeline'

export interface SpeedKeyframe {
  t: number
  speed: number
}

/**
 * atempo only accepts 0.5-2.0 per instance, so extreme speeds are
 * built by chaining multiple atempo filters.
 */
function buildAtempoChain(speed: number): string {
  const filters: string[] = []
  let remaining = speed

  if (remaining > 2.0) {
    while (remaining > 2.0) {
      filters.push('atempo=2.0')
      remaining /= 2.0
    }
    filters.push(`atempo=${remaining.toFixed(4)}`)
  } else if (remaining < 0.5) {
    while (remaining < 0.5) {
      filters.push('atempo=0.5')
      remaining /= 0.5
    }
    filters.push(`atempo=${remaining.toFixed(4)}`)
  } else {
    filters.push(`atempo=${remaining.toFixed(4)}`)
  }

  return filters.join(',')
}

/**
 * Applies a multi-point speed ramp using a segment-render + concat approach:
 * each interval between keyframes is rendered at its average speed via
 * setpts, then all segments are concatenated back together.
 */
export async function applySpeedRamp(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  keyframes: SpeedKeyframe[],
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const duration = info.duration
  const hasAudio = info.hasAudio

  let kf = keyframes.map((k) => ({ t: Math.min(k.t, duration), speed: k.speed }))
  if (kf[0].t > 0) kf = [{ t: 0, speed: kf[0].speed }, ...kf]
  if (kf[kf.length - 1].t < duration) kf = [...kf, { t: duration, speed: kf[kf.length - 1].speed }]

  const segFiles: string[] = []

  for (let i = 0; i < kf.length - 1; i++) {
    const { t: tStart, speed: speedStart } = kf[i]
    const { t: tEnd, speed: speedEnd } = kf[i + 1]
    const segDur = tEnd - tStart
    if (segDur <= 0) continue

    const avgSpeed = (speedStart + speedEnd) / 2
    const ptsFactor = 1 / avgSpeed
    const segOut = tmpName()

    const args = [
      '-ss', tStart.toFixed(6),
      '-t', segDur.toFixed(6),
      '-i', inputName,
      '-vf', `setpts=${ptsFactor.toFixed(6)}*PTS`,
    ]
    if (hasAudio) {
      args.push('-af', buildAtempoChain(avgSpeed), '-c:a', 'aac', '-b:a', '192k')
    } else {
      args.push('-an')
    }
    args.push('-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', segOut)

    onProgress?.(`Rendering segment ${i + 1}/${kf.length - 1} at ${avgSpeed.toFixed(2)}x...`)
    await ffmpeg.exec(args)
    segFiles.push(segOut)
  }

  if (segFiles.length === 0) {
    throw new Error('No segments were generated from keyframes.')
  }

  onProgress?.('Concatenating segments...')
  await concatFiles(ffmpeg, segFiles, outputName)
  await cleanup(ffmpeg, segFiles)
}

/** Classic preset: hold in slow-mo, then ramp to fast on the beat hit. */
export function slowToFastKeyframes(
  duration: number,
  rampAt?: number,
  slowSpeed = 0.25,
  fastSpeed = 3.0,
  transitionDur = 0.1,
): SpeedKeyframe[] {
  // Cap the auto ramp point: the slow-mo segment's *output* duration is
  // (rampAt / slowSpeed), which explodes for long input videos (e.g. 55% of
  // a 60s clip at 0.25x = 33s of input -> 132s of software-encoded output).
  // A short slow-mo build-up is also the more typical viral-Reels look.
  const at = rampAt ?? Math.min(duration * 0.55, 3.0)
  return [
    { t: 0, speed: slowSpeed },
    { t: at, speed: slowSpeed },
    { t: at + transitionDur, speed: fastSpeed },
    { t: duration, speed: fastSpeed },
  ]
}

/** Fast intro -> ultra slow hero moment -> fast exit. */
export function heroMomentKeyframes(
  duration: number,
  heroStart?: number,
  heroEnd?: number,
): SpeedKeyframe[] {
  const start = heroStart ?? duration * 0.3
  const end = heroEnd ?? duration * 0.7
  return [
    { t: 0, speed: 2.5 },
    { t: start, speed: 2.5 },
    { t: start + 0.1, speed: 0.2 },
    { t: end, speed: 0.2 },
    { t: end + 0.1, speed: 2.5 },
    { t: duration, speed: 2.5 },
  ]
}
