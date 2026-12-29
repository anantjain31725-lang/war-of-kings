import type { Move } from 'chess.js'
import type { Options } from '../../store/settings'

export interface Sequence {
  move: Move
  start: number
  duration: number
  finale: number
  battle: boolean
  cinematic: boolean
  living: boolean
  flat?: boolean
}

export const clash = .29
export const impact = .525
export const landing = .79
const quickTransform = [.15, .855] as const
const cinematicTransform = [.16, .86] as const

// Clock fractions for approach, impact, defeat and recovery. The pose keys stay
// shared by the two modes, including the strike, defeat and synchronized sound.
const quickClock = [0, .38, .55, .73, .83, 1]
const duelKeys = [0, .36, impact, .73, .81, 1]

export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export function ease(x: number) {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}

export function sequence(move: Move, mate: boolean, settings: Options, flat = false): Sequence {
  const instant = settings.fast || settings.reduced
  const battle = !flat && !!move.captured && settings.cinematics && settings.pieceStyle !== 'classic' && !instant
  const cinematic = battle && settings.extendedCombat
  const living = battle && settings.pieceStyle === 'living'
  const base = flat ? (move.captured && settings.cinematics ? 480 : 220) : cinematic ? (living ? 5400 : 4200) : battle ? (living ? 2200 : 1800) : move.captured ? 360 : 250
  const duration = instant ? (flat ? 0 : 90) : base / settings.speed
  const finale = mate && !instant ? (flat ? 550 : 2700) / settings.speed : 0
  return { move, start: performance.now(), cinematic, battle, living, duration, finale, flat }
}

function remap(t: number, from: readonly number[], to: readonly number[]) {
  const value = clamp(t)
  for (let i = 1; i < from.length; i++) {
    if (value <= from[i]) {
      const p = (value - from[i - 1]) / (from[i] - from[i - 1])
      return to[i - 1] + p * (to[i] - to[i - 1])
    }
  }
  return 1
}

function duelWindow(seq: Sequence) {
  return seq.living ? (seq.cinematic ? cinematicTransform : quickTransform) : [0, 1] as const
}

/** Map a raw sequence fraction into the shared choreography. */
export function duelProgress(seq: Sequence, t: number) {
  const [start, end] = duelWindow(seq)
  const inner = clamp((t - start) / (end - start))
  return seq.battle && !seq.cinematic ? remap(inner, quickClock, duelKeys) : inner
}

/** Convert a choreography cue into the raw sequence clock for audio and effects. */
export function duelTime(seq: Sequence, key: number) {
  const [start, end] = duelWindow(seq)
  const inner = seq.battle && !seq.cinematic ? remap(key, duelKeys, quickClock) : clamp(key)
  return start + (end - start) * inner
}

export function transformInProgress(seq: Sequence, t: number): number {
  const [start] = duelWindow(seq)
  return seq.living && t >= 0 && t <= start ? clamp(t / start) : -1
}

export function transformOutProgress(seq: Sequence, t: number): number {
  const [, end] = duelWindow(seq)
  return seq.living && t >= end && t <= 1 ? clamp((t - end) / (1 - end)) : -1
}

/** Human-readable phase tag for diagnostics and E2E verification. */
export function sequencePhase(seq: Sequence, t: number): 'transform-in' | 'duel' | 'transform-out' | 'done' {
  if (t >= 1) return 'done'
  const [start, end] = duelWindow(seq)
  if (t < start) return 'transform-in'
  if (t >= end) return 'transform-out'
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
