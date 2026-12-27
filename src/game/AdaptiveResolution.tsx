import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'

export const adaptiveScales = [1, .86, .74, .64] as const

/** Sample only bursts of rendered frames. An idle demand gap is not a slow frame. */
export function AdaptiveResolution({ enabled, change }: { enabled: boolean, change: (step: number) => void }) {
  const sample = useRef({ previous: 0, elapsed: 0, frames: 0, good: 0, changed: -Infinity })
  useFrame(() => {
    if (!enabled) return
    const now = performance.now()
    const stats = sample.current
    const dt = now - stats.previous
    stats.previous = now
    if (dt > 180 || dt <= 0) {
      stats.elapsed = stats.frames = stats.good = 0
      return
    }
    stats.elapsed += dt
    stats.frames++
    if (stats.elapsed < 360 || stats.frames < 5) return
    const average = stats.elapsed / stats.frames
    stats.elapsed = stats.frames = 0
    if (now - stats.changed < 700) return
    if (average > 20) {
      stats.good = 0
      stats.changed = now
      change(1)
    } else if (average < 17.4) {
      stats.good++
      if (stats.good >= 5) {
        stats.good = 0
        stats.changed = now
        change(-1)
      }
    } else stats.good = 0
  })
  return null
}
