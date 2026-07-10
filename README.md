# Reelcraft

A browser-based video editor built with React, Vite, and [ffmpeg.wasm](https://ffmpegwasm.netlify.app/) — trim clips, grade colors, and apply viral Reels/Shorts effects, all processed locally with nothing uploaded anywhere.

## Features

### Core editor
- Upload a local video file and preview it instantly
- Trim the video to a start/end range
- Live-preview basic filters: brightness, contrast, saturation, blur, grayscale, sepia, invert
- Export the trimmed + edited video as an MP4

### Viral effects
- **Motion & Speed** — Speed Ramp, Freeze Frame + Zoom, Zoom Blur Burst, Bass Pulse
- **Cuts & Rhythm** — Beat Drop Cut (with screen shake), Strobe, Film Flicker
- **Look & Grade** — Glitch Transition, Color Grade (12 cinematic presets), Light Leak, VHS, 8mm Film, CRT Monitor
- **Mosaic** — Pixelate, Mosaic Reveal
- **Loop & Reverse** — Reverse, Boomerang, Echo Trail, Seamless Loop
- **Text** — animated Text Overlay (slide up, fade up, typewriter, word pop, cinematic, drop in)
- **Audio Visualizer** — Waveform, Spectrum Bars, Circular Visualizer
- **Reframe** — Auto Reframe to 9:16/1:1/4:5/4:3, Floating Crop
- **Stills** — Ken Burns pan/zoom on a photo with cinematic color grading

All effects run entirely in the browser via ffmpeg.wasm's virtual filesystem — no server, no upload.

### Not yet included
A few effects from the source scripts are multi-clip **transitions** (chroma key compositing, film burn, whip pan, spin/flip, split-screen, datamosh, luma fade, carousel swipe, smash cut, zoom-blur transition). These need a multi-clip timeline (uploading and arranging 2+ videos), which this app doesn't have yet — a natural next feature.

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
5. Open the printed local URL, upload a video, adjust effects/trim, and click **Export video** — or pick a viral effect from the dropdown and click **Apply Effect**.

## Tech Stack

- [React](https://react.dev/) + [Vite](https://vite.dev/) + TypeScript
- [ffmpeg.wasm](https://ffmpegwasm.netlify.app/) for in-browser video processing (all trims, filters, and effects are baked into the exported file via ffmpeg filtergraphs)
- [Inter](https://fonts.google.com/specimen/Inter) (SIL Open Font License) bundled locally, used both for the UI and for `drawtext` rendering inside exported videos
