import { useRef, useState } from 'react'
import './App.css'
import { VideoUploader } from './components/VideoUploader'
import { EffectsPanel } from './components/EffectsPanel'
import { TrimControls } from './components/TrimControls'
import { ViralEffectsPanel } from './components/ViralEffectsPanel'
import { Sidebar, type EditorTab } from './components/Sidebar'
import { Stage } from './components/Stage'
import { TextPanel } from './components/TextPanel'
import { AudioPanel, type AudioSettings } from './components/AudioPanel'
import { DEFAULT_EFFECTS, toCssFilter, toFfmpegFilter, type Effects } from './effects'
import { getFFmpeg, fetchFile, cancelFFmpeg } from './ffmpeg'
import { createTextLayer, buildDrawtextFilters, type TextLayer } from './textLayers'
import { applyAudioMix, type VolumeKeyframe } from './reel/audioMix'

function parseVolumeKeyframes(input: string): VolumeKeyframe[] {
  return input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((pair) => {
      const [t, v] = pair.split(':').map(Number)
      return { t, volume: v }
    })
    .filter((k) => !Number.isNaN(k.t) && !Number.isNaN(k.volume))
}

function App() {
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [duration, setDuration] = useState(0)
  const [trimStart, setTrimStart] = useState(0)
  const [trimEnd, setTrimEnd] = useState(0)
  const [effects, setEffects] = useState<Effects>(DEFAULT_EFFECTS)

  const [activeTab, setActiveTab] = useState<EditorTab>('filters')
  const [layers, setLayers] = useState<TextLayer[]>([])
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null)

  const [audio, setAudio] = useState<AudioSettings>({
    file: null,
    mode: 'replace',
    gain: 1,
    fadeInDur: 0,
    fadeOutDur: 0,
    keyframesText: '',
  })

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
    setLayers([])
    setSelectedLayerId(null)
  }

  const handleLoadedMetadata = () => {
    const video = videoRef.current
    if (!video) return
    setDuration(video.duration)
    setTrimStart(0)
    setTrimEnd(video.duration)
  }

  const addTextLayer = () => {
    const layer = createTextLayer()
    setLayers((prev) => [...prev, layer])
    setSelectedLayerId(layer.id)
  }

  const updateTextLayer = (id: string, patch: Partial<TextLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  }

  const removeTextLayer = (id: string) => {
    setLayers((prev) => prev.filter((l) => l.id !== id))
    setSelectedLayerId((cur) => (cur === id ? null : cur))
  }

  const exportCancelledRef = useRef(false)

  const handleCancelExport = () => {
    exportCancelledRef.current = true
    cancelFFmpeg()
  }

  const handleExport = async () => {
    if (!videoFile) return
    exportCancelledRef.current = false
    setIsExporting(true)
    setExportLog('Loading ffmpeg...')
    setExportUrl(null)
    setError(null)

    try {
      const ffmpeg = await getFFmpeg((message) => setExportLog(message))

      const inputName = 'input' + (videoFile.name.match(/\.\w+$/)?.[0] ?? '.mp4')
      const visualOutput = 'visual_output.mp4'
      await ffmpeg.writeFile(inputName, await fetchFile(videoFile))

      const videoHeight = videoRef.current?.videoHeight || 1080
      const baseFilter = toFfmpegFilter(effects)
      const textFilter = await buildDrawtextFilters(ffmpeg, layers, videoHeight)
      const vf = [baseFilter, textFilter].filter(Boolean).join(',')

      setExportLog('Rendering video...')
      await ffmpeg.exec([
        '-i', inputName,
        '-ss', trimStart.toFixed(2),
        '-to', trimEnd.toFixed(2),
        '-vf', vf,
        '-c:a', 'copy',
        visualOutput,
      ])

      let finalOutput = visualOutput
      if (audio.file) {
        const audioInputName = 'audio_input' + (audio.file.name.match(/\.\w+$/)?.[0] ?? '.mp3')
        await ffmpeg.writeFile(audioInputName, await fetchFile(audio.file))
        const keyframes = parseVolumeKeyframes(audio.keyframesText)
        finalOutput = 'final_output.mp4'
        await applyAudioMix(
          ffmpeg,
          visualOutput,
          audioInputName,
          finalOutput,
          {
            mode: audio.mode,
            gain: audio.gain,
            fadeInDur: audio.fadeInDur,
            fadeOutDur: audio.fadeOutDur,
            keyframes: keyframes.length > 0 ? keyframes : undefined,
          },
          setExportLog,
        )
      }

      const data = await ffmpeg.readFile(finalOutput)
      const blob = new Blob([data as BlobPart], { type: 'video/mp4' })
      setExportUrl(URL.createObjectURL(blob))
      setExportLog('Done!')
    } catch (err) {
      console.error(err)
      setError(exportCancelledRef.current ? 'Cancelled.' : err instanceof Error ? err.message : 'Export failed')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="app">
      <header className="site-header">
        <div className="brand">
          <span className="brand-mark">R</span>
          <div className="brand-text">
            <h1>Reelcraft</h1>
            <p className="tagline">Edit clips &amp; add viral effects, entirely in your browser</p>
          </div>
        </div>
      </header>

      <main className="content">
        {!videoUrl && (
          <section className="card">
            <h2>Your video</h2>
            <VideoUploader onSelect={handleSelectFile} />
          </section>
        )}

        {videoUrl && (
          <div className="editor-shell">
            <Sidebar active={activeTab} onChange={setActiveTab} disabled={isExporting} />

            <div className="editor-main">
              <Stage
                videoUrl={videoUrl}
                videoRef={videoRef}
                onLoadedMetadata={handleLoadedMetadata}
                filterCss={toCssFilter(effects)}
                layers={layers}
                selectedId={selectedLayerId}
                onSelect={setSelectedLayerId}
                onDrag={(id, xPct, yPct) => updateTextLayer(id, { xPct, yPct })}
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

              <div className="editor-panel">
                {activeTab === 'filters' && <EffectsPanel effects={effects} onChange={setEffects} disabled={isExporting} />}
                {activeTab === 'text' && (
                  <TextPanel
                    layers={layers}
                    selectedId={selectedLayerId}
                    onSelect={setSelectedLayerId}
                    onAdd={addTextLayer}
                    onRemove={removeTextLayer}
                    onUpdate={updateTextLayer}
                    disabled={isExporting}
                  />
                )}
                {activeTab === 'audio' && <AudioPanel value={audio} onChange={setAudio} disabled={isExporting} />}
                {activeTab === 'viral' && (
                  <ViralEffectsPanel videoFile={videoFile} trimStart={trimStart} trimEnd={trimEnd} duration={duration} />
                )}
              </div>

              {activeTab !== 'viral' && (
                <div className="actions">
                  <button className="btn btn-primary" onClick={handleExport} disabled={isExporting}>
                    {isExporting ? 'Exporting…' : 'Export video'}
                  </button>
                  {isExporting && (
                    <button type="button" className="btn btn-secondary" onClick={handleCancelExport}>
                      Cancel
                    </button>
                  )}
                  <button
                    className="btn btn-secondary"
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
              )}

              {activeTab !== 'viral' && isExporting && <p className="log">{exportLog}</p>}
              {activeTab !== 'viral' && error && <p className="error">{error}</p>}

              {activeTab !== 'viral' && exportUrl && (
                <div className="export-result">
                  <video src={exportUrl} controls className="preview" />
                  <a className="btn btn-success" href={exportUrl} download="edited-video.mp4">
                    Download edited video
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="site-footer">
        <p>Reelcraft &mdash; all processing happens locally in your browser via ffmpeg.wasm. Nothing is uploaded.</p>
      </footer>
    </div>
  )
}

export default App
