import { useEffect, useRef, useState } from 'react'
import './App.css'
import { VideoUploader } from './components/VideoUploader'
import { EffectsPanel } from './components/EffectsPanel'
import { TrimControls } from './components/TrimControls'
import { DEFAULT_EFFECTS, toCssFilter, toFfmpegFilter, type Effects } from './effects'
import { getFFmpeg, fetchFile } from './ffmpeg'

function App() {
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [duration, setDuration] = useState(0)
  const [trimStart, setTrimStart] = useState(0)
  const [trimEnd, setTrimEnd] = useState(0)
  const [effects, setEffects] = useState<Effects>(DEFAULT_EFFECTS)

  const [isExporting, setIsExporting] = useState(false)
  const [exportLog, setExportLog] = useState('')
  const [exportUrl, setExportUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const videoRef = useRef<HTMLVideoElement>(null)

  const handleSelectFile = (file: File) => {
    setVideoFile(file)
    setVideoUrl(URL.createObjectURL(file))
    setExportUrl(null)
    setError(null)
    setEffects(DEFAULT_EFFECTS)
  }

  const handleLoadedMetadata = () => {
    const video = videoRef.current
    if (!video) return
    setDuration(video.duration)
    setTrimStart(0)
    setTrimEnd(video.duration)
  }

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.style.filter = toCssFilter(effects)
    }
  }, [effects])

  const handleExport = async () => {
    if (!videoFile) return
    setIsExporting(true)
    setExportLog('Loading ffmpeg...')
    setExportUrl(null)
    setError(null)

    try {
      const ffmpeg = await getFFmpeg((message) => setExportLog(message))

      const inputName = 'input' + (videoFile.name.match(/\.\w+$/)?.[0] ?? '.mp4')
      const outputName = 'output.mp4'

      await ffmpeg.writeFile(inputName, await fetchFile(videoFile))

      const filter = toFfmpegFilter(effects)
      const args = [
        '-i', inputName,
        '-ss', trimStart.toFixed(2),
        '-to', trimEnd.toFixed(2),
        '-vf', filter,
        '-c:a', 'copy',
        outputName,
      ]

      setExportLog('Processing video...')
      await ffmpeg.exec(args)

      const data = await ffmpeg.readFile(outputName)
      const blob = new Blob([data as BlobPart], { type: 'video/mp4' })
      setExportUrl(URL.createObjectURL(blob))
      setExportLog('Done!')
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="app">
      <h1>Video Editor</h1>

      {!videoUrl && <VideoUploader onSelect={handleSelectFile} />}

      {videoUrl && (
        <div className="editor">
          <video
            ref={videoRef}
            src={videoUrl}
            controls
            onLoadedMetadata={handleLoadedMetadata}
            className="preview"
          />

          <TrimControls
            duration={duration}
            trimStart={trimStart}
            trimEnd={trimEnd}
            onChange={(start, end) => {
              setTrimStart(start)
              setTrimEnd(end)
            }}
            disabled={isExporting}
          />

          <EffectsPanel effects={effects} onChange={setEffects} disabled={isExporting} />

          <div className="actions">
            <button onClick={handleExport} disabled={isExporting}>
              {isExporting ? 'Exporting…' : 'Export video'}
            </button>
            <button
              className="secondary"
              onClick={() => {
                setVideoFile(null)
                setVideoUrl(null)
                setExportUrl(null)
              }}
              disabled={isExporting}
            >
              Choose another video
            </button>
          </div>

          {isExporting && <p className="log">{exportLog}</p>}
          {error && <p className="error">{error}</p>}

          {exportUrl && (
            <div className="export-result">
              <video src={exportUrl} controls className="preview" />
              <a href={exportUrl} download="edited-video.mp4">
                Download edited video
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default App
