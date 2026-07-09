interface VideoUploaderProps {
  onSelect: (file: File) => void
}

export function VideoUploader({ onSelect }: VideoUploaderProps) {
  return (
    <label className="uploader">
      <input
        type="file"
        accept="video/*"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onSelect(file)
        }}
      />
      <span>Click to choose a video file</span>
    </label>
  )
}
