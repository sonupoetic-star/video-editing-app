// One-off script: renders a short preview GIF per viral effect using native
// ffmpeg (NOT ffmpeg.wasm) against a tiny sample clip, for the effect picker's
// thumbnails. Filter strings mirror src/reel/*.ts (same libavfilter, so the
// same syntax works identically outside the browser).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FFMPEG = 'C:\\Users\\Anil Arora\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-8.1.2-full_build\\bin\\ffmpeg.exe'
const SAMPLE = path.join(__dirname, 'assets', 'sample.mp4')
const SAMPLE_AUDIO = path.join(__dirname, 'assets', 'sample_audio.mp4')
const OUT_DIR = path.join(__dirname, '..', 'public', 'thumbs')
const TMP_DIR = path.join(__dirname, 'assets', 'tmp')
// This native ffmpeg build's freetype can't parse our bundled woff (falls
// back to a fontconfig family lookup that fails), so use a real system TTF
// for thumbnail rendering only - the shipped app uses the woff in-browser
// where it works fine. A path relative to cwd (scripts/) avoids the
// drive-letter colon, which the filtergraph parser treats as an option
// separator even when quoted.
const FONT = path.relative(__dirname, 'C:\\Windows\\Fonts\\arialbd.ttf').replace(/\\/g, '/')

const W = 270
const H = 480
const DUR = 2

mkdirSync(OUT_DIR, { recursive: true })
mkdirSync(TMP_DIR, { recursive: true })

function run(args) {
  execFileSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', ...args], {
    stdio: 'inherit',
    cwd: __dirname,
    env: { ...process.env, FONTCONFIG_PATH: path.join(__dirname, 'assets') },
  })
}

function toGif(id, mp4Path) {
  const gifPath = path.join(OUT_DIR, `${id}.gif`)
  run(['-i', mp4Path, '-vf', 'fps=10,scale=180:-2:flags=lanczos', '-loop', '0', gifPath])
}

/**
 * kind: 'vf' | 'filter_complex'
 * needsAudio: use the audio-enabled sample as input
 */
const EFFECTS = [
  { id: 'speed_ramp', kind: 'vf', filter: () => `setpts=0.4*PTS` },
  { id: 'freeze_zoom', kind: 'vf', filter: () => `zoompan=z='min(zoom+0.0015,1.3)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${Math.round(DUR * 24)}:s=${W}x${H}:fps=24` },
  { id: 'zoom_blur', kind: 'filter_complex', filter: () => `[0:v]split=2[orig][blur];[blur]boxblur=8:4[blurred];[orig][blurred]blend=all_expr='A*0.5+B*0.5'` },
  { id: 'bass_pulse', kind: 'vf', filter: () => `zoompan=z='1.04+0.04*abs(sin(2*on/12))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${Math.round(DUR * 24)}:s=${W}x${H}:fps=24` },
  { id: 'tilt_shift', kind: 'filter_complex', filter: () => `[0:v]split=2[sharp][blur_in];[blur_in]boxblur=14:7[blurred];[sharp][blurred]blend=all_expr='if(between(Y,180,300),A,A*(1-min(1,max(0,abs(Y-240)-60)/240))+B*min(1,max(0,abs(Y-240)-60)/240))'[tilt];[tilt]eq=saturation=1.4,vignette=PI/4` },
  { id: 'parallax_pan', kind: 'vf', filter: () => `scale=${Math.round(W * 1.15)}:${Math.round(H * 1.15)}:flags=lanczos,crop=${W}:${H}:'${Math.round((W * 1.15 - W) / 2)}+8*t':'${Math.round((H * 1.15 - H) / 2)}'` },
  { id: 'parallax_zoom', kind: 'vf', filter: () => `zoompan=z='min(zoom+0.0025,1.1)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${Math.round(DUR * 24)}:s=${W}x${H}:fps=24` },
  { id: 'rack_focus', kind: 'filter_complex', filter: () => `[0:v]split=2[orig][to_blur];[to_blur]boxblur=16:8[blurred];[orig][blurred]blend=all_expr='between(Y\\,0\\,220)*A+between(Y\\,220\\,480)*B'` },
  { id: 'focus_pull_reveal', kind: 'filter_complex', filter: () => `[0:v]split=2[orig][blr];[blr]boxblur=20:10[blurred];[orig][blurred]blend=all_expr='A*0.5+B*0.5'` },

  { id: 'beat_drop', kind: 'vf', filter: () => `drawbox=x=0:y=0:w=${W}:h=${H}:color=white@0.9:t=fill:enable='between(t,0.9,1.0)'` },
  { id: 'strobe', kind: 'vf', filter: () => `drawbox=x=0:y=0:w=${W}:h=${H}:color=white@0.9:t=fill:enable='lt(mod(t\\,0.25)\\,0.1)'` },
  { id: 'flicker', kind: 'vf', filter: () => `eq=brightness='0.15*sin(20*t)'` },

  { id: 'glitch', kind: 'vf', filter: () => `geq=r='r(X+8,Y)':g='g(X,Y)':b='b(X-8,Y)'` },
  { id: 'color_grade', kind: 'vf', filter: () => `curves=r='0/0 0.25/0.28 0.75/0.82 1/1':g='0/0 0.5/0.48 1/0.96':b='0/0.04 0.5/0.44 1/0.88',eq=contrast=1.08:saturation=1.1` },
  { id: 'light_leak', kind: 'vf', filter: () => `geq=r='clip(r(X,Y)+80*(1-X/${W}),0,255)':g='clip(g(X,Y)+50*(1-X/${W}),0,255)':b='clip(b(X,Y)+15*(1-X/${W}),0,255)'` },
  { id: 'vhs', kind: 'vf', filter: () => `geq=r='r(X+4,Y)':g='g(X,Y)':b='b(X-4,Y)',noise=alls=10:allf=t+u` },
  { id: 'film_8mm', kind: 'vf', filter: () => `curves=r='0/0.04 0.5/0.58 1/0.98':g='0/0.02 0.5/0.50 1/0.93':b='0/0 0.5/0.42 1/0.80',noise=alls=14:allf=t,vignette=PI/4` },
  { id: 'crt', kind: 'vf', filter: () => `geq=r='r(X,Y)*(1-0.25*mod(Y,2))':g='g(X,Y)*(1-0.25*mod(Y,2))':b='b(X,Y)*(1-0.25*mod(Y,2))'` },
  { id: 'duotone', kind: 'vf', filter: () => `geq=r='clip(25+((0.299*r(X,Y)+0.587*g(X,Y)+0.114*b(X,Y))/255)*(30-25),0,255)':g='clip(20+((0.299*r(X,Y)+0.587*g(X,Y)+0.114*b(X,Y))/255)*(215-20),0,255)':b='clip(20+((0.299*r(X,Y)+0.587*g(X,Y)+0.114*b(X,Y))/255)*(96-20),0,255)'` },
  { id: 'color_wash', kind: 'vf', filter: () => `geq=r='clip(r(X,Y)*0.65+80*0.35,0,255)':g='clip(g(X,Y)*0.65+0*0.35,0,255)':b='clip(b(X,Y)*0.65+180*0.35,0,255)'` },
  { id: 'halftone', kind: 'vf', filter: () => `geq=r='r(X-mod(X,6)+3,Y-mod(Y,6)+3)*if(lt(sqrt((mod(X,6)-3)^2+(mod(Y,6)-3)^2)\\,((0.299*r(X-mod(X,6)+3,Y-mod(Y,6)+3)+0.587*g(X-mod(X,6)+3,Y-mod(Y,6)+3)+0.114*b(X-mod(X,6)+3,Y-mod(Y,6)+3))/255)*3)\\,1\\,0)':g='g(X-mod(X,6)+3,Y-mod(Y,6)+3)*if(lt(sqrt((mod(X,6)-3)^2+(mod(Y,6)-3)^2)\\,((0.299*r(X-mod(X,6)+3,Y-mod(Y,6)+3)+0.587*g(X-mod(X,6)+3,Y-mod(Y,6)+3)+0.114*b(X-mod(X,6)+3,Y-mod(Y,6)+3))/255)*3)\\,1\\,0)':b='b(X-mod(X,6)+3,Y-mod(Y,6)+3)*if(lt(sqrt((mod(X,6)-3)^2+(mod(Y,6)-3)^2)\\,((0.299*r(X-mod(X,6)+3,Y-mod(Y,6)+3)+0.587*g(X-mod(X,6)+3,Y-mod(Y,6)+3)+0.114*b(X-mod(X,6)+3,Y-mod(Y,6)+3))/255)*3)\\,1\\,0)'` },
  { id: 'neon_glow', kind: 'filter_complex', filter: () => `[0:v]split=2[orig][edge_src];[edge_src]edgedetect=low=0.04:high=0.12[edges];[edges]geq=r='r(X,Y)*0/128':g='g(X,Y)*255/128':b='b(X,Y)*255/128'[colored];[colored]boxblur=10:5[glow];[orig]geq=r='r(X,Y)*0.5':g='g(X,Y)*0.5':b='b(X,Y)*0.5'[dark];[dark][glow]blend=all_expr='A+B*0.8'` },
  { id: 'edge_outline', kind: 'vf', filter: () => `edgedetect=low=0.03:high=0.1:mode=colormix,negate,hue=s=0,eq=contrast=1.5` },
  { id: 'auto_white_balance', kind: 'vf', filter: () => `eq=contrast=1.05:saturation=1.05` },
  { id: 'letterbox', kind: 'vf', filter: () => `crop=${W}:${Math.round(W / 2.35)}:0:${Math.round((H - W / 2.35) / 2)},pad=${W}:${H}:0:${Math.round((H - W / 2.35) / 2)}:black` },

  { id: 'pixelate', kind: 'filter_complex', filter: () => `[0:v]scale=27:48:flags=neighbor,scale=${W}:${H}:flags=neighbor` },
  { id: 'mosaic_reveal', kind: 'filter_complex', filter: () => `[0:v]scale=54:96:flags=neighbor,scale=${W}:${H}:flags=neighbor` },
  { id: 'mirror', kind: 'filter_complex', filter: () => `[0:v]crop=${W / 2}:${H}:0:0[l];[l]hflip[r];[l][r]hstack=inputs=2` },
  { id: 'kaleidoscope', kind: 'filter_complex', filter: () => { const qs = 68; const cs = qs * 2; return `[0:v]crop=${cs}:${cs}:(iw-${cs})/2:(ih-${cs})/2[src];[src]crop=${qs}:${qs}:0:0,split=4[tl0][tl1][tl2][tl3];[tl1]hflip[tr];[tl2]vflip[bl];[tl3]hflip,vflip[br];[tl0][tr]hstack=inputs=2[top];[bl][br]hstack=inputs=2[bot];[top][bot]vstack=inputs=2[quad];[quad]scale=${W}:${H}:flags=lanczos` } },

  { id: 'reverse', kind: 'vf', filter: () => `reverse` },
  { id: 'boomerang', kind: 'vf', filter: () => `reverse,setpts=0.6*PTS` },
  { id: 'echo_trail', kind: 'vf', filter: () => `tmix=frames=5:weights='1 0.8 0.6 0.4 0.2'` },
  { id: 'seamless_loop', kind: 'vf', filter: () => `null` },

  { id: 'text_overlay', kind: 'vf', filter: () => `drawtext=text='VIRAL TEXT':fontfile='${FONT.replace(/\\/g, '/')}':fontsize=32:fontcolor=white:x=(w-text_w)/2:y=h-100:borderw=3:bordercolor=black@0.7` },
  { id: 'lower_third', kind: 'vf', filter: () => `drawbox=x=14:y=370:w=6:h=50:color=0xFF4444@1:t=fill,drawtext=text='Your Name':fontfile='${FONT.replace(/\\/g, '/')}':fontsize=26:fontcolor=white:x=26:y=376:borderw=2:bordercolor=black@0.7` },
  { id: 'cta_overlay', kind: 'vf', filter: () => `drawtext=text='Follow for more':fontfile='${FONT.replace(/\\/g, '/')}':fontsize=26:fontcolor=white:x=(w-text_w)/2:y=h-70:borderw=3:bordercolor=black@0.8` },
  { id: 'countdown', kind: 'vf', filter: () => `drawtext=text='3':fontfile='${FONT.replace(/\\/g, '/')}':fontsize=120:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2:borderw=5:bordercolor=black@0.8` },

  { id: 'waveform', kind: 'filter_complex', needsAudio: true, filter: () => `[0:a]showwaves=s=${W}x160:mode=cline:rate=24:colors=white:scale=sqrt[wave];[wave]format=rgba,colorchannelmixer=aa=0.85[wave_a];[0:v][wave_a]overlay=0:${H - 160}:format=auto` },
  { id: 'spectrum', kind: 'filter_complex', needsAudio: true, filter: () => `[0:a]showspectrum=s=${W}x160:color=intensity:scale=sqrt:fscale=log:fps=24[spec];[spec]format=rgba,colorchannelmixer=aa=0.8[spec_a];[0:v][spec_a]overlay=0:${H - 160}:format=auto` },
  { id: 'circular_vis', kind: 'filter_complex', needsAudio: true, filter: () => `[0:a]avectorscope=s=160x160:zoom=1.3:rc=200:gc=200:bc=200:rf=50:gf=50:bf=50:draw=line[scope];[scope]format=rgba,colorchannelmixer=aa=0.75[scope_a];[0:v][scope_a]overlay=${(W - 160) / 2}:${(H - 160) / 2}:format=auto` },

  { id: 'auto_reframe', kind: 'vf', filter: () => `crop=${Math.round(H * 9 / 16)}:${H}:'(iw-${Math.round(H * 9 / 16)})/2':0,scale=${W}:${H}` },
  { id: 'floating_crop', kind: 'vf', filter: () => `crop=${Math.round(W * 0.8)}:${H}:'${Math.round(W * 0.1)}+10*sin(2*PI*0.3*t)':0,scale=${W}:${H}` },
  { id: 'aspect_convert', kind: 'filter_complex', filter: () => `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=20:8[bg];[0:v]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2` },

  { id: 'ken_burns', kind: 'vf', filter: () => `zoompan=z='min(zoom+0.001,1.3)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${Math.round(DUR * 24)}:s=${W}x${H}:fps=24,vignette=PI/4` },
]

const onlyIds = process.argv.slice(2)
const toRun = onlyIds.length ? EFFECTS.filter((e) => onlyIds.includes(e.id)) : EFFECTS

let ok = 0
let fail = 0
for (const eff of toRun) {
  const src = eff.needsAudio ? SAMPLE_AUDIO : SAMPLE
  const tmpMp4 = path.join(TMP_DIR, `${eff.id}.mp4`)
  try {
    const filterStr = eff.filter()
    const args = ['-i', src]
    if (eff.kind === 'filter_complex') {
      args.push('-filter_complex', filterStr)
    } else {
      args.push('-vf', filterStr)
    }
    args.push('-t', String(DUR), '-an', '-r', '24', '-pix_fmt', 'yuv420p', tmpMp4)
    run(args)
    toGif(eff.id, tmpMp4)
    ok++
    console.log(`OK   ${eff.id}`)
  } catch (err) {
    fail++
    console.log(`FAIL ${eff.id}: ${err.message.split('\n')[0]}`)
  }
}

console.log(`\n${ok} ok, ${fail} failed`)
