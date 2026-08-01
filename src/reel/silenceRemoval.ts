import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'
import { tmpName, concatFiles, cleanup } from './pipeline'

/** Detects silent segments via ffmpeg's silencedetect filter, parsed from its log output. */
async function detectSilence(ffmpeg: FFmpeg, inputName: string, minSilenceDur: number, noiseThresholdDb: number): Promise<[number, number][]> {
  const lines: string[] = []
  const onLog = ({ message }: { message: string }) => lines.push(message)
  ffmpeg.on('log', onLog)
  try {
    await ffmpeg.exec(['-i', inputName, '-af', `silencedetect=noise=${noiseThresholdDb}dB:d=${minSilenceDur}`, '-f', 'null', '-'])
  } finally {
    ffmpeg.off('log', onLog)
  }

  const silences: [number, number][] = []
  let start: number | null = null
  for (const line of lines) {
    const startMatch = line.match(/silence_start:\s*([\d.]+)/)
    const endMatch = line.match(/silence_end:\s*([\d.]+)/)
    if (startMatch) {
      start = Number(startMatch[1])
    } else if (endMatch && start !== null) {
      silences.push([start, Number(endMatch[1])])
      start = null
    }
  }
  return silences
}

/** Auto-removes silent gaps (jump-cut style) - great for cleaning up talking-head footage. */
export async function removeSilence(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  minSilenceDur = 0.5,
  noiseThresholdDb = -40,
  padding = 0.05,
  onProgress?: (message: string) => void,
): Promise<void> {
  const info = await probeVideo(ffmpeg, inputName)
  const dur = info.duration

  onProgress?.('Detecting silence...')
  const silences = await detectSilence(ffmpeg, inputName, minSilenceDur, noiseThresholdDb)

  const keepRegions: [number, number][] = []
  let prevEnd = 0.0
  for (const [sStart, sEnd] of silences) {
    const speechEnd = Math.max(prevEnd, sStart - padding)
    if (speechEnd - prevEnd > 0.1) keepRegions.push([prevEnd, speechEnd])
    prevEnd = sEnd + padding
  }
  if (prevEnd < dur - 0.1) keepRegions.push([prevEnd, dur])

  if (keepRegions.length === 0) {
    throw new Error('No non-silent regions found - try a lower noise threshold.')
  }

  const segFiles: string[] = []
  for (let i = 0; i < keepRegions.length; i++) {
    const [tStart, tEnd] = keepRegions[i]
    const seg = tmpName()
    onProgress?.(`Extracting segment ${i + 1}/${keepRegions.length}...`)
    await ffmpeg.exec(['-ss', tStart.toFixed(3), '-t', (tEnd - tStart).toFixed(3), '-i', inputName, '-c', 'copy', seg])
    segFiles.push(seg)
  }

  onProgress?.('Concatenating...')
  await concatFiles(ffmpeg, segFiles, outputName)
  await cleanup(ffmpeg, segFiles)
}
