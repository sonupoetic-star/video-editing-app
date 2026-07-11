# Reelcraft

A browser-based video editor built with React, Vite, and [ffmpeg.wasm](https://ffmpegwasm.netlify.app/) — trim clips, add live draggable text, mix in a separate audio track, grade colors, and apply ~45 viral Reels/Shorts effects, all processed locally with nothing uploaded anywhere.

**🔗 Live app: [sonupoetic-star.github.io/video-editing-app](https://sonupoetic-star.github.io/video-editing-app/)**

## Features

### Core editor
- Upload a local video file and preview it on a live **Stage**
- Trim the video to a start/end range
- Live-preview basic filters: brightness, contrast, saturation, blur, grayscale, sepia, invert
- Sidebar navigation (Filters / Text / Audio / Effects), Canva-style

### Text tool
- Add multiple text layers, **drag directly on the video preview** to position them
- 4 bundled fonts (Inter, Playfair Display, Bebas Neue, Roboto Mono), any color, bold, background box
- Entrance animations: fade in, slide up, pop in, typewriter
- Baked into the exported video via ffmpeg `drawtext`

### Audio tool
- Upload a separate audio track and **replace or mix** it with the video's own audio
- Volume boost/reduce, fade in/out, and a volume automation envelope (e.g. duck music under a voiceover)

### Viral effects (~45, grouped, with live-rendered GIF previews)
- **Motion & Speed** — Speed Ramp, Freeze Frame + Zoom, Zoom Blur Burst, Bass Pulse, Tilt-Shift Miniature, Parallax Pan/Zoom, Rack Focus, Focus Pull Reveal
- **Cuts & Rhythm** — Beat Drop Cut (with screen shake), Strobe, Film Flicker, Remove Silence (auto jump-cut)
- **Look & Grade** — Glitch Transition, Color Grade (12 cinematic presets), Light Leak, VHS, 8mm Film, CRT Monitor, Duotone, Color Wash, Halftone, Neon Glow, Edge Outline, Auto White Balance, Letterbox
- **Mosaic** — Pixelate, Mosaic Reveal, Mirror, Kaleidoscope
- **Loop & Reverse** — Reverse, Boomerang, Echo Trail, Seamless Loop
- **Text & Overlays** — animated Text Overlay, Lower Third, Call to Action, Countdown
- **Audio Visualizer** — Waveform, Spectrum Bars, Circular Visualizer
- **Reframe** — Auto Reframe to 9:16/1:1/4:5/4:3, Floating Crop, Aspect Ratio Convert (with blurred-background padding)
- **Stills** — Ken Burns pan/zoom on a photo with cinematic color grading

All effects run entirely in the browser via ffmpeg.wasm's virtual filesystem — no server, no upload. Effect thumbnails are real GIFs, pre-rendered from each effect's actual filter graph (see `scripts/generate-thumbnails.mjs`).

### Not yet included
A few effects from the source scripts are multi-clip **transitions**, or need capabilities this app doesn't have:
- **Needs a multi-clip timeline** (uploading and arranging 2+ videos): chroma key compositing, film burn, whip pan, spin/flip, split-screen, datamosh, luma fade, carousel swipe, smash cut, zoom-blur transition, J/L-cut, color match (reference clip).
- **Needs new tech this app doesn't have**: subject/face blur (needs an ML detection model), animated captions (needs speech-to-text), auto beat detection (needs real audio beat analysis, not just manual timestamps).

## Getting Started

1. Clone the repository:
   ```
   git clone https://github.com/sonupoetic-star/video-editing-app.git
   ```
2. Navigate into the project folder:
   ```
   cd video-editing-app
   ```
3. Install dependencies:
   ```
   npm install
   ```
4. Start the dev server:
   ```
   npm run dev
   ```
5. Open the printed local URL, upload a video, and use the sidebar to add text, mix audio, adjust filters, trim, or apply viral effects.

### Deploying

```
npm run deploy
```

Builds the app and publishes `dist/` to the `gh-pages` branch (see `vite.config.ts`'s `base` if you fork this under a different repo name).

## Tech Stack

- [React](https://react.dev/) + [Vite](https://vite.dev/) + TypeScript
- [ffmpeg.wasm](https://ffmpegwasm.netlify.app/) for in-browser video processing (all trims, filters, text, audio mixing, and effects are baked into the exported file via ffmpeg filtergraphs)
- [Inter](https://fonts.google.com/specimen/Inter), [Playfair Display](https://fonts.google.com/specimen/Playfair+Display), [Bebas Neue](https://fonts.google.com/specimen/Bebas+Neue), [Roboto Mono](https://fonts.google.com/specimen/Roboto+Mono) (all SIL Open Font License) bundled locally, used both for the UI and for `drawtext` rendering inside exported videos
- [GitHub Pages](https://pages.github.com/) for hosting (fully static — the app has no backend)
