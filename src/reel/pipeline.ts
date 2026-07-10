import type { FFmpeg } from '@ffmpeg/ffmpeg'

let counter = 0

/** Generates a unique filename for the ffmpeg virtual filesystem. */
export function tmpName(suffix = '.mp4'): string {
  counter += 1
  return `tmp_${Date.now()}_${counter}${suffix}`
}

export async function concatFiles(ffmpeg: FFmpeg, files: string[], outputName: string): Promise<void> {
  const listName = tmpName('.txt')
  const listContent = files.map((f) => `file '${f}'`).join('\n')
  await ffmpeg.writeFile(listName, new TextEncoder().encode(listContent))
  await ffmpeg.exec(['-f', 'concat', '-safe', '0', '-i', listName, '-c', 'copy', outputName])
  await ffmpeg.deleteFile(listName)
}

export async function cleanup(ffmpeg: FFmpeg, files: string[]): Promise<void> {
  for (const f of files) {
    try {
      await ffmpeg.deleteFile(f)
    } catch {
      // best-effort cleanup
    }
  }
}

/** Standard Instagram Reels output settings. */
export const REELS_ENCODE = [
  '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
  '-c:a', 'aac', '-b:a', '192k',
  '-movflags', '+faststart',
  '-pix_fmt', 'yuv420p',
]
