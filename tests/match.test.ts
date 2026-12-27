// @vitest-environment node
import { Chess, type Square } from 'chess.js'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { opponent } from '../src/ai/engine'
import { capturedAt, readGame } from '../src/game/engine/rules'
import { online, type RoomState } from '../src/multiplayer'
import {
  agreeDraw, canPlay, checkClock, clocks, hasSave, initialConfig, menu, play, receiveRoom,
  resign, restoreMatch, saveMatch, select, skip, start, undo, useMatch,
} from '../src/store/match'
import { defaults, presets, useOptions } from '../src/store/settings'

// Zustand resolves storage at import time. Keep each run independent of Node's storage file.
vi.hoisted(() => {
  const entries = new Map<string, string>()
  const storage = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
    clear: () => entries.clear(),
  }
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('window', { localStorage: storage })
})

const state = useMatch.getState

test('a completed PGN keeps its recorded result even without checkmate',()=>{
  start(initialConfig,readGame('1. e4 e5 2. Nf3 1-0','pgn'))
  expect(state().result).toEqual({winner:'w',reason:'PGN result'})
  expect(canPlay(state())).toBe(false)
})

beforeEach(() => {
  localStorage.clear()
  useOptions.getState().update({ ...defaults, reduced: false })
  start(initialConfig)
})

afterEach(() => {
  menu()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function move(from: Square, to: Square) {
  play(from, to)
  expect(state().sequence?.move).toMatchObject({ from, to })
  skip()
}

describe('legal play and visual synchronization', () => {
  test('selects only the active army, toggles selection, and ignores illegal moves and spectators', () => {
    const initial = state().game.fen()
    select('d7')
    expect(state().selected).toBeNull()
    select('g1')
    expect(state().selected).toBe('g1')
    select('g1')
    expect(state().selected).toBeNull()
    select('e2')
    select('e5')
    play('e7', 'e5')
    expect(state().game.fen()).toBe(initial)
    expect(state().sequence).toBeNull()
    expect(state().history).toHaveLength(0)
    select('e4')
    expect(state().game.get('e4')).toEqual({ color: 'w', type: 'p' })
    expect(state().game.turn()).toBe('b')
    expect(state().history[0].san).toBe('e4')
    skip()
    useMatch.setState({ spectate: true })
    play('e7', 'e5')
    expect(state().history).toHaveLength(1)
  })

  test('records the capture once, retains the pre-impact position and locks input until skip', () => {
    move('e2', 'e4')
    move('d7', 'd5')
    const before = state().game.fen()
    play('e4', 'd5')
    const scene = state().sequence!
    expect(scene.cinematic).toBe(true)
    expect(scene.move.before).toBe(before)
    expect(scene.move.after).toBe(state().game.fen())
    expect(new Chess(before).get(capturedAt(scene.move))?.color).toBe('b')
    expect(state().game.get('d5')?.color).toBe('w')
    expect(canPlay(state())).toBe(false)
    play('d8', 'd5')
    expect(state().history).toHaveLength(3)
    skip(scene)
    expect(canPlay(state())).toBe(true)
    play('d8', 'd5')
    skip(scene)
    expect(state().sequence?.move.piece).toBe('q')
    expect(state().history).toHaveLength(4)
    undo()
    expect(state().game.fen()).toBe(scene.move.after)
    expect(state().sequence).toBeNull()
  })

  test('restarts during an en passant capture and ignores a late completion callback', () => {
    start(initialConfig, readGame('1. e4 a6 2. e5 d5', 'pgn'))
    play('e5', 'd6')
    const scene = state().sequence!
    expect(scene.cinematic).toBe(true)
    expect(capturedAt(scene.move)).toBe('d5')
    expect(state().game.get('d5')).toBeUndefined()
    start()
    skip(scene)
    expect(state().game.fen()).toBe(new Chess().fen())
    expect(state().history).toHaveLength(0)
    expect(state().result).toBeNull()
    expect(canPlay(state())).toBe(true)
  })

  test.each(['q', 'r', 'b', 'n'] as const)('offers a promotion before committing a capture to %s', piece => {
    const fen = '1r5k/P6p/8/8/8/8/8/7K w - - 0 1'
    start(initialConfig, readGame(fen, 'fen'))
    select('a7')
    select('b8')
    expect(state().promotion).toEqual({ from: 'a7', to: 'b8' })
    expect(state().sequence).toBeNull()
    expect(state().game.fen()).toBe(fen)
    play('a7', 'b8', piece)
    expect(state().promotion).toBeNull()
    expect(state().sequence?.move).toMatchObject({ piece: 'p', captured: 'r', promotion: piece })
    expect(state().game.get('b8')).toEqual({ type: piece, color: 'w' })
  })

  test('plays a complete local game, then locks play for the surrender and result', () => {
    move('f2', 'f3')
    move('e7', 'e5')
    move('g2', 'g4')
    play('d8', 'h4')
    expect(state().result).toEqual({ winner: 'b', reason: 'Checkmate' })
    expect(state().sequence?.finale).toBeGreaterThan(0)
    expect(state().game.get('e1')?.type).toBe('k')
    skip()
    expect(canPlay(state())).toBe(false)
    expect(hasSave()).toBe(false)
    expect(state().ended).toBeGreaterThanOrEqual(state().started)
  })

  test('resigning concedes the active army, while agreed draws have no winner', () => {
    move('a2', 'a4')
    resign()
    expect(state().result).toEqual({ reason: 'Resignation', winner: 'w' })
    start()
    agreeDraw()
    expect(state().result).toEqual({ reason: 'Draw by agreement', winner: null })
  })
})

describe('persistence and clocks', () => {
  test('rehydrates custom graphics, sound and gameplay settings from browser storage', async () => {
    const preferences = { graphics: 'custom' as const, ...presets.low, master: 0.3, muted: true, autoRotate: true }
    useOptions.getState().update(preferences)
    const saved = localStorage.getItem('kings.preferences.v1')!
    useOptions.getState().update(defaults)
    localStorage.setItem('kings.preferences.v1', saved)
    await useOptions.persist.rehydrate()
    expect(useOptions.getState()).toMatchObject(preferences)
    play('e2', 'e4')
    expect(state().flipped).toBe(false)
    skip()
    expect(state().flipped).toBe(true)
    undo()
    expect(state().flipped).toBe(false)
  })

  test('pauses clocks during animations, restores a saved position and undoes using clock history', () => {
    vi.useFakeTimers()
    start({ ...initialConfig, minutes: 1 })
    vi.advanceTimersByTime(4000)
    play('g1', 'f3')
    vi.advanceTimersByTime(7000)
    expect(clocks(state())).toEqual({ w: 56000, b: 60000 })
    skip()
    vi.advanceTimersByTime(2000)
    const position = state().game.fen()
    menu()
    expect(hasSave()).toBe(true)
    vi.advanceTimersByTime(90_000)
    restoreMatch()
    expect(state().active).toBe(true)
    expect(state().game.fen()).toBe(position)
    expect(state().history.map(move => move.san)).toEqual(['Nf3'])
    expect(clocks(state())).toEqual({ w: 56000, b: 58000 })
    undo()
    expect(clocks(state())).toEqual({ w: 56000, b: 60000 })
    expect(state().game.fen()).toBe(new Chess().fen())
  })

  test('a corrupt save leaves the current position intact and reports the failed restore', () => {
    move('d2', 'd4')
    const before = state().game.fen()
    localStorage.setItem('kings.match.v1', '{')
    restoreMatch()
    expect(state().game.fen()).toBe(before)
    expect(state().notice).toMatch(/saved game/i)
  })

  test('expiration prevents a late move and draws when checkmate is impossible', () => {
    vi.useFakeTimers()
    const config = { ...initialConfig, minutes: 1 }
    start(config)
    vi.advanceTimersByTime(60_001)
    play('e2', 'e4')
    expect(state().history).toHaveLength(0)
    expect(state().result).toEqual({ winner: 'b', reason: 'Time expired' })
    // Bare king vs K+R: draw when R's clock expires.
    start(config, new Chess('7k/8/8/8/8/8/8/R6K w - - 0 1'))
    vi.advanceTimersByTime(60_001)
    checkClock()
    expect(state().result).toEqual({ winner: null, reason: 'Time expired' })
    // Single bishop vs opposite-colored bishop can checkmate cooperatively.
    start(config, new Chess('7k/6b1/8/8/8/8/8/6KB b - - 0 1'))
    vi.advanceTimersByTime(60_001)
    checkClock()
    expect(state().result).toEqual({ winner: 'w', reason: 'Time expired' })
    // Single knight vs opponent rook can checkmate cooperatively.
    start(config, new Chess('7k/6r1/8/8/8/8/8/6KN b - - 0 1'))
    vi.advanceTimersByTime(60_001)
    checkClock()
    expect(state().result).toEqual({ winner: 'w', reason: 'Time expired' })
    // Single knight vs opponent knight can checkmate cooperatively.
    start(config, new Chess('7k/6n1/8/8/8/8/8/6KN b - - 0 1'))
    vi.advanceTimersByTime(60_001)
    checkClock()
    expect(state().result).toEqual({ winner: 'w', reason: 'Time expired' })
  })

  test('AI thinking flag resets cleanly even if search returns an invalid move', () => {
    const search = vi.spyOn(opponent, 'search').mockImplementation((_g, _l, cb) => { cb('invalid', true) })
    start({ ...initialConfig, mode: 'ai', side: 'b' })
    expect(search).toHaveBeenCalledOnce()
    expect(state().thinking).toBe(false)
    expect(state().notice).toMatch(/Stockfish unavailable/i)
  })

  test('mid-sequence resignation clears animation and keeps ended timestamp stable', () => {
    vi.useFakeTimers()
    vi.setSystemTime(10_000)
    const game = new Chess()
    receiveRoom(room(game))
    game.move('e4')
    receiveRoom(room(game))
    expect(state().sequence).not.toBeNull()
    vi.setSystemTime(11_000)
    receiveRoom(room(game, { result: { winner: 'b', reason: 'Resignation' } }))
    expect(state().sequence).toBeNull()
    expect(state().ended).toBe(11_000)
    vi.setSystemTime(19_000)
    receiveRoom(room(game, { result: { winner: 'b', reason: 'Resignation' }, rematch: ['b'] }))
    expect(state().ended).toBe(11_000)
  })
})

test('AI searches only after the animation, and undo removes both half-moves', () => {
  const search = vi.spyOn(opponent, 'search').mockImplementation(() => {})
  start({ ...initialConfig, mode: 'ai' })
  play('e2', 'e4')
  expect(search).not.toHaveBeenCalled()
  skip()
  expect(search).toHaveBeenCalledOnce()
  expect(state().thinking).toBe(true)
  expect(canPlay(state())).toBe(false)
  const answer = search.mock.calls[0][2]
  answer('e7e5', false)
  skip()
  expect(state().history).toHaveLength(2)
  expect(canPlay(state())).toBe(true)
  undo()
  expect(state().history).toHaveLength(0)
  expect(state().game.turn()).toBe('w')
})

function room(game: Chess, changes: Partial<RoomState> = {}): RoomState {
  return {
    code: 'ABCDEF', color: 'w', connected: true, opponentConnected: true, started: true,
    round: 1, ply: game.history().length, fen: game.fen(), pgn: game.pgn(),
    drawOffer: null, result: null, rematch: [], ...changes,
  }
}

test('the online board waits for authority, deduplicates snapshots and resynchronizes missed moves', () => {
  const request = vi.spyOn(online, 'move').mockImplementation(() => {})
  const game = new Chess()
  const offlineSave = localStorage.getItem('kings.match.v1')
  receiveRoom(room(game, { started: false, opponentConnected: false }))
  expect(canPlay(state())).toBe(false)
  receiveRoom(room(game))
  expect(canPlay(state())).toBe(true)
  play('e2', 'e4')
  expect(request).toHaveBeenCalledExactlyOnceWith('e2', 'e4', undefined)
  expect(state().history).toHaveLength(0)
  expect(state().sequence).toBeNull()
  game.move('e4')
  receiveRoom(room(game))
  const scene = state().sequence
  expect(scene?.move.san).toBe('e4')
  receiveRoom(room(game, { drawOffer: 'b' }))
  expect(state().sequence).toBe(scene)
  skip()
  expect(canPlay(state())).toBe(false)
  game.move('d5')
  game.move('exd5')
  game.move('Qxd5')
  receiveRoom(room(game, { connected: false }))
  expect(canPlay(state())).toBe(false)
  expect(state().sequence).toBeNull()
  receiveRoom(room(game))
  expect(state().game.fen()).toBe(game.fen())
  expect(canPlay(state())).toBe(true)
  saveMatch()
  expect(localStorage.getItem('kings.match.v1')).toBe(offlineSave)
  receiveRoom(room(game, { result: { winner: 'w', reason: 'Resignation' } }))
  expect(canPlay(state())).toBe(false)
  receiveRoom(room(new Chess(), { color: 'b', round: 2 }))
  expect(state().flipped).toBe(true)
  expect(state().history).toHaveLength(0)
  receiveRoom(null)
  expect(state().active).toBe(false)
})
