import type { FFmpeg } from '@ffmpeg/ffmpeg'
import { probeVideo } from './probe'
import { tmpName, concatFiles, cleanup } from './pipeline'

export interface FreezeZoomOptions {
  freezeAt: number
  freezeDur?: number
  zoomFactor?: number
  flash?: boolean
}

/**
 * Freezes the action at `freezeAt`, pushes in with a zoompan clip built from
 * that single frame, then resumes playback. Concatenates: partA + freezeClip + partB.
 */
export async function applyFreezeZoom(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  opts: FreezeZoomOptions,
  onProgress?: (message: string) => void,
): Promise<void> {
  const { freezeAt, freezeDur = 1.0, zoomFactor = 1.3, flash = true } = opts
  const info = await probeVideo(ffmpeg, inputName)
  const { fps, width: w, height: h, hasAudio } = info
  const freezeFrames = Math.max(1, Math.round(freezeDur * fps))

  const framePath = tmpName('.png')
  onProgress?.('Extracting freeze frame...')
  await ffmpeg.exec(['-ss', freezeAt.toString(), '-i', inputName, '-vframes', '1', '-q:v', '2', framePath])

  const zoomStep = (zoomFactor - 1.0) / freezeFrames
  const zoomExpr = `'min(zoom+${zoomStep.toFixed(6)},${zoomFactor})'`
  let zoompanFilter =
    `zoompan=z=${zoomExpr}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':` +
    `d=${freezeFrames}:s=${w}x${h}:fps=${fps.toFixed(3)}`

  if (flash) {
    zoompanFilter += `,drawbox=x=0:y=0:w=${w}:h=${h}:color=white@1.0:t=fill,fade=t=out:st=0:d=0.15:color=white`
  }

  const freezeClip = tmpName()
  onProgress?.('Rendering zoom clip...')
  if (hasAudio) {
    // Give the freeze clip a silent audio track so it concatenates cleanly
    // with the original clip's audio stream on both sides.
    await ffmpeg.exec([
      '-loop', '1', '-framerate', fps.toString(), '-i', framePath,
      '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
      '-vf', zoompanFilter, '-t', freezeDur.toString(),
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k', '-shortest',
      freezeClip,
    ])
  } else {
    await ffmpeg.exec([
      '-loop', '1', '-framerate', fps.toString(), '-i', framePath,
      '-vf', zoompanFilter, '-t', freezeDur.toString(), '-an',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p',
      freezeClip,
    ])
  }

  const partA = tmpName()
  await ffmpeg.exec(['-i', inputName, '-t', freezeAt.toString(), '-c', 'copy', partA])

  const partB = tmpName()
  await ffmpeg.exec(['-ss', freezeAt.toString(), '-i', inputName, '-c', 'copy', partB])

  onProgress?.('Concatenating clips...')
  await concatFiles(ffmpeg, [partA, freezeClip, partB], outputName)
  await cleanup(ffmpeg, [framePath, freezeClip, partA, partB])
}
