import type { Move } from 'chess.js'
import type { Options } from '../../store/settings'

export interface Sequence {
  move: Move
  start: number
  duration: number
  finale: number
  cinematic: boolean
  living: boolean
}

export const clash = .29
export const impact = .525
export const landing = .79
export const transformIn = .16
export const transformOut = .86

export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export function ease(x: number) {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}

export function sequence(move: Move, mate: boolean, settings: Options): Sequence {
  const instant = settings.fast || settings.reduced
  const cinematic = !!move.captured && settings.cinematics && !instant
  const living = cinematic && settings.pieceStyle === 'living'
  const duration = instant ? 90 : (living ? 5400 : cinematic ? 4200 : move.captured ? 900 : 320) / settings.speed
  const finale = mate && !instant ? 2700 / settings.speed : 0
  return { move, start: performance.now(), cinematic, living, duration, finale }
}

/** Map a raw sequence progress `t` (0..1) into the inner duel timeline (0..1). */
export function duelProgress(seq: Sequence, t: number): number {
  if (!seq.living) return clamp(t)
  return clamp((t - transformIn) / (transformOut - transformIn))
}

/** Smooth 0..1 progress of the Classic -> Warrior reveal burst. */
export function transformInProgress(seq: Sequence, t: number): number {
  if (!seq.living) return -1
  return t >= 0 && t <= transformIn ? clamp(t / transformIn) : -1
}

/** Smooth 0..1 progress of the Warrior -> Classic return burst. */
export function transformOutProgress(seq: Sequence, t: number): number {
  if (!seq.living) return -1
  return t >= transformOut && t <= 1 ? clamp((t - transformOut) / (1 - transformOut)) : -1
}

/** Human-readable phase tag for diagnostics and E2E verification. */
export function sequencePhase(seq: Sequence, t: number): 'transform-in' | 'duel' | 'transform-out' | 'done' {
  if (t >= 1) return 'done'
  if (!seq.living) return 'duel'
  if (t < transformIn) return 'transform-in'
  if (t >= transformOut) return 'transform-out'
  return 'duel'
}

// Accelerate through the downswing and hold contact for a few frames. Use
// the same contact key in every rig so the shield, effects and audio agree.
export function strike(t: number) {
  if (t < .46) return .36 * ease((t-.36)/.10)
  if (t < impact) return .36 + .19 * ((t-.46)/(impact-.46)) ** 2
  if (t < impact+.021) return .55
  return .55 + .45 * ease((t-impact-.021)/.156)
}
export function guard(t: number) {
  const raised = ease((t-.10)/.16)
  const recoil = ease((t-clash)/.05) * (1-ease((t-.34)/.09))
  return raised - .58 * recoil
}
export function frame(seq: Sequence, now: number) {
  const ms = now - seq.start
  return {
    progress: clamp(ms / seq.duration),
    endProgress: seq.finale ? clamp((ms - seq.duration) / seq.finale) : 0,
    finished: ms >= seq.duration + seq.finale,
  }
}
export function reaction(t: number) {
  if (t < impact) return { action: 'defend', value: ease(t / .35) }
  if (t < .59) return { action: 'hit', value: (t - impact) / (.59 - impact) }
  if (t < .68) return { action: 'stagger', value: (t - .59) / .09 }
  return { action: 'defeat', value: clamp((t - .68) / .145) }
}
