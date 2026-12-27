import { describe, expect, test } from 'vitest'
import { Vector3 } from 'three'
import {
  clash, duelTime, duelProgress, ease, frame, guard, impact, landing, reaction, sequence,
  sequencePhase, strike, transformInProgress, transformOutProgress,
} from '../src/game/combat/timeline'
import { safeCameraPosition } from '../src/game/camera/Rig'
import { readGame } from '../src/game/engine/rules'
import { defaults } from '../src/store/settings'

const options = { ...defaults, reduced: false }
const position = readGame('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6', 'pgn')
const mate = position.move('Qxf7#')
const ordinary = position.history({ verbose: true })[0]

describe('combat timeline', () => {
  test('the defender braces and recoils before contact, hit stop and ground contact',()=>{
    expect(guard(clash)).toBe(1)
    expect(guard(clash+.05)).toBeLessThan(.5)
    expect(guard(impact)).toBe(1)
    expect(strike(impact)).toBeCloseTo(.55)
    expect(strike(impact+.019)).toBeCloseTo(.55)
    expect(strike(impact+.06)).toBeGreaterThan(.55)
    expect(reaction(landing).value).toBeCloseTo(.756,2)
    for (let i=1;i<=100;i++) {
      expect(strike(i/100)).toBeGreaterThanOrEqual(strike((i-1)/100))
    }
  })
  test('approaches, impacts, defeats and then schedules the surrender before completion', () => {
    const seq = sequence(mate, true, options)
    expect(seq.battle).toBe(true)
    expect(seq.cinematic).toBe(false)
    expect(seq.finale).toBe(2700)
    expect(frame(seq, seq.start - 500).progress).toBe(0)
    expect(frame(seq, seq.start + seq.duration * impact).progress).toBeCloseTo(impact)
    expect(reaction(impact - 0.01).action).toBe('defend')
    expect(reaction(impact).action).toBe('hit')
    expect(reaction(0.63).action).toBe('stagger')
    expect(reaction(0.73).action).toBe('defeat')
    expect(reaction(1)).toEqual({ action: 'defeat', value: 1 })
    const finale = frame(seq, seq.start + seq.duration + seq.finale / 2)
    expect(finale.progress).toBe(1)
    expect(finale.endProgress).toBeCloseTo(0.5)
    expect(finale.finished).toBe(false)
    expect(frame(seq, seq.start + 600_000)).toEqual({ progress: 1, endProgress: 1, finished: true })
  })

  test('animation speed affects movement and surrender, with separate reduced and fast overrides', () => {
    const movie = sequence(mate, true, options)
    const double = sequence(mate, true, { ...options, speed: 2 })
    expect(double.duration * 2).toBe(movie.duration)
    expect(double.finale * 2).toBe(movie.finale)
    const walk = sequence(ordinary, false, options)
    expect(walk.cinematic).toBe(false)
    expect(walk.finale).toBe(0)
    expect(walk.duration).toBe(250)
    const tactical = sequence(mate, false, { ...options, cinematics: false })
    expect(tactical.duration).toBeLessThan(movie.duration)
    expect(tactical.cinematic).toBe(false)
    for (const override of [{ fast: true }, { reduced: true }]) {
      const short = sequence(mate, true, { ...options, ...override })
      expect(short.cinematic).toBe(false)
      expect(short.finale).toBe(0)
      expect(short.duration).toBeLessThan(walk.duration)
      expect(frame(short, short.start + short.duration + 1).finished).toBe(true)
    }
  })

  test('interpolation stays within bounds throughout every reaction', () => {
    for (let step = 0; step <= 100; step++) {
      const { value } = reaction(step / 100)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
    expect(ease(-1)).toBe(0)
    expect(ease(0.5)).toBe(0.5)
    expect(ease(3)).toBe(1)
  })

  test('Living Chess wraps captures with transform-in and transform-out while keeping quiet moves non-living', () => {
    const livingOptions = { ...options, pieceStyle: 'living' as const }
    const quiet = sequence(ordinary, false, livingOptions)
    expect(quiet.living).toBe(false)
    expect(quiet.cinematic).toBe(false)

    const cap = sequence(mate, true, livingOptions)
    expect(cap.living).toBe(true)
    expect(cap.cinematic).toBe(false)
    expect(cap.duration).toBe(2200)
    const transformIn = duelTime(cap, 0)
    const transformOut = duelTime(cap, 1)
    expect(duelTime(cap, impact)).not.toBeCloseTo(transformIn + (transformOut - transformIn) * impact)
    for (const cue of [.36, clash, impact, landing, .9]) {
      expect(duelProgress(cap, duelTime(cap, cue))).toBeCloseTo(cue)
    }
    expect(sequence(mate, false, { ...options, pieceStyle: 'hybrid' }).duration).toBe(1800)
    expect(sequence(mate, false, { ...livingOptions, extendedCombat: true })).toMatchObject({ cinematic: true, duration: 5400 })
    expect(sequence(mate, false, { ...options, pieceStyle: 'hybrid', extendedCombat: true }).duration).toBe(4200)
    expect(sequencePhase(cap, 0.05)).toBe('transform-in')
    expect(transformInProgress(cap, transformIn * 0.5)).toBeCloseTo(0.5)
    expect(duelProgress(cap, transformIn)).toBeCloseTo(0)
    expect(sequencePhase(cap, 0.5)).toBe('duel')
    expect(duelProgress(cap, transformOut)).toBeCloseTo(1)
    expect(sequencePhase(cap, 0.92)).toBe('transform-out')
    expect(transformOutProgress(cap, transformOut + (1 - transformOut) * 0.5)).toBeCloseTo(0.5)
    expect(sequencePhase(cap, 1)).toBe('done')

    // Reduced motion / fast play bypass transformation immediately.
    expect(sequence(mate, true, { ...livingOptions, reduced: true }).living).toBe(false)
    expect(sequence(mate, true, { ...livingOptions, fast: true }).living).toBe(false)
    // Pure classic mode never transforms.
    expect(sequence(mate, true, { ...livingOptions, pieceStyle: 'classic' }).living).toBe(false)
  })

  test('safeCameraPosition clamps floor, walls and avoids braziers and banners', () => {
    const focus = new Vector3(-3.5, 0.5, 3.5)
    const lowWall = safeCameraPosition(new Vector3(-14, -1, 14), focus)
    expect(lowWall.x).toBeGreaterThanOrEqual(-9.85)
    expect(lowWall.z).toBeLessThanOrEqual(9.85)
    expect(lowWall.y).toBeGreaterThanOrEqual(0.62)

    const insideBrazier = safeCameraPosition(new Vector3(-5.49, 1.0, 3.64), focus)
    expect(Math.hypot(insideBrazier.x + 5.49, insideBrazier.z - 3.64)).toBeGreaterThanOrEqual(1.14)
    expect(insideBrazier.y).toBeGreaterThanOrEqual(1.12)

    const insideBanner = safeCameraPosition(new Vector3(5.9, 1.0, 5.6), new Vector3(3.5, 0.5, 3.5))
    expect(Math.hypot(insideBanner.x - 5.9, insideBanner.z - 5.6)).toBeGreaterThanOrEqual(1.04)
  })
})
