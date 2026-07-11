import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'

async function getChannelMean(ffmpeg: FFmpeg, inputName: string, channel: 'r' | 'g' | 'b', sampleAt: number): Promise<number> {
  const lines: string[] = []
  const onLog = ({ message }: { message: string }) => lines.push(message)
  ffmpeg.on('log', onLog)
  try {
    await ffmpeg.exec([
      '-ss', sampleAt.toFixed(2),
      '-i', inputName,
      '-vf', `extractplanes=${channel},signalstats,metadata=print`,
      '-frames:v', '1',
      '-f', 'null', '-',
    ])
  } finally {
    ffmpeg.off('log', onLog)
  }

  const text = lines.join('\n')
  const match = text.match(/lavfi\.signalstats\.YAVG=([\d.]+)/)
  return match ? Number(match[1]) : 128
}

/**
 * Auto white balance: shifts each channel's mean toward neutral gray,
 * removing color casts from footage shot under mixed/incorrect lighting.
 */
export async function applyAutoWhiteBalance(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  targetGray = 128,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const sampleAt = Math.min(1.0, info.duration / 2)

  onProgress?.('Analyzing color balance...')
  const [rMean, gMean, bMean] = await Promise.all([
    getChannelMean(ffmpeg, inputName, 'r', sampleAt),
    getChannelMean(ffmpeg, inputName, 'g', sampleAt),
    getChannelMean(ffmpeg, inputName, 'b', sampleAt),
  ])

  const wbCurve = (mean: number) => {
    const delta = targetGray - mean
    const p0 = Math.max(0, Math.min(255, delta))
    const p128 = Math.max(0, Math.min(255, 128 + delta))
    const p255 = Math.max(0, Math.min(255, 255 + delta))
    return `0/${p0.toFixed(0)} 128/${p128.toFixed(0)} 255/${p255.toFixed(0)}`
  }

  const vf = `curves=r='${wbCurve(rMean)}':g='${wbCurve(gMean)}':b='${wbCurve(bMean)}'`

  const args = ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18']
  args.push(...(info.hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']))
  args.push('-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputName)

  onProgress?.('Applying white balance correction...')
  await ffmpeg.exec(args)
}
