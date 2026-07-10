import type { FFmpeg } from '@ffmpeg/ffmpeg'

export interface VideoInfo {
  duration: number
  width: number
  height: number
  fps: number
  hasAudio: boolean
}

/**
 * Probes a file already written to the ffmpeg virtual filesystem by running
 * `ffmpeg -i <file>` (no output) and parsing its stderr log. This core build
 * doesn't expose a working `ffprobe`, so we lean on ffmpeg's own banner output
 * instead - the same info ffprobe would report.
 */
export async function probeVideo(ffmpeg: FFmpeg, filename: string): Promise<VideoInfo> {
  const lines: string[] = []
  const onLog = ({ message }: { message: string }) => lines.push(message)

  ffmpeg.on('log', onLog)
  try {
    await ffmpeg.exec(['-i', filename])
  } finally {
    ffmpeg.off('log', onLog)
  }

  const text = lines.join('\n')
  const info: VideoInfo = { duration: 0, width: 0, height: 0, fps: 30, hasAudio: false }

  const durMatch = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/)
  if (durMatch) {
    const [, hh, mm, ss] = durMatch
    info.duration = Number(hh) * 3600 + Number(mm) * 60 + Number(ss)
  }

  // Dimensions are always formatted as ", 478x850," in ffmpeg's stream line.
  // (A naive `(\d+)x(\d+)` search can instead match the codec tag's hex form,
  // e.g. "0x31637661", which appears earlier on the same line.)
  const videoLine = lines.find((l) => /Stream #.*Video:/.test(l)) ?? ''
  const dimMatch = videoLine.match(/,\s*(\d+)x(\d+)\s*(?:\[[^\]]*\])?\s*,/)
  if (dimMatch) {
    info.width = Number(dimMatch[1])
    info.height = Number(dimMatch[2])
  }
  const fpsMatch = videoLine.match(/([\d.]+)\s*fps/)
  if (fpsMatch) {
    info.fps = Number(fpsMatch[1])
  }

  info.hasAudio = /Stream #.*Audio:/.test(text)

  return info
}
