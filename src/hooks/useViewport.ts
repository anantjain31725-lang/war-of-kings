import { useEffect, useState } from 'react'
import type { BoardView } from '../store/settings'

export interface ViewportState {
  width: number
  height: number
  isPortraitNarrow: boolean
  isCompactLandscape: boolean
  isMobile: boolean
  isCoarse: boolean
}

export function readViewport(): ViewportState {
  const width = typeof window !== 'undefined' ? window.innerWidth : 1440
  const height = typeof window !== 'undefined' ? window.innerHeight : 900
  const isCoarse = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(pointer: coarse)').matches
    : false
  const isPortraitNarrow = width < height && width <= 768
  const isCompactLandscape = width >= height && height <= 520 && width <= 1024
  return {
    width,
    height,
    isPortraitNarrow,
    isCompactLandscape,
    isMobile: isPortraitNarrow || isCompactLandscape,
    isCoarse,
  }
}

export function resolveBoardView(choice: BoardView, viewport: ViewportState) {
  return choice === 'auto' ? (viewport.isMobile ? '2d' : '3d') : choice
}

export function useViewport(): ViewportState {
  const [state, setState] = useState<ViewportState>(readViewport)
  useEffect(() => {
    const update = () => setState(readViewport())
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])
  return state
}
