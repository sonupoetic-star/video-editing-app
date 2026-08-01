import { useRef, useState } from 'react'
import { getFFmpeg, fetchFile, cancelFFmpeg } from '../ffmpeg'
import { probeVideo } from '../reel/probe'
import { EffectCardGrid } from './EffectCardGrid'
import type { ViralEffect } from '../reel/effectRegistry'
import { applySpeedRamp, slowToFastKeyframes } from '../reel/speedRamp'
import { applyBeatDropCut, type BeatDropStyle } from '../reel/beatDropCut'
import { applyFreezeZoom } from '../reel/freezeZoom'
import { applyGlitchTransition } from '../reel/glitchTransition'
import { applyKenBurns, type KenBurnsDirection, type KenBurnsGrade } from '../reel/kenBurns'
import { applyColorGrade, listGrades, type ColorGrade } from '../reel/colorGrade'
import { applyLightLeak, type LightLeakStyle } from '../reel/lightLeak'
import { applyPixelate, applyMosaicReveal } from '../reel/mosaic'
import { applyVhs, apply8mmFilm, applyCrtMonitor } from '../reel/retroVhs'
import { applyReverse, applyBoomerang, applyEchoTrail, applySeamlessLoop } from '../reel/loopEffects'
import { applyStrobe, applyFlicker, type StrobeStyle, type FlickerSpeed } from '../reel/strobe'
import { applyTextOverlay, type TextStyle } from '../reel/textReveal'
import { applyZoomBlur } from '../reel/zoomBlur'
import { applyWaveform, applySpectrumBars, applyCircularVisualizer, applyBassPulse, type WaveStyle, type VisPosition, type SpectrumColorMode } from '../reel/audioVisualizer'
import { applyAutoReframe, applyFloatingCrop, type ReframeMode, type TargetAspect } from '../reel/autoReframe'
import { applyDuotone, applyColorWash, applyHalftone, listDuotonePresets, type DuotonePreset, type BlendMode } from '../reel/duotone'
import { applyLetterbox, applyAspectRatioConvert, type AspectRatioPreset, type FillMode } from '../reel/letterbox'
import { applyNeonGlow, applyEdgeOutline, type NeonColor, type OutlineStyle } from '../reel/neonGlow'
import { applyTiltShift } from '../reel/tiltShift'
import { applyMirror, applyKaleidoscope, type MirrorMode } from '../reel/mirrorKaleidoscope'
import { applyRackFocus, applyFocusPullReveal, type FocusPosition } from '../reel/rackFocus'
import { applyLowerThird, applyCtaOverlay, applyCountdownOverlay, type CtaStyle, type CtaPosition } from '../reel/lowerThirds'
import { applyAutoWhiteBalance } from '../reel/colorMatch'
import { applyParallaxPan, applyParallaxZoom, type PanDirection } from '../reel/parallax'
import { removeSilence } from '../reel/silenceRemoval'

interface ViralEffectsPanelProps {
  videoFile: File | null
  trimStart: number
  trimEnd: number
  duration: number
}

function parseTimestamps(input: string): number[] {
  return input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => !Number.isNaN(n))
}

export function ViralEffectsPanel({ videoFile, trimStart, trimEnd, duration }: ViralEffectsPanelProps) {
  const [effect, setEffect] = useState<ViralEffect>('speed_ramp')
  const [busy, setBusy] = useState(false)
  const [log, setLog] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [resultUrl, setResultUrl] = useState<string | null>(null)

  const [rampAt, setRampAt] = useState('')
  const [slowSpeed, setSlowSpeed] = useState(0.25)
  const [fastSpeed, setFastSpeed] = useState(3.0)

  const [beatTimestamps, setBeatTimestamps] = useState('')
  const [beatStyle, setBeatStyle] = useState<BeatDropStyle>('flash')
  const [shake, setShake] = useState(true)

  const [freezeAt, setFreezeAt] = useState('')
  const [freezeDur, setFreezeDur] = useState(1.0)
  const [zoomFactor, setZoomFactor] = useState(1.3)
  const [flash, setFlash] = useState(true)

  const [glitchTimestamps, setGlitchTimestamps] = useState('')
  const [glitchDur, setGlitchDur] = useState(0.4)
  const [rgbShift, setRgbShift] = useState(18)
  const [intensity, setIntensity] = useState(0.8)

  const [imageFile, setImageFile] = useState<File | null>(null)
  const [kbDuration, setKbDuration] = useState(5.0)
  const [kbDirection, setKbDirection] = useState<KenBurnsDirection>('zoom_in')
  const [kbGrade, setKbGrade] = useState<KenBurnsGrade>('cinematic')

  const [colorGrade, setColorGrade] = useState<ColorGrade>('orange_teal')

  const [leakStyle, setLeakStyle] = useState<LightLeakStyle>('warm_left')
  const [leakIntensity, setLeakIntensity] = useState(0.6)

  const [vhsIntensity, setVhsIntensity] = useState(0.8)
  const [film8mmIntensity, setFilm8mmIntensity] = useState(0.7)

  const [pixelateBlock, setPixelateBlock] = useState(20)
  const [revealAt, setRevealAt] = useState('0')
  const [revealDur, setRevealDur] = useState(1.5)
  const [revealDirection, setRevealDirection] = useState<'in' | 'out'>('in')

  const [boomerangLoops, setBoomerangLoops] = useState(2)
  const [boomerangSpeed, setBoomerangSpeed] = useState(1.5)
  const [echoCount, setEchoCount] = useState(4)
  const [loopCount, setLoopCount] = useState(3)

  const [strobeAt, setStrobeAt] = useState('0')
  const [strobeDur, setStrobeDur] = useState(1.0)
  const [strobeHz, setStrobeHz] = useState(8)
  const [strobeStyle, setStrobeStyle] = useState<StrobeStyle>('white')
  const [flickerSpeed, setFlickerSpeed] = useState<FlickerSpeed>('medium')
  const [flickerIntensity, setFlickerIntensity] = useState(0.3)

  const [textContent, setTextContent] = useState('This changed everything')
  const [textStyle, setTextStyle] = useState<TextStyle>('slide_up')
  const [textAt, setTextAt] = useState('0.5')
  const [textDuration, setTextDuration] = useState(3.0)

  const [waveStyle, setWaveStyle] = useState<WaveStyle>('mirror')
  const [visPosition, setVisPosition] = useState<VisPosition>('bottom')
  const [spectrumMode, setSpectrumMode] = useState<SpectrumColorMode>('gradient')
  const [circleRadius, setCircleRadius] = useState(200)

  const [reframeMode, setReframeMode] = useState<ReframeMode>('follow_motion')
  const [targetAr, setTargetAr] = useState<TargetAspect>('9:16')

  const [duotonePreset, setDuotonePreset] = useState<DuotonePreset>('spotify_green')
  const [washColor, setWashColor] = useState('#5000b4')
  const [washOpacity, setWashOpacity] = useState(0.35)
  const [washBlend, setWashBlend] = useState<BlendMode>('overlay')
  const [dotSize, setDotSize] = useState(6)

  const [letterboxRatio, setLetterboxRatio] = useState<AspectRatioPreset>('2.35:1')
  const [aspectTarget, setAspectTarget] = useState<'9:16' | '1:1' | '4:5' | '16:9' | '4:3'>('9:16')
  const [fillMode, setFillMode] = useState<FillMode>('blur_pad')

  const [neonColor, setNeonColor] = useState<NeonColor>('cyan')
  const [neonBlur, setNeonBlur] = useState(12)
  const [outlineStyle, setOutlineStyle] = useState<OutlineStyle>('neon')

  const [tiltFocus, setTiltFocus] = useState(0.5)
  const [tiltBlur, setTiltBlur] = useState(20)
  const [tiltSpeed, setTiltSpeed] = useState(1.0)

  const [mirrorMode, setMirrorMode] = useState<MirrorMode>('horizontal')
  const [kaleidoRotate, setKaleidoRotate] = useState(true)

  const [rackFrom, setRackFrom] = useState<FocusPosition>('background')
  const [rackTo, setRackTo] = useState<FocusPosition>('foreground')
  const [rackAt, setRackAt] = useState(2.0)

  const [lowerName, setLowerName] = useState('Your Name')
  const [lowerTitle, setLowerTitle] = useState('Content Creator')
  const [ctaText, setCtaText] = useState('Follow for more')
  const [ctaStyle, setCtaStyle] = useState<CtaStyle>('bounce')
  const [ctaPosition, setCtaPosition] = useState<CtaPosition>('bottom')
  const [countdownFrom, setCountdownFrom] = useState(3)

  const [parallaxDirection, setParallaxDirection] = useState<PanDirection>('right')

  const selectEffect = (id: ViralEffect) => {
    setEffect(id)
    setResultUrl(null)
    setError(null)
  }

  const cancelledRef = useRef(false)

  const handleCancel = () => {
    cancelledRef.current = true
    cancelFFmpeg()
  }

  const run = async () => {
    cancelledRef.current = false
    setBusy(true)
    setError(null)
    setResultUrl(null)
    setLog('Loading ffmpeg...')

    try {
      const ffmpeg = await getFFmpeg((message) => setLog(message))
      const outputName = 'viral_output.mp4'

      if (effect === 'ken_burns') {
        if (!imageFile) throw new Error('Choose an image first.')
        const inputName = 'kb_input' + (imageFile.name.match(/\.\w+$/)?.[0] ?? '.jpg')
        await ffmpeg.writeFile(inputName, await fetchFile(imageFile))
        await applyKenBurns(ffmpeg, inputName, outputName, { duration: kbDuration, direction: kbDirection, grade: kbGrade }, setLog)
      } else {
        if (!videoFile) throw new Error('Upload a video first.')
        const rawInputName = 'reel_input' + (videoFile.name.match(/\.\w+$/)?.[0] ?? '.mp4')
        await ffmpeg.writeFile(rawInputName, await fetchFile(videoFile))

        // If the Trim tool was used to shrink the range, trim first (a fast
        // stream-copy, no re-encoding) so effects only process that range -
        // otherwise every effect always processes the full original upload,
        // which can make software-encoded effects like Speed Ramp take much
        // longer than necessary on long videos.
        let inputName = rawInputName
        const isTrimmed = trimStart > 0.05 || (duration > 0 && trimEnd < duration - 0.05)
        if (isTrimmed) {
          inputName = 'reel_input_trimmed.mp4'
          setLog('Trimming to selected range...')
          await ffmpeg.exec(['-i', rawInputName, '-ss', trimStart.toFixed(2), '-to', trimEnd.toFixed(2), '-c', 'copy', inputName])
        }
        // Timestamp fields are entered while watching the full original
        // video, so re-base them onto the (now possibly trimmed) clip's
        // own 0-based timeline.
        const adj = (t: number) => Math.max(0, t - (isTrimmed ? trimStart : 0))

        switch (effect) {
          case 'speed_ramp': {
            const info = await probeVideo(ffmpeg, inputName)
            const keyframes = slowToFastKeyframes(info.duration, rampAt === '' ? undefined : adj(Number(rampAt)), slowSpeed, fastSpeed)
            await applySpeedRamp(ffmpeg, inputName, outputName, keyframes, setLog)
            break
          }
          case 'beat_drop': {
            const beats = parseTimestamps(beatTimestamps).map(adj)
            if (beats.length === 0) throw new Error('Enter at least one beat timestamp.')
            await applyBeatDropCut(ffmpeg, inputName, outputName, { beatTimes: beats, style: beatStyle, shake }, setLog)
            break
          }
          case 'freeze_zoom': {
            if (freezeAt === '') throw new Error('Enter a freeze timestamp.')
            await applyFreezeZoom(ffmpeg, inputName, outputName, { freezeAt: adj(Number(freezeAt)), freezeDur, zoomFactor, flash }, setLog)
            break
          }
          case 'glitch': {
            const points = parseTimestamps(glitchTimestamps).map(adj)
            if (points.length === 0) throw new Error('Enter at least one glitch timestamp.')
            await applyGlitchTransition(ffmpeg, inputName, outputName, { glitchAt: points, glitchDur, rgbShiftPx: rgbShift, intensity }, setLog)
            break
          }
          case 'zoom_blur': {
            await applyZoomBlur(ffmpeg, inputName, outputName, {}, setLog)
            break
          }
          case 'bass_pulse': {
            await applyBassPulse(ffmpeg, inputName, outputName, {}, setLog)
            break
          }
          case 'color_grade': {
            await applyColorGrade(ffmpeg, inputName, outputName, colorGrade, setLog)
            break
          }
          case 'light_leak': {
            await applyLightLeak(ffmpeg, inputName, outputName, { style: leakStyle, intensity: leakIntensity }, setLog)
            break
          }
          case 'vhs': {
            await applyVhs(ffmpeg, inputName, outputName, { intensity: vhsIntensity }, setLog)
            break
          }
          case 'film_8mm': {
            await apply8mmFilm(ffmpeg, inputName, outputName, { intensity: film8mmIntensity }, setLog)
            break
          }
          case 'crt': {
            await applyCrtMonitor(ffmpeg, inputName, outputName, {}, setLog)
            break
          }
          case 'pixelate': {
            await applyPixelate(ffmpeg, inputName, outputName, { blockSize: pixelateBlock }, setLog)
            break
          }
          case 'mosaic_reveal': {
            await applyMosaicReveal(ffmpeg, inputName, outputName, { at: adj(Number(revealAt) || 0), duration: revealDur, direction: revealDirection }, setLog)
            break
          }
          case 'reverse': {
            await applyReverse(ffmpeg, inputName, outputName, setLog)
            break
          }
          case 'boomerang': {
            await applyBoomerang(ffmpeg, inputName, outputName, { loops: boomerangLoops, speed: boomerangSpeed }, setLog)
            break
          }
          case 'echo_trail': {
            await applyEchoTrail(ffmpeg, inputName, outputName, { nEchoes: echoCount }, setLog)
            break
          }
          case 'seamless_loop': {
            await applySeamlessLoop(ffmpeg, inputName, outputName, { loops: loopCount }, setLog)
            break
          }
          case 'strobe': {
            await applyStrobe(ffmpeg, inputName, outputName, { at: adj(Number(strobeAt) || 0), duration: strobeDur, hz: strobeHz, style: strobeStyle }, setLog)
            break
          }
          case 'flicker': {
            await applyFlicker(ffmpeg, inputName, outputName, { speed: flickerSpeed, intensity: flickerIntensity }, setLog)
            break
          }
          case 'text_overlay': {
            if (!textContent.trim()) throw new Error('Enter some text.')
            await applyTextOverlay(ffmpeg, inputName, outputName, textContent, { style: textStyle, at: adj(Number(textAt) || 0), duration: textDuration }, setLog)
            break
          }
          case 'waveform': {
            await applyWaveform(ffmpeg, inputName, outputName, { style: waveStyle, position: visPosition }, setLog)
            break
          }
          case 'spectrum': {
            await applySpectrumBars(ffmpeg, inputName, outputName, { colorMode: spectrumMode, position: visPosition }, setLog)
            break
          }
          case 'circular_vis': {
            await applyCircularVisualizer(ffmpeg, inputName, outputName, { radius: circleRadius }, setLog)
            break
          }
          case 'auto_reframe': {
            await applyAutoReframe(ffmpeg, inputName, outputName, { mode: reframeMode, targetAr }, setLog)
            break
          }
          case 'floating_crop': {
            await applyFloatingCrop(ffmpeg, inputName, outputName, { targetAr }, setLog)
            break
          }
          case 'duotone': {
            await applyDuotone(ffmpeg, inputName, outputName, duotonePreset, 1.0, setLog)
            break
          }
          case 'color_wash': {
            const hex = washColor.replace('#', '')
            const r = parseInt(hex.slice(0, 2), 16)
            const g = parseInt(hex.slice(2, 4), 16)
            const b = parseInt(hex.slice(4, 6), 16)
            await applyColorWash(ffmpeg, inputName, outputName, [r, g, b], washOpacity, washBlend, setLog)
            break
          }
          case 'halftone': {
            await applyHalftone(ffmpeg, inputName, outputName, dotSize, setLog)
            break
          }
          case 'letterbox': {
            await applyLetterbox(ffmpeg, inputName, outputName, letterboxRatio, 'black', setLog)
            break
          }
          case 'aspect_convert': {
            await applyAspectRatioConvert(ffmpeg, inputName, outputName, aspectTarget, fillMode, setLog)
            break
          }
          case 'neon_glow': {
            await applyNeonGlow(ffmpeg, inputName, outputName, neonColor, intensity, neonBlur, 0.5, setLog)
            break
          }
          case 'edge_outline': {
            await applyEdgeOutline(ffmpeg, inputName, outputName, outlineStyle, neonColor, 2, setLog)
            break
          }
          case 'tilt_shift': {
            await applyTiltShift(ffmpeg, inputName, outputName, { focusCenter: tiltFocus, blurStrength: tiltBlur, speed: tiltSpeed }, setLog)
            break
          }
          case 'mirror': {
            await applyMirror(ffmpeg, inputName, outputName, mirrorMode, setLog)
            break
          }
          case 'kaleidoscope': {
            await applyKaleidoscope(ffmpeg, inputName, outputName, kaleidoRotate, 0.2, 0.5, setLog)
            break
          }
          case 'rack_focus': {
            await applyRackFocus(ffmpeg, inputName, outputName, rackFrom, rackTo, adj(rackAt), 0.6, 18, setLog)
            break
          }
          case 'focus_pull_reveal': {
            await applyFocusPullReveal(ffmpeg, inputName, outputName, 0.8, setLog)
            break
          }
          case 'lower_third': {
            if (!lowerName.trim()) throw new Error('Enter a name.')
            await applyLowerThird(ffmpeg, inputName, outputName, lowerName, lowerTitle, 0.5, 4.0, 'FF4444', setLog)
            break
          }
          case 'cta_overlay': {
            if (!ctaText.trim()) throw new Error('Enter CTA text.')
            await applyCtaOverlay(ffmpeg, inputName, outputName, ctaText, 2.5, ctaPosition, ctaStyle, setLog)
            break
          }
          case 'countdown': {
            await applyCountdownOverlay(ffmpeg, inputName, outputName, countdownFrom, 180, 'white', setLog)
            break
          }
          case 'auto_white_balance': {
            await applyAutoWhiteBalance(ffmpeg, inputName, outputName, 128, setLog)
            break
          }
          case 'parallax_pan': {
            await applyParallaxPan(ffmpeg, inputName, outputName, 0.03, parallaxDirection, 1.15, setLog)
            break
          }
          case 'parallax_zoom': {
            await applyParallaxZoom(ffmpeg, inputName, outputName, 1.08, 1.02, setLog)
            break
          }
          case 'remove_silence': {
            await removeSilence(ffmpeg, inputName, outputName, 0.5, -40, 0.05, setLog)
            break
          }
        }
      }

      const data = await ffmpeg.readFile(outputName)
      const blob = new Blob([data as BlobPart], { type: 'video/mp4' })
      setResultUrl(URL.createObjectURL(blob))
      setLog('Done!')
    } catch (err) {
      console.error(err)
      setError(cancelledRef.current ? 'Cancelled.' : err instanceof Error ? err.message : 'Effect failed')
    } finally {
      setBusy(false)
    }
  }

  const canRun = effect === 'ken_burns' ? !!imageFile : !!videoFile

  return (
    <div className="viral-effects">
      <EffectCardGrid value={effect} onChange={selectEffect} disabled={busy} />

      <div className="effect-controls">
        {effect === 'speed_ramp' && (
          <>
            <label className="field">
              <span>Ramp at (s, optional)</span>
              <input type="number" step="0.1" value={rampAt} onChange={(e) => setRampAt(e.target.value)} disabled={busy} placeholder="auto" />
            </label>
            <label className="field">
              <span>Slow speed (0.1-0.9)</span>
              <input type="number" step="0.05" min={0.05} max={0.9} value={slowSpeed} onChange={(e) => setSlowSpeed(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Fast speed (1.5-6)</span>
              <input type="number" step="0.5" min={1} max={8} value={fastSpeed} onChange={(e) => setFastSpeed(Number(e.target.value))} disabled={busy} />
            </label>
          </>
        )}

        {effect === 'beat_drop' && (
          <>
            <label className="field">
              <span>Beat timestamps (comma-separated seconds)</span>
              <input type="text" placeholder="e.g. 1.2, 3.4, 5.6" value={beatTimestamps} onChange={(e) => setBeatTimestamps(e.target.value)} disabled={busy} />
            </label>
            <label className="field">
              <span>Style</span>
              <select value={beatStyle} onChange={(e) => setBeatStyle(e.target.value as BeatDropStyle)} disabled={busy}>
                <option value="flash">Flash</option>
                <option value="black">Black</option>
                <option value="white">White</option>
              </select>
            </label>
            <label className="toggle-inline">
              <input type="checkbox" checked={shake} onChange={(e) => setShake(e.target.checked)} disabled={busy} />
              Screen shake
            </label>
          </>
        )}

        {effect === 'freeze_zoom' && (
          <>
            <label className="field">
              <span>Freeze at (s)</span>
              <input type="number" step="0.1" value={freezeAt} onChange={(e) => setFreezeAt(e.target.value)} disabled={busy} />
            </label>
            <label className="field">
              <span>Freeze duration (s)</span>
              <input type="number" step="0.1" value={freezeDur} onChange={(e) => setFreezeDur(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Zoom factor (1-2)</span>
              <input type="number" step="0.05" min={1} max={2} value={zoomFactor} onChange={(e) => setZoomFactor(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="toggle-inline">
              <input type="checkbox" checked={flash} onChange={(e) => setFlash(e.target.checked)} disabled={busy} />
              White flash
            </label>
          </>
        )}

        {effect === 'glitch' && (
          <>
            <label className="field">
              <span>Glitch timestamps (comma-separated seconds)</span>
              <input type="text" placeholder="e.g. 2.0, 4.5" value={glitchTimestamps} onChange={(e) => setGlitchTimestamps(e.target.value)} disabled={busy} />
            </label>
            <label className="field">
              <span>Duration (s)</span>
              <input type="number" step="0.05" value={glitchDur} onChange={(e) => setGlitchDur(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>RGB shift (px)</span>
              <input type="number" value={rgbShift} onChange={(e) => setRgbShift(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Intensity (0-1)</span>
              <input type="number" step="0.05" min={0} max={1} value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} disabled={busy} />
            </label>
          </>
        )}

        {effect === 'color_grade' && (
          <label className="field">
            <span>Grade preset</span>
            <select value={colorGrade} onChange={(e) => setColorGrade(e.target.value as ColorGrade)} disabled={busy}>
              {listGrades().map((g) => (
                <option key={g} value={g}>
                  {g.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </label>
        )}

        {effect === 'light_leak' && (
          <>
            <label className="field">
              <span>Style</span>
              <select value={leakStyle} onChange={(e) => setLeakStyle(e.target.value as LightLeakStyle)} disabled={busy}>
                <option value="warm_left">Warm left</option>
                <option value="warm_right">Warm right</option>
                <option value="golden">Golden</option>
                <option value="cool">Cool</option>
                <option value="rose">Rose</option>
                <option value="multi">Multi/rainbow</option>
              </select>
            </label>
            <label className="field">
              <span>Intensity (0-1)</span>
              <input type="number" step="0.05" min={0} max={1} value={leakIntensity} onChange={(e) => setLeakIntensity(Number(e.target.value))} disabled={busy} />
            </label>
          </>
        )}

        {effect === 'vhs' && (
          <label className="field">
            <span>Intensity (0-1)</span>
            <input type="number" step="0.05" min={0} max={1} value={vhsIntensity} onChange={(e) => setVhsIntensity(Number(e.target.value))} disabled={busy} />
          </label>
        )}

        {effect === 'film_8mm' && (
          <label className="field">
            <span>Intensity (0-1)</span>
            <input type="number" step="0.05" min={0} max={1} value={film8mmIntensity} onChange={(e) => setFilm8mmIntensity(Number(e.target.value))} disabled={busy} />
          </label>
        )}

        {effect === 'pixelate' && (
          <label className="field">
            <span>Block size (px)</span>
            <input type="number" min={2} value={pixelateBlock} onChange={(e) => setPixelateBlock(Number(e.target.value))} disabled={busy} />
          </label>
        )}

        {effect === 'mosaic_reveal' && (
          <>
            <label className="field">
              <span>Start at (s)</span>
              <input type="text" value={revealAt} onChange={(e) => setRevealAt(e.target.value)} disabled={busy} />
            </label>
            <label className="field">
              <span>Duration (s)</span>
              <input type="number" step="0.1" value={revealDur} onChange={(e) => setRevealDur(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Direction</span>
              <select value={revealDirection} onChange={(e) => setRevealDirection(e.target.value as 'in' | 'out')} disabled={busy}>
                <option value="in">Pixelated to clear</option>
                <option value="out">Clear to pixelated</option>
              </select>
            </label>
          </>
        )}

        {effect === 'boomerang' && (
          <>
            <label className="field">
              <span>Loops</span>
              <input type="number" min={1} max={5} value={boomerangLoops} onChange={(e) => setBoomerangLoops(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Speed</span>
              <input type="number" step="0.1" value={boomerangSpeed} onChange={(e) => setBoomerangSpeed(Number(e.target.value))} disabled={busy} />
            </label>
          </>
        )}

        {effect === 'echo_trail' && (
          <label className="field">
            <span>Echo count</span>
            <input type="number" min={1} max={8} value={echoCount} onChange={(e) => setEchoCount(Number(e.target.value))} disabled={busy} />
          </label>
        )}

        {effect === 'seamless_loop' && (
          <label className="field">
            <span>Repeat count</span>
            <input type="number" min={1} max={6} value={loopCount} onChange={(e) => setLoopCount(Number(e.target.value))} disabled={busy} />
          </label>
        )}

        {effect === 'strobe' && (
          <>
            <label className="field">
              <span>Start at (s)</span>
              <input type="text" value={strobeAt} onChange={(e) => setStrobeAt(e.target.value)} disabled={busy} />
            </label>
            <label className="field">
              <span>Duration (s)</span>
              <input type="number" step="0.1" value={strobeDur} onChange={(e) => setStrobeDur(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Frequency (Hz)</span>
              <input type="number" min={1} max={20} value={strobeHz} onChange={(e) => setStrobeHz(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Style</span>
              <select value={strobeStyle} onChange={(e) => setStrobeStyle(e.target.value as StrobeStyle)} disabled={busy}>
                <option value="white">White</option>
                <option value="black">Black</option>
              </select>
            </label>
          </>
        )}

        {effect === 'flicker' && (
          <>
            <label className="field">
              <span>Speed</span>
              <select value={flickerSpeed} onChange={(e) => setFlickerSpeed(e.target.value as FlickerSpeed)} disabled={busy}>
                <option value="slow">Slow</option>
                <option value="medium">Medium</option>
                <option value="fast">Fast</option>
              </select>
            </label>
            <label className="field">
              <span>Intensity (0-1)</span>
              <input type="number" step="0.05" min={0} max={1} value={flickerIntensity} onChange={(e) => setFlickerIntensity(Number(e.target.value))} disabled={busy} />
            </label>
          </>
        )}

        {effect === 'text_overlay' && (
          <>
            <label className="field">
              <span>Text</span>
              <input type="text" value={textContent} onChange={(e) => setTextContent(e.target.value)} disabled={busy} />
            </label>
            <label className="field">
              <span>Style</span>
              <select value={textStyle} onChange={(e) => setTextStyle(e.target.value as TextStyle)} disabled={busy}>
                <option value="slide_up">Slide up</option>
                <option value="fade_up">Fade up</option>
                <option value="typewriter">Typewriter</option>
                <option value="word_pop">Word pop</option>
                <option value="cinematic">Cinematic</option>
                <option value="drop_in">Drop in</option>
              </select>
            </label>
            <label className="field">
              <span>Appears at (s)</span>
              <input type="text" value={textAt} onChange={(e) => setTextAt(e.target.value)} disabled={busy} />
            </label>
            <label className="field">
              <span>Duration (s)</span>
              <input type="number" step="0.5" value={textDuration} onChange={(e) => setTextDuration(Number(e.target.value))} disabled={busy} />
            </label>
          </>
        )}

        {(effect === 'waveform' || effect === 'spectrum') && (
          <label className="field">
            <span>Position</span>
            <select value={visPosition} onChange={(e) => setVisPosition(e.target.value as VisPosition)} disabled={busy}>
              <option value="top">Top</option>
              <option value="center">Center</option>
              <option value="bottom">Bottom</option>
            </select>
          </label>
        )}
        {effect === 'waveform' && (
          <label className="field">
            <span>Style</span>
            <select value={waveStyle} onChange={(e) => setWaveStyle(e.target.value as WaveStyle)} disabled={busy}>
              <option value="line">Line</option>
              <option value="mirror">Mirror</option>
              <option value="filled">Filled</option>
            </select>
          </label>
        )}
        {effect === 'spectrum' && (
          <label className="field">
            <span>Color mode</span>
            <select value={spectrumMode} onChange={(e) => setSpectrumMode(e.target.value as SpectrumColorMode)} disabled={busy}>
              <option value="solid">Solid</option>
              <option value="gradient">Gradient</option>
              <option value="rainbow">Rainbow</option>
            </select>
          </label>
        )}
        {effect === 'circular_vis' && (
          <label className="field">
            <span>Radius (px)</span>
            <input type="number" min={40} max={500} value={circleRadius} onChange={(e) => setCircleRadius(Number(e.target.value))} disabled={busy} />
          </label>
        )}

        {(effect === 'auto_reframe' || effect === 'floating_crop') && (
          <label className="field">
            <span>Target aspect</span>
            <select value={targetAr} onChange={(e) => setTargetAr(e.target.value as TargetAspect)} disabled={busy}>
              <option value="9:16">9:16 (Reels/Shorts)</option>
              <option value="1:1">1:1 (Square)</option>
              <option value="4:5">4:5 (Portrait)</option>
              <option value="4:3">4:3 (Classic)</option>
            </select>
          </label>
        )}
        {effect === 'auto_reframe' && (
          <label className="field">
            <span>Mode</span>
            <select value={reframeMode} onChange={(e) => setReframeMode(e.target.value as ReframeMode)} disabled={busy}>
              <option value="center">Center crop</option>
              <option value="rule_of_thirds">Rule of thirds</option>
              <option value="follow_motion">Gentle pan</option>
            </select>
          </label>
        )}

        {effect === 'duotone' && (
          <label className="field">
            <span>Preset</span>
            <select value={duotonePreset} onChange={(e) => setDuotonePreset(e.target.value as DuotonePreset)} disabled={busy}>
              {listDuotonePresets().map((p) => (
                <option key={p} value={p}>
                  {p.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </label>
        )}

        {effect === 'color_wash' && (
          <>
            <label className="field">
              <span>Color</span>
              <input type="color" value={washColor} onChange={(e) => setWashColor(e.target.value)} disabled={busy} />
            </label>
            <label className="field">
              <span>Opacity (0-1)</span>
              <input type="number" step="0.05" min={0} max={1} value={washOpacity} onChange={(e) => setWashOpacity(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Blend mode</span>
              <select value={washBlend} onChange={(e) => setWashBlend(e.target.value as BlendMode)} disabled={busy}>
                <option value="overlay">Overlay</option>
                <option value="multiply">Multiply</option>
                <option value="screen">Screen</option>
                <option value="add">Add</option>
              </select>
            </label>
          </>
        )}

        {effect === 'halftone' && (
          <label className="field">
            <span>Dot size (px)</span>
            <input type="number" min={2} max={30} value={dotSize} onChange={(e) => setDotSize(Number(e.target.value))} disabled={busy} />
          </label>
        )}

        {effect === 'letterbox' && (
          <label className="field">
            <span>Ratio</span>
            <select value={letterboxRatio} onChange={(e) => setLetterboxRatio(e.target.value as AspectRatioPreset)} disabled={busy}>
              <option value="2.39:1">2.39:1</option>
              <option value="2.35:1">2.35:1</option>
              <option value="2.00:1">2.00:1</option>
              <option value="1.85:1">1.85:1</option>
              <option value="16:9">16:9</option>
            </select>
          </label>
        )}

        {effect === 'aspect_convert' && (
          <>
            <label className="field">
              <span>Target</span>
              <select value={aspectTarget} onChange={(e) => setAspectTarget(e.target.value as typeof aspectTarget)} disabled={busy}>
                <option value="9:16">9:16</option>
                <option value="1:1">1:1</option>
                <option value="4:5">4:5</option>
                <option value="16:9">16:9</option>
                <option value="4:3">4:3</option>
              </select>
            </label>
            <label className="field">
              <span>Fill mode</span>
              <select value={fillMode} onChange={(e) => setFillMode(e.target.value as FillMode)} disabled={busy}>
                <option value="blur_pad">Blurred padding</option>
                <option value="crop">Crop</option>
                <option value="pad">Black padding</option>
              </select>
            </label>
          </>
        )}

        {(effect === 'neon_glow' || effect === 'edge_outline') && (
          <label className="field">
            <span>Color</span>
            <select value={neonColor} onChange={(e) => setNeonColor(e.target.value as NeonColor)} disabled={busy}>
              <option value="cyan">Cyan</option>
              <option value="magenta">Magenta</option>
              <option value="green">Green</option>
              <option value="yellow">Yellow</option>
              <option value="orange">Orange</option>
              <option value="pink">Pink</option>
              <option value="white">White</option>
              <option value="blue">Blue</option>
              {effect === 'neon_glow' && <option value="rainbow">Rainbow</option>}
            </select>
          </label>
        )}
        {effect === 'neon_glow' && (
          <>
            <label className="field">
              <span>Intensity (0-1)</span>
              <input type="number" step="0.05" min={0} max={1} value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Glow blur (px)</span>
              <input type="number" min={2} max={40} value={neonBlur} onChange={(e) => setNeonBlur(Number(e.target.value))} disabled={busy} />
            </label>
          </>
        )}
        {effect === 'edge_outline' && (
          <label className="field">
            <span>Style</span>
            <select value={outlineStyle} onChange={(e) => setOutlineStyle(e.target.value as OutlineStyle)} disabled={busy}>
              <option value="neon">Neon</option>
              <option value="sketch">Sketch</option>
              <option value="emboss">Emboss</option>
              <option value="comic">Comic</option>
            </select>
          </label>
        )}

        {effect === 'tilt_shift' && (
          <>
            <label className="field">
              <span>Focus center (0-1)</span>
              <input type="number" step="0.05" min={0} max={1} value={tiltFocus} onChange={(e) => setTiltFocus(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Blur strength</span>
              <input type="number" min={2} max={40} value={tiltBlur} onChange={(e) => setTiltBlur(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Speed (timelapse if &gt;1)</span>
              <input type="number" step="0.5" min={0.5} max={8} value={tiltSpeed} onChange={(e) => setTiltSpeed(Number(e.target.value))} disabled={busy} />
            </label>
          </>
        )}

        {effect === 'mirror' && (
          <label className="field">
            <span>Mode</span>
            <select value={mirrorMode} onChange={(e) => setMirrorMode(e.target.value as MirrorMode)} disabled={busy}>
              <option value="horizontal">Horizontal</option>
              <option value="vertical">Vertical</option>
              <option value="quad">Quad</option>
              <option value="diagonal_lr">Diagonal (left-right)</option>
              <option value="diagonal_rl">Diagonal (right-left)</option>
            </select>
          </label>
        )}

        {effect === 'kaleidoscope' && (
          <label className="toggle-inline">
            <input type="checkbox" checked={kaleidoRotate} onChange={(e) => setKaleidoRotate(e.target.checked)} disabled={busy} />
            Rotate over time
          </label>
        )}

        {effect === 'rack_focus' && (
          <>
            <label className="field">
              <span>From</span>
              <select value={rackFrom} onChange={(e) => setRackFrom(e.target.value as FocusPosition)} disabled={busy}>
                <option value="background">Background</option>
                <option value="foreground">Foreground</option>
                <option value="center">Center</option>
              </select>
            </label>
            <label className="field">
              <span>To</span>
              <select value={rackTo} onChange={(e) => setRackTo(e.target.value as FocusPosition)} disabled={busy}>
                <option value="foreground">Foreground</option>
                <option value="background">Background</option>
                <option value="center">Center</option>
              </select>
            </label>
            <label className="field">
              <span>Rack at (s)</span>
              <input type="number" step="0.1" value={rackAt} onChange={(e) => setRackAt(Number(e.target.value))} disabled={busy} />
            </label>
          </>
        )}

        {effect === 'lower_third' && (
          <>
            <label className="field">
              <span>Name</span>
              <input type="text" value={lowerName} onChange={(e) => setLowerName(e.target.value)} disabled={busy} />
            </label>
            <label className="field">
              <span>Title</span>
              <input type="text" value={lowerTitle} onChange={(e) => setLowerTitle(e.target.value)} disabled={busy} />
            </label>
          </>
        )}

        {effect === 'cta_overlay' && (
          <>
            <label className="field">
              <span>Text</span>
              <input type="text" value={ctaText} onChange={(e) => setCtaText(e.target.value)} disabled={busy} />
            </label>
            <label className="field">
              <span>Style</span>
              <select value={ctaStyle} onChange={(e) => setCtaStyle(e.target.value as CtaStyle)} disabled={busy}>
                <option value="bounce">Bounce</option>
                <option value="pulse">Pulse</option>
                <option value="slide">Slide</option>
              </select>
            </label>
            <label className="field">
              <span>Position</span>
              <select value={ctaPosition} onChange={(e) => setCtaPosition(e.target.value as CtaPosition)} disabled={busy}>
                <option value="top">Top</option>
                <option value="center">Center</option>
                <option value="bottom">Bottom</option>
              </select>
            </label>
          </>
        )}

        {effect === 'countdown' && (
          <label className="field">
            <span>Count from</span>
            <input type="number" min={2} max={10} value={countdownFrom} onChange={(e) => setCountdownFrom(Number(e.target.value))} disabled={busy} />
          </label>
        )}

        {(effect === 'parallax_pan') && (
          <label className="field">
            <span>Direction</span>
            <select value={parallaxDirection} onChange={(e) => setParallaxDirection(e.target.value as PanDirection)} disabled={busy}>
              <option value="right">Right</option>
              <option value="left">Left</option>
            </select>
          </label>
        )}

        {effect === 'ken_burns' && (
          <>
            <label className="uploader small">
              <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} disabled={busy} />
              <span>{imageFile ? imageFile.name : 'Click to choose an image'}</span>
            </label>
            <label className="field">
              <span>Duration (s)</span>
              <input type="number" step="0.5" value={kbDuration} onChange={(e) => setKbDuration(Number(e.target.value))} disabled={busy} />
            </label>
            <label className="field">
              <span>Direction</span>
              <select value={kbDirection} onChange={(e) => setKbDirection(e.target.value as KenBurnsDirection)} disabled={busy}>
                <option value="zoom_in">Zoom in</option>
                <option value="zoom_out">Zoom out</option>
                <option value="pan_left">Pan left</option>
                <option value="pan_right">Pan right</option>
                <option value="pan_up">Pan up</option>
                <option value="diagonal">Diagonal</option>
              </select>
            </label>
            <label className="field">
              <span>Color grade</span>
              <select value={kbGrade} onChange={(e) => setKbGrade(e.target.value as KenBurnsGrade)} disabled={busy}>
                <option value="cinematic">Cinematic</option>
                <option value="warm">Warm</option>
                <option value="noir">Noir</option>
                <option value="golden">Golden</option>
                <option value="none">None</option>
              </select>
            </label>
          </>
        )}
      </div>

      <div className="actions">
        <button onClick={run} disabled={busy || !canRun}>
          {busy ? 'Processing…' : 'Apply Effect'}
        </button>
        {busy && (
          <button type="button" className="btn btn-secondary" onClick={handleCancel}>
            Cancel
          </button>
        )}
      </div>

      {!busy && effect !== 'ken_burns' && (
        <p className="hint">
          Software video encoding runs entirely in your browser, so longer clips and multi-pass effects (like Speed
          Ramp) can take a while. Trim to a short highlight first to speed things up.
        </p>
      )}

      {busy && <p className="log">{log}</p>}
      {error && <p className="error">{error}</p>}

      {resultUrl && (
        <div className="export-result">
          <video src={resultUrl} controls className="preview" />
          <a href={resultUrl} download="viral-effect.mp4">
            Download result
          </a>
        </div>
      )}
    </div>
  )
}
