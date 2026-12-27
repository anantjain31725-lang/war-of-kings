import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const presets = {
  low: { resolution: 0.8, shadows: 'low' },
  medium: { resolution: 1.1, shadows: 'medium' },
  high: { resolution: 1.5, shadows: 'high' },
} as const
export type Quality = keyof typeof presets
export type PieceStyle = 'living' | 'hybrid' | 'classic'
export type BoardView = 'auto' | '3d' | '2d'
export interface Options {
  graphics: Quality | 'custom'
  resolution: number
  shadows: Quality
  master: number
  music: number
  combat: number
  ambient: number
  muted: boolean
  cinematics: boolean
  extendedCombat: boolean
  speed: number
  hints: boolean
  coordinates: boolean
  autoRotate: boolean
  reduced: boolean
  fast: boolean
  pieceStyle: PieceStyle
  boardView: BoardView
  showMinimap: boolean
  showHoverName: boolean
}
export const defaults: Options = {
  graphics: 'medium', ...presets.medium, master: .68, music: .4, combat: .8, ambient: .32, muted: false,
  cinematics: true, extendedCombat: false, speed: 1, hints: true, coordinates: true, autoRotate: false,
  reduced: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  fast: false,
  pieceStyle: 'hybrid',
  boardView: 'auto',
  showMinimap: false,
  showHoverName: true,
}
export const useOptions = create<Options & { update: (settings: Partial<Options>) => void }>()(
  persist(set => ({ ...defaults, update: settings => set(settings) }), {
    name: 'kings.preferences.v1',
    version: 1,
    migrate: (stored) => {
      const saved = stored as Partial<Omit<Options, 'pieceStyle'>> & { pieceStyle?: PieceStyle | 'cinematic' }
      return { ...saved, pieceStyle: saved.pieceStyle === 'cinematic' ? 'hybrid' : saved.pieceStyle ?? defaults.pieceStyle }
    },
  })
)
