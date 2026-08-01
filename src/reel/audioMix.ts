import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

export type AudioMixMode = 'replace' | 'mix'

export interface VolumeKeyframe {
  t: number
  volume: number
}

export interface AudioMixOptions {
  mode?: AudioMixMode
  gain?: number
  fadeInDur?: number
  fadeOutDur?: number
  keyframes?: VolumeKeyframe[]
}

/** Builds a piecewise-linear ffmpeg volume expression from time:volume keyframes. */
function buildVolumeExpr(keyframes: VolumeKeyframe[]): string {
  const kf = [...keyframes].sort((a, b) => a.t - b.t)
  let expr = kf[kf.length - 1].volume.toString()

  for (let i = kf.length - 2; i >= 0; i--) {
    const { t: t0, volume: v0 } = kf[i]
    const { t: t1, volume: v1 } = kf[i + 1]
    expr = `if(lt(t\\,${t1})\\,${v0}+(${v1}-${v0})*(t-${t0})/(${(t1 - t0).toFixed(4)})\\,${expr})`
  }
  expr = `if(lt(t\\,${kf[0].t})\\,${kf[0].volume}\\,${expr})`
  return expr
}

/**
 * Uploads a separate audio track and mixes it with (or replaces) the video's
 * own audio, with gain, fade in/out, and an optional volume automation
 * envelope (e.g. ducking music under a voiceover section).
 */
export async function applyAudioMix(
  ffmpeg: FFmpeg,
  videoInputName: string,
  audioInputName: string,
  outputName: string,
  opts: AudioMixOptions = {},
  onProgress?: (message: string) => void,
): Promise<void> {
  const { mode = 'replace', gain = 1.0, fadeInDur = 0, fadeOutDur = 0, keyframes } = opts
  const videoInfo = await probeVideo(ffmpeg, videoInputName)
  const videoDur = videoInfo.duration

  const audioFilters: string[] = []
  if (keyframes && keyframes.length > 0) {
    const expr = buildVolumeExpr(keyframes)
    audioFilters.push(`volume='(${expr})*${gain}':eval=frame`)
  } else if (gain !== 1.0) {
    audioFilters.push(`volume=${gain}`)
  }
  if (fadeInDur > 0) {
    audioFilters.push(`afade=t=in:st=0:d=${fadeInDur.toFixed(3)}`)
  }
  if (fadeOutDur > 0) {
    const fadeStart = Math.max(0, videoDur - fadeOutDur)
    audioFilters.push(`afade=t=out:st=${fadeStart.toFixed(3)}:d=${fadeOutDur.toFixed(3)}`)
  }
  const chain = audioFilters.join(',')

  const args = ['-i', videoInputName, '-i', audioInputName]

  if (mode === 'replace' || !videoInfo.hasAudio) {
    if (chain) {
      args.push('-filter_complex', `[1:a]${chain}[aout]`, '-map', '0:v', '-map', '[aout]')
    } else {
      args.push('-map', '0:v', '-map', '1:a')
    }
  } else {
    const processed = chain ? `[1:a]${chain}[a1]` : `[1:a]anull[a1]`
    args.push(
      '-filter_complex',
      `${processed};[0:a][a1]amix=inputs=2:duration=first:dropout_transition=0[aout]`,
      '-map', '0:v', '-map', '[aout]',
    )
  }

  args.push('-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', outputName)

  onProgress?.(`Mixing audio (${mode})...`)
  await ffmpeg.exec(args)
}
