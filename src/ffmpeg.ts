import { FFmpeg } from '@ffmpeg/ffmpeg'
import { toBlobURL, fetchFile } from '@ffmpeg/util'

const CORE_BASE_URL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm'

let ffmpegInstance: FFmpeg | null = null
let loadPromise: Promise<FFmpeg> | null = null
let currentLogHandler: ((data: { message: string }) => void) | null = null

function attachLog(ffmpeg: FFmpeg, onLog?: (message: string) => void) {
  if (currentLogHandler) ffmpeg.off('log', currentLogHandler)
  currentLogHandler = onLog ? ({ message }) => onLog(message) : null
  if (currentLogHandler) ffmpeg.on('log', currentLogHandler)
}

/**
 * Returns the shared ffmpeg instance, loading it on first call. Each call
 * re-attaches `onLog` as the active listener - without this, only the very
 * first caller ever received progress updates, which made later effects
 * look frozen even while ffmpeg was working.
 */
export function getFFmpeg(onLog?: (message: string) => void): Promise<FFmpeg> {
  if (ffmpegInstance) {
    attachLog(ffmpegInstance, onLog)
    return Promise.resolve(ffmpegInstance)
  }
  if (loadPromise) {
    return loadPromise.then((ffmpeg) => {
      attachLog(ffmpeg, onLog)
      return ffmpeg
    })
  }

  loadPromise = (async () => {
    const ffmpeg = new FFmpeg()
    attachLog(ffmpeg, onLog)
    await ffmpeg.load({
      coreURL: await toBlobURL(`${CORE_BASE_URL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${CORE_BASE_URL}/ffmpeg-core.wasm`, 'application/wasm'),
    })
    ffmpegInstance = ffmpeg
    return ffmpeg
  })()

  return loadPromise
}

/** Kills the running ffmpeg worker (aborting whatever it's doing) and resets state so the next getFFmpeg() call loads fresh. */
export function cancelFFmpeg(): void {
  ffmpegInstance?.terminate()
  ffmpegInstance = null
  loadPromise = null
  currentLogHandler = null
}

export { fetchFile }
