# Video Editing App

A browser-based video editor built with React, Vite, and [ffmpeg.wasm](https://ffmpegwasm.netlify.app/).

## Features

- Upload a local video file and preview it instantly
- Trim the video to a start/end range
- Apply visual effects with live preview: brightness, contrast, saturation, blur, grayscale, sepia, invert
- Export the trimmed + edited video and download it as an MP4 (processed entirely in the browser via ffmpeg.wasm)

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
5. Open the printed local URL, upload a video, adjust effects/trim, and click **Export video**.

## Tech Stack

- [React](https://react.dev/) + [Vite](https://vite.dev/) + TypeScript
- [ffmpeg.wasm](https://ffmpegwasm.netlify.app/) for in-browser video processing (trim + filters baked into the exported file)
