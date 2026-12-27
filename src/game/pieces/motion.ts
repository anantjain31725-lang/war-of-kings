import {
  AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack,
  type KeyframeTrack, type Skeleton,
} from 'three'
import type { PieceSymbol } from 'chess.js'
import type { Point } from './forge.ts'

export type Action = 'idle' | 'walk' | 'run' | 'turn' | 'bind' | 'attack' | 'defend' | 'hit'
  | 'stagger' | 'defeat' | 'victory' | 'surrender'

const clips = new Map<string, AnimationClip>()
const zero: Point = [0, 0, 0]
const axis = (angle: number | Point): Point => typeof angle === 'number' ? [angle, 0, 0] : angle

/**
 * All clips run on the same normalized 0..1 timeline so the combat director
 * can scrub, hit-stop, blend, pause and skip without separate timers.
 */
export function motion(type: PieceSymbol, action: Action, skeleton: Skeleton) {
  const key = type + action
  const cached = clips.get(key)
  if (cached) return cached
  const mounted = type === 'n'
  const body = mounted ? 'Mount' : 'Hip'
  const hasCapeLow = !!skeleton.getBoneByName('CapeLow')
  const tracks: KeyframeTrack[] = []
  let times: number[]
  function rotate(name: string, ...keys: (Point | number)[]) {
    if (!skeleton.getBoneByName(name)) return
    const quaternions = keys.flatMap(angles => new Quaternion().setFromEuler(new Euler(...axis(angles))).toArray())
    tracks.push(new QuaternionKeyframeTrack(name + '.quaternion', times, quaternions))
  }
  function shift(...offsets: Point[]) {
    const bone = skeleton.getBoneByName(body)
    if (!bone) return
    const { x, y, z } = bone.position
    const coordinates = offsets.flatMap(([dx, dy, dz]) => [x + dx, y + dy, z + dz])
    tracks.push(new VectorKeyframeTrack(body + '.position', times, coordinates))
  }
  switch (action) {
    case 'idle': {
      times = [0, 0.25, 0.5, 0.75, 1]
      rotate('Chest', 0, [-0.015, 0.016, 0], -0.028, [-0.014, -0.015, 0], 0)
      rotate('Helm', 0, [0.02, -0.055, 0], 0, [-0.012, 0.064, 0], 0)
      rotate('Cape', 0, [0.032, 0.024, -0.02], 0.072, [0.028, -0.032, 0.02], 0)
      if (hasCapeLow) rotate('CapeLow', 0.02, [-0.04, 0.035, -0.018], 0.095, [-0.03, -0.04, 0.022], 0.02)
      if (mounted) {
        rotate('Neck', 0, 0.065, 0.018, -0.036, 0)
        rotate('Tail', 0, [0.05, 0, -0.16], 0, [0.07, 0, 0.14], 0)
        rotate('UpperR', 0, -0.04, -0.07, -0.03, 0)
      } else if (type !== 'r') {
        rotate('ElbowR', 0, -0.055, -0.085, -0.03, 0)
        rotate('ElbowL', 0, -0.035, -0.05, -0.02, 0)
      }
      break
    }
    case 'walk':
    case 'run': {
      const sprint = action === 'run'
      const stride = sprint ? 0.68 : 0.42
      const bounce: Point = [0, sprint ? 0.058 : 0.025, 0]
      times = [0, 0.25, 0.5, 0.75, 1]
      shift(zero, bounce, zero, bounce, zero)
      rotate('Chest', [sprint ? 0.18 : 0.09, -0.14, 0], sprint ? 0.12 : 0.05, [sprint ? 0.18 : 0.09, 0.14, 0], sprint ? 0.12 : 0.05, [sprint ? 0.18 : 0.09, -0.14, 0])
      rotate('Cape', sprint ? 0.34 : 0.18, sprint ? 0.48 : 0.26, sprint ? 0.32 : 0.16, sprint ? 0.52 : 0.3, sprint ? 0.34 : 0.18)
      if (hasCapeLow) rotate('CapeLow', sprint ? 0.28 : 0.12, sprint ? 0.12 : 0.05, sprint ? 0.34 : 0.15, sprint ? 0.08 : 0.03, sprint ? 0.28 : 0.12)
      if (mounted) {
        rotate('Neck', sprint ? 0.24 : 0.12, -0.06, sprint ? 0.22 : 0.11, -0.09, sprint ? 0.24 : 0.12)
        rotate('Tail', sprint ? 0.68 : 0.42, sprint ? 0.48 : 0.3, sprint ? 0.65 : 0.4, sprint ? 0.46 : 0.32, sprint ? 0.68 : 0.42)
        for (const name of ['ForeL', 'ForeR', 'HindL', 'HindR']) {
          const phase = name === 'ForeR' || name === 'HindL' ? 1 : -1
          const swing = phase * stride
          rotate(name, -swing, 0, swing, 0, -swing)
          const fold = name.startsWith('Hind') ? -0.52 : 0.88
          rotate(name + 'Knee', 0.04, phase < 0 ? fold : 0, 0.075, phase > 0 ? fold : 0, 0.04)
        }
      } else {
        rotate('ThighR', -stride, 0, stride, -0.32, -stride)
        rotate('ThighL', stride, -0.32, -stride, 0, stride)
        rotate('ShinR', 0.06, 0, 0.05, 0.88, 0.06)
        rotate('ShinL', 0.05, 0.88, 0.06, 0, 0.05)
        if (type !== 'r') {
          rotate('UpperR', 0.18, 0, -0.22, 0, 0.18)
          rotate('UpperL', -0.22, 0, 0.18, 0, -0.22)
        }
      }
      break
    }
    case 'turn':
      times = [0, 0.45, 1]
      rotate('Helm', 0, [0, 0.36, 0], 0)
      rotate('Chest', 0, [0.065, 0.21, 0], 0)
      rotate('Cape', 0, [0.13, -0.28, 0.18], 0)
      if (hasCapeLow) rotate('CapeLow', 0, [0.08, -0.24, 0.22], 0)
      break
    case 'bind': {
      // Initial probing clash / guard-lock before the decisive finisher. Queen leads left.
      times = [0, 0.25, 0.61, 0.71, 1]
      const left = type === 'q'
      const side = left ? -1 : 1
      const hand = left ? 'L' : 'R'
      const heavy = type === 'b' || type === 'r'
      shift(zero, [0, -0.036, -0.045], [0, -0.058, 0.075], [0, -0.032, 0.025], zero)
      rotate('Chest', 0, [-0.14, -0.5 * side, 0.04], [0.19, 0.48 * side, 0], [0.11, 0.25 * side, 0], 0)
      rotate('Helm', 0, [0.04, 0.25 * side, 0], [0, -0.35 * side, 0], 0, 0)
      rotate('Upper' + hand, 0, [-1.18, -0.32 * side, -0.34 * side], [-0.96, 0.15 * side, 0], -1.16, 0)
      rotate('Elbow' + hand, 0, -0.48, -0.1, -0.24, 0)
      rotate('Hand' + hand, 0, 0.74, heavy ? 2.02 : 1.82, 1.54, 0)
      rotate('ThighR', 0, -0.22, -0.52, -0.36, 0)
      rotate('ShinR', 0, 0.36, 0.58, 0.52, 0)
      rotate('ThighL', 0, 0.16, 0.24, 0.16, 0)
      rotate('Cape', 0, 0.24, 0.42, 0.32, 0)
      if (hasCapeLow) rotate('CapeLow', 0, 0.12, 0.36, 0.18, 0)
      if (type === 'r') rotate('UpperL', 0, -0.78, -0.56, -0.64, 0)
      break
    }
    case 'attack': {
      // Wind up to .36, connect cleanly at .55, hold impact through hit-stop, then recover.
      times = [0, 0.2, 0.36, 0.55, 0.72, 1]
      const heavy = type === 'r' || type === 'b'
      const royal = type === 'k'
      const queen = type === 'q'

      if (mounted) {
        // Dramatic rearing warhorse cavalry charge & couched lance strike!
        shift(zero, [0, 0.04, -0.05], [0, 0.12, -0.09], [0, -0.05, 0.16], [0, -0.04, 0.11], zero)
        rotate(body, 0, -0.18, -0.34, 0.14, 0.06, 0)
        rotate('Neck', 0, -0.26, -0.22, 0.34, 0.18, 0)
        rotate('Chest', 0, [-0.12, -0.16, 0], [-0.18, -0.32, 0.05], [0.32, 0.12, -0.05], [0.22, 0.2, 0], 0)
        rotate('UpperR', 0, -0.22, -0.55, -1.24, -0.72, 0)
        rotate('ElbowR', 0, -0.45, -0.58, -0.08, -0.22, 0)
        rotate('HandR', 0, 0.65, 1.18, 1.88, 1.48, 0)
        rotate('ForeR', 0, -0.65, -1.12, -0.12, 0, 0)
        rotate('ForeL', 0, -0.48, -0.92, -0.22, 0, 0)
        rotate('Tail', 0.1, 0.42, 0.68, 0.54, 0.32, 0.1)
        rotate('Cape', 0, 0.25, 0.48, 0.62, 0.42, 0)
        if (hasCapeLow) rotate('CapeLow', 0, 0.15, 0.36, 0.48, 0.24, 0)
        break
      }

      const wind = heavy ? -2.68 : royal ? -2.35 : queen ? -1.96 : -1.92
      const lunge = heavy ? 0.155 : royal ? 0.14 : 0.125
      shift(zero, [0, -0.036, -0.02], [0, 0.032, -0.075], [0, -0.075, lunge], [0, -0.055, 0.09], zero)
      rotate('Chest', 0,
        [-0.17, heavy ? -0.42 : -0.32, 0],
        [-0.28, heavy ? -0.62 : -0.52, 0.12],
        [heavy ? 0.38 : 0.32, heavy ? 0.36 : 0.24, -0.09],
        [heavy ? 0.46 : 0.4, heavy ? 0.58 : 0.48, 0],
        0,
      )
      rotate('Helm', 0, [0.06, 0.22, 0], [0.1, 0.35, 0], [-0.08, -0.16, 0], [-0.05, -0.22, 0], 0)
      rotate('Cape', 0, 0.22, 0.38, 0.56, 0.36, 0)
      if (hasCapeLow) rotate('CapeLow', 0, 0.12, 0.26, 0.48, 0.22, 0)

      rotate('UpperR', 0, -0.92, [wind, -0.16, heavy ? -0.18 : -0.56], [-1.52, -0.12, 0.08],
        [heavy ? -0.56 : -0.9, 0.56, 0.48], 0)
      rotate('ElbowR', 0, -0.52, heavy ? -0.62 : -0.48, -0.04, -0.12, 0)
      rotate('HandR', 0, 0.56, 1.52, heavy ? 2.7 : 2.52, 2.25, 0)

      if (queen) {
        // Fluid dual-sword scissor cross-cut
        rotate('UpperL', 0, [-0.62, 0.08, 0.58], [-0.88, 0.15, 0.98],
          [-1.18, -0.38, 0.58], [-1.48, -0.42, -0.48], 0)
        rotate('ElbowL', 0, -0.38, -0.45, -0.14, -0.22, 0)
        rotate('HandL', 0, 0.85, 1.4, 1.85, 2.66, 0)
      } else if (heavy) {
        // Two-handed heavy axe/mace haul
        rotate('UpperL', 0, -0.78, [type === 'r' ? -1.96 : -0.82, -0.1, -0.32],
          [type === 'r' ? -0.78 : -0.36, 0, 0.1],
          [type === 'r' ? -0.54 : -0.24, 0, 0.15], 0)
        rotate('ElbowL', 0, -0.42, -0.44, -0.32, -0.18, 0)
      } else {
        // Shield/off-hand counterbalance brace
        rotate('UpperL', 0, -0.24, -0.34, [0.3, 0, 0.32], 0.35, 0)
      }
      // Realistic grounded sword lunge footwork
      rotate('ThighR', 0, -0.14, -0.52, -0.58, -0.44, 0)
      rotate('ShinR', 0, 0.26, 0.72, 0.56, 0.46, 0)
      rotate('ThighL', 0, 0.12, 0.28, 0.34, 0.26, 0)
      rotate('ShinL', 0, 0.12, 0.18, 0.24, 0.18, 0)
      break
    }
    case 'defend':
      times = [0, 0.62, 1]
      rotate('Chest', 0, [0.12, -0.35, 0], [0.14, -0.38, 0])
      rotate('UpperL', 0, -0.64, -0.75)
      rotate('ElbowL', 0, -0.36, -0.38)
      rotate('HandL', 0, 0.78, 0.9)
      rotate('UpperR', 0, -0.38, type === 'p' || mounted ? -0.45 : -0.86)
      rotate('HandR', 0, 0.3, type === 'p' || mounted ? 0.4 : 1.22)
      rotate('ThighL', 0, -0.2, -0.42)
      rotate('ShinL', 0, 0.24, 0.5)
      rotate('ThighR', 0, 0.12, 0.24)
      rotate('Cape', 0, 0.08, 0.12)
      if (hasCapeLow) rotate('CapeLow', 0, 0.06, 0.14)
      shift(zero, [0, -0.018, 0], [0, -0.042, -0.03])
      break
    case 'hit':
      times = [0, 0.32, 1]
      rotate('Chest', 0, [-0.58, 0.24, -0.18], [-0.34, 0.32, -0.12])
      rotate('Helm', 0, -0.48, -0.2)
      rotate('UpperR', 0, [-0.34, 0, -0.88], [0.14, 0, -0.52])
      rotate('UpperL', 0, [-0.2, 0, 0.42], [0.12, 0, 0.56])
      rotate('Cape', 0, -0.18, 0.15)
      if (hasCapeLow) rotate('CapeLow', 0, -0.28, 0.08)
      shift(zero, [0, 0.028, -0.075], [0, -0.032, -0.115])
      break
    case 'stagger':
      times = [0, 0.545, 1]
      rotate('Chest', [-0.34, 0.32, -0.12], [0.26, -0.14, 0.32], -0.28)
      rotate('UpperR', [0.14, 0, -0.52], [0, 0, -0.88], [0, 0, -0.6])
      rotate('UpperL', [0.12, 0, 0.56], [0.08, 0, 0.48], [0.38, 0, 0.32])
      rotate('Cape', 0.15, 0.32, 0.08)
      if (hasCapeLow) rotate('CapeLow', 0.08, 0.28, 0.12)
      if (!mounted) {
        rotate('ThighL', 0, -0.74, -0.58)
        rotate('ShinL', 0, 1.24, 1.04)
        rotate('ThighR', 0, 0.18, -0.08)
        rotate('ShinR', 0, 0.5, 0.66)
      }
      shift([0, -0.032, -0.115], [0.058, -0.048, -0.185], [0, -0.072, -0.182])
      break
    case 'defeat':
      times = [0, 0.33, 0.756, 0.85, 1]
      rotate(body, 0, [-0.35, 0.08, 0.24], [-1.54, -0.12, 0.24],
        [-1.42, -0.16, 0.25], [-1.52, -0.21, 0.21])
      shift([0, -0.072, -0.182], [0, -0.18, -0.165], [0, -0.37, -0.125],
        [0, -0.33, -0.108], [0, -0.36, -0.122])
      rotate('Chest', -0.28, -0.4, 0.03, 0.05, 0.02)
      rotate('UpperL', 0, [0, 0, 0.3], [0, 0, 0.98], [0, 0, 0.76], [0, 0, 0.8])
      rotate('UpperR', 0, [0, 0, -0.56], [0, 0, -1.18], [0, 0, -1.13], [0, 0, -1.15])
      rotate('HandR', 0, 0.62, -0.44, -0.33, -0.36)
      rotate('Cape', 0.08, -0.2, 0.28, 0.15, 0.2)
      if (hasCapeLow) rotate('CapeLow', 0.12, -0.12, 0.18, 0.08, 0.1)
      if (mounted) {
        rotate('Neck', 0, 0.48, 0.74, 0.5, 0.58)
        rotate('ForeR', 0, -0.76, -0.38, -0.24, -0.36)
        rotate('ForeL', 0, -0.62, -0.28, -0.42, -0.32)
      } else {
        rotate('ThighL', -0.58, -0.96, -0.42, -0.31, -0.36)
        rotate('ShinL', 1.04, 1.62, 0.5, 0.42, 0.46)
        rotate('ThighR', -0.08, -0.48, 0.07, -0.03, 0)
        rotate('ShinR', 0.66, 1.04, 0.14, 0.08, 0.09)
      }
      break
    case 'surrender':
      // Losing king drops gracefully to one knee with head bowed and sword lowered.
      times = [0, 0.34, 0.637, 1]
      shift(zero, [0, -0.048, -0.022], [0, -0.22, 0.02], [0, -0.26, 0.026])
      rotate('ThighR', 0, -0.22, -1.42, -1.48)
      rotate('ShinR', 0, 0.4, 1.56, 1.6)
      rotate('ShinL', 0, 0.88, 1.62, 1.66)
      rotate('Chest', 0, 0.07, 0.19, 0.42)
      rotate('Helm', 0, 0.14, 0.4, 0.56)
      rotate('UpperR', 0, -0.72, -0.24, -0.42)
      rotate('HandR', 0, 1.94, [1.76, 0, 1.12], [1.46, 0, 1.28])
      rotate('ElbowL', 0, -0.28, -0.5, -0.58)
      rotate('Cape', 0, 0.06, 0.18, 0.28)
      if (hasCapeLow) rotate('CapeLow', 0, 0.08, 0.12, 0.06)
      break
    case 'victory':
      times = [0, 0.24, 0.62, 1]
      rotate('Chest', 0, 0.07, -0.15, -0.1)
      rotate('Helm', 0, 0.14, -0.22, -0.12)
      rotate('UpperR', 0, -0.54, [-2.82, 0, -0.2], [-2.66, 0, -0.22])
      rotate('HandR', 0, 0.48, 2.66, 2.5)
      rotate('Cape', 0, -0.05, 0.14, 0.08)
      if (hasCapeLow) rotate('CapeLow', 0, -0.08, 0.12, 0.05)
      if (mounted) {
        rotate(body, 0, -0.1, -0.24, -0.12)
        rotate('Neck', 0, -0.12, -0.22, -0.08)
        rotate('ForeR', 0, -0.4, -0.82, -0.45)
        rotate('ForeL', 0, -0.3, -0.68, -0.32)
      } else if (type === 'q' || type === 'r') {
        rotate('UpperL', 0, -0.42, [-2.66, 0, 0.22], [-2.5, 0, 0.2])
        rotate('HandL', 0, 0.42, 2.5, 2.36)
      }
      break
  }
  const clip = new AnimationClip(key, 1, tracks)
  clips.set(key, clip)
  return clip
}
