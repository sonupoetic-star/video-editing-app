export type ViralEffect =
  | 'speed_ramp' | 'beat_drop' | 'freeze_zoom' | 'glitch' | 'zoom_blur' | 'ken_burns'
  | 'color_grade' | 'light_leak' | 'vhs' | 'film_8mm' | 'crt'
  | 'pixelate' | 'mosaic_reveal'
  | 'reverse' | 'boomerang' | 'echo_trail' | 'seamless_loop'
  | 'strobe' | 'flicker'
  | 'text_overlay'
  | 'waveform' | 'spectrum' | 'circular_vis' | 'bass_pulse'
  | 'auto_reframe' | 'floating_crop'
  | 'duotone' | 'color_wash' | 'halftone'
  | 'letterbox' | 'aspect_convert'
  | 'neon_glow' | 'edge_outline'
  | 'tilt_shift'
  | 'mirror' | 'kaleidoscope'
  | 'rack_focus' | 'focus_pull_reveal'
  | 'lower_third' | 'cta_overlay' | 'countdown'
  | 'auto_white_balance'
  | 'parallax_pan' | 'parallax_zoom'
  | 'remove_silence'

export interface EffectMeta {
  id: ViralEffect
  label: string
  group: string
  /** Path to a looping preview GIF, if one has been generated. */
  thumb?: string
}

const t = (id: ViralEffect) => `/thumbs/${id}.gif`

export const EFFECT_REGISTRY: EffectMeta[] = [
  // Motion & Speed
  { id: 'speed_ramp', label: 'Speed Ramp', group: 'Motion & Speed', thumb: t('speed_ramp') },
  { id: 'freeze_zoom', label: 'Freeze Frame + Zoom', group: 'Motion & Speed', thumb: t('freeze_zoom') },
  { id: 'zoom_blur', label: 'Zoom Blur Burst', group: 'Motion & Speed', thumb: t('zoom_blur') },
  { id: 'bass_pulse', label: 'Bass Pulse', group: 'Motion & Speed', thumb: t('bass_pulse') },
  { id: 'tilt_shift', label: 'Tilt-Shift Miniature', group: 'Motion & Speed', thumb: t('tilt_shift') },
  { id: 'parallax_pan', label: 'Parallax Pan', group: 'Motion & Speed', thumb: t('parallax_pan') },
  { id: 'parallax_zoom', label: 'Parallax Zoom', group: 'Motion & Speed', thumb: t('parallax_zoom') },
  { id: 'rack_focus', label: 'Rack Focus', group: 'Motion & Speed', thumb: t('rack_focus') },
  { id: 'focus_pull_reveal', label: 'Focus Pull Reveal', group: 'Motion & Speed', thumb: t('focus_pull_reveal') },

  // Cuts & Rhythm
  { id: 'beat_drop', label: 'Beat Drop Cut', group: 'Cuts & Rhythm', thumb: t('beat_drop') },
  { id: 'strobe', label: 'Strobe', group: 'Cuts & Rhythm', thumb: t('strobe') },
  { id: 'flicker', label: 'Film Flicker', group: 'Cuts & Rhythm', thumb: t('flicker') },
  { id: 'remove_silence', label: 'Remove Silence', group: 'Cuts & Rhythm' },

  // Look & Grade
  { id: 'glitch', label: 'Glitch Transition', group: 'Look & Grade', thumb: t('glitch') },
  { id: 'color_grade', label: 'Color Grade', group: 'Look & Grade', thumb: t('color_grade') },
  { id: 'light_leak', label: 'Light Leak', group: 'Look & Grade', thumb: t('light_leak') },
  { id: 'vhs', label: 'VHS', group: 'Look & Grade', thumb: t('vhs') },
  { id: 'film_8mm', label: '8mm Film', group: 'Look & Grade', thumb: t('film_8mm') },
  { id: 'crt', label: 'CRT Monitor', group: 'Look & Grade', thumb: t('crt') },
  { id: 'duotone', label: 'Duotone', group: 'Look & Grade', thumb: t('duotone') },
  { id: 'color_wash', label: 'Color Wash', group: 'Look & Grade', thumb: t('color_wash') },
  { id: 'halftone', label: 'Halftone', group: 'Look & Grade', thumb: t('halftone') },
  { id: 'neon_glow', label: 'Neon Glow', group: 'Look & Grade', thumb: t('neon_glow') },
  { id: 'edge_outline', label: 'Edge Outline', group: 'Look & Grade', thumb: t('edge_outline') },
  { id: 'auto_white_balance', label: 'Auto White Balance', group: 'Look & Grade', thumb: t('auto_white_balance') },
  { id: 'letterbox', label: 'Letterbox', group: 'Look & Grade', thumb: t('letterbox') },

  // Mosaic
  { id: 'pixelate', label: 'Pixelate', group: 'Mosaic', thumb: t('pixelate') },
  { id: 'mosaic_reveal', label: 'Mosaic Reveal', group: 'Mosaic', thumb: t('mosaic_reveal') },
  { id: 'mirror', label: 'Mirror', group: 'Mosaic', thumb: t('mirror') },
  { id: 'kaleidoscope', label: 'Kaleidoscope', group: 'Mosaic', thumb: t('kaleidoscope') },

  // Loop & Reverse
  { id: 'reverse', label: 'Reverse', group: 'Loop & Reverse', thumb: t('reverse') },
  { id: 'boomerang', label: 'Boomerang', group: 'Loop & Reverse', thumb: t('boomerang') },
  { id: 'echo_trail', label: 'Echo Trail', group: 'Loop & Reverse', thumb: t('echo_trail') },
  { id: 'seamless_loop', label: 'Seamless Loop', group: 'Loop & Reverse', thumb: t('seamless_loop') },

  // Text & Overlays
  { id: 'text_overlay', label: 'Text Overlay', group: 'Text & Overlays', thumb: t('text_overlay') },
  { id: 'lower_third', label: 'Lower Third', group: 'Text & Overlays', thumb: t('lower_third') },
  { id: 'cta_overlay', label: 'Call to Action', group: 'Text & Overlays', thumb: t('cta_overlay') },
  { id: 'countdown', label: 'Countdown', group: 'Text & Overlays', thumb: t('countdown') },

  // Audio Visualizer
  { id: 'waveform', label: 'Waveform', group: 'Audio Visualizer', thumb: t('waveform') },
  { id: 'spectrum', label: 'Spectrum Bars', group: 'Audio Visualizer', thumb: t('spectrum') },
  { id: 'circular_vis', label: 'Circular Visualizer', group: 'Audio Visualizer', thumb: t('circular_vis') },

  // Reframe
  { id: 'auto_reframe', label: 'Auto Reframe (9:16)', group: 'Reframe', thumb: t('auto_reframe') },
  { id: 'floating_crop', label: 'Floating Crop', group: 'Reframe', thumb: t('floating_crop') },
  { id: 'aspect_convert', label: 'Aspect Ratio Convert', group: 'Reframe', thumb: t('aspect_convert') },

  // Stills
  { id: 'ken_burns', label: 'Ken Burns (still image)', group: 'Stills', thumb: t('ken_burns') },
]

export function groupedEffects(): { group: string; effects: EffectMeta[] }[] {
  const order: string[] = []
  const map = new Map<string, EffectMeta[]>()
  for (const e of EFFECT_REGISTRY) {
    if (!map.has(e.group)) {
      map.set(e.group, [])
      order.push(e.group)
    }
    map.get(e.group)!.push(e)
  }
  return order.map((group) => ({ group, effects: map.get(group)! }))
}
