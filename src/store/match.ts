import { Chess, type Move, type Square, type PieceSymbol, type Color } from 'chess.js'
import { create } from 'zustand'
import { opponent, type Level } from '../ai/engine'
import { online, type RoomState } from '../multiplayer'
import { canCheckmate, outcome, other, readGame, exportPgn, type Result, type Mode } from '../game/engine/rules'
import { sequence, type Sequence } from '../game/combat/timeline'
import { useOptions } from './settings'
import { readViewport, resolveBoardView } from '../hooks/useViewport'

function moveSequence(move: Move, mate: boolean) {
  const options = useOptions.getState()
  return sequence(move, mate, options, resolveBoardView(options.boardView, readViewport()) === '2d')
}

export type Config = { mode: Mode, level: Level, minutes: number, side: Color }
type Clock = Record<Color, number>
interface Match {
  active: boolean
  game: Chess
  history: Move[]
  config: Config
  room: RoomState | null
  selected: Square | null
  hovered: Square | null
  promotion: { from: Square, to: Square } | null
  result: Result | null
  sequence: Sequence | null
  started: number
  ended: number
  remaining: Clock
  pastClocks: Clock[]
  ticking: number
  notice: string
  flipped: boolean
  resetCamera: number
  spectate: boolean
  thinking: boolean
}
export const initialConfig: Config = { mode: 'local', level: 'Medium', minutes: 0, side: 'w' }
function fresh(config: Config, game = new Chess()): Match {
  const result = outcome(game)
  const clock = config.minutes * 60000
  return {
    game, history: game.history({verbose:true}), config, room: null, result,
    active: true, selected: null, hovered: null, promotion: null, sequence: null, notice: '',
    started: Date.now(), ended: result ? Date.now() : 0, ticking: Date.now(),
    remaining: { w: clock, b: clock }, pastClocks: [], flipped: config.side === 'b',
    resetCamera: 0, spectate: false, thinking: false,
  }
}
export const useMatch = create<Match>(() => ({ ...fresh(initialConfig), active: false }))
const get = useMatch.getState
const set = useMatch.setState
const saveKey = 'kings.match.v1'

export function clocks(state: Match, now = Date.now()) {
  const remaining = { ...state.remaining }
  if (state.config.minutes && state.ticking && !state.result && state.active) {
    const turn = state.game.turn()
    remaining[turn] = Math.max(0, remaining[turn] - Math.max(0, now - state.ticking))
  }
  return remaining
}
export function canPlay(state: Match) {
  const { active, game, config, room, sequence, result, spectate } = state
  if (!active || sequence || result || spectate) return false
  if (config.mode === 'online' && !(room?.connected && room.started)) return false
  return config.mode === 'local' || game.turn() === config.side
}

export function saveMatch() {
  const s = get()
  if (!s.active || s.config.mode === 'online') return
  try {
    if (s.result) localStorage.removeItem(saveKey)
    else localStorage.setItem(saveKey, JSON.stringify({
      pgn: exportPgn(s.game, null), config: s.config, elapsed: Date.now() - s.started,
      remaining: clocks(s), pastClocks: s.pastClocks,
    }))
  } catch { set({ notice: 'Browser storage is unavailable. Export PGN to keep this game.' }) }
}
export function hasSave() {
  try { return !!localStorage.getItem(saveKey) } catch { return false }
}
export function restoreMatch() {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey) || 'null')
    const game = readGame(data.pgn, 'pgn')
    if (!['ai','local'].includes(data.config.mode)) throw Error()
    const validClock = (c: unknown): c is Clock =>
      !!c && typeof c === 'object' &&
      Number.isFinite((c as Clock).w) && (c as Clock).w >= 0 &&
      Number.isFinite((c as Clock).b) && (c as Clock).b >= 0
    const remaining = validClock(data.remaining) ? data.remaining : { w: 0, b: 0 }
    const pastClocks = Array.isArray(data.pastClocks) ? data.pastClocks.filter(validClock) : []
    const elapsed = Number.isFinite(data.elapsed) && data.elapsed >= 0 ? data.elapsed : 0
    opponent.cancel()
    set({ ...fresh(data.config,game), started: Date.now() - elapsed, remaining, pastClocks })
    checkClock()
    think()
  } catch { set({ notice: 'This saved game could not be read.' }) }
}

export function start(config = get().config, game = new Chess()) {
  if (config.mode === 'online') return online.rematch()
  opponent.cancel()
  const next = fresh(config,game)
  const score = game.getHeaders().Result
  if (!next.result && ['1-0','0-1','1/2-1/2'].includes(score)) {
    next.result = { winner: score==='1-0' ? 'w' : score==='0-1' ? 'b' : null, reason: 'PGN result' }
    next.ended = Date.now()
  }
  set({ ...next, resetCamera: get().resetCamera + 1 })
  saveMatch()
  think()
}
export function menu() {
  saveMatch()
  opponent.cancel()
  if (get().room) online.leave()
  set({ active: false, room: null, sequence: null, selected: null, hovered: null, thinking: false, notice: '' })
}
export function skip(current = get().sequence) {
  if (!current || get().sequence !== current) return
  const { game, config } = get()
  const rotate = config.mode === 'local' && useOptions.getState().autoRotate
  set({ sequence: null, ticking: Date.now(), ...(rotate ? { flipped: game.turn() === 'b' } : {}) })
  think()
}
function finish(result: Result) {
  opponent.cancel()
  set({ result, remaining: clocks(get()), ticking: 0, ended: Date.now(), thinking: false, selected: null, promotion: null, sequence: null })
  saveMatch()
}
export function resign() {
  const { config, game, result } = get()
  if (result) return
  if (config.mode === 'online') return online.resign()
  finish({ winner: other(config.mode === 'local' ? game.turn() : config.side), reason: 'Resignation' })
}
export function agreeDraw() {
  if (get().config.mode === 'online') online.offerDraw()
  else if (get().config.mode === 'local') finish({ winner: null, reason: 'Draw by agreement' })
}
export function checkClock() {
  const s = get()
  if (s.active && !s.result && s.config.minutes && !clocks(s)[s.game.turn()]) {
    const winner = other(s.game.turn())
    finish({ winner: canCheckmate(s.game, winner) ? winner : null, reason: 'Time expired' })
  }
}
export function select(square: Square) {
  const s = get()
  if (!canPlay(s) || s.promotion) return
  if (s.game.get(square)?.color === s.game.turn()) {
    set({ selected: s.selected === square ? null : square })
  } else if (s.selected) {
    play(s.selected, square)
  }
}
export function play(from: Square, to: Square, promotion?: PieceSymbol) {
  if (!canPlay(get())) return
  const s = get()
  const valid = s.game.moves({square: from, verbose:true}).find(m => m.to === to && (!promotion || promotion === m.promotion))
  if (!valid || valid.captured === 'k') return
  if (valid.promotion && !promotion) return set({ promotion: { from, to } })
  if (s.config.mode === 'online') {
    set({ promotion: null, selected: null })
    return online.move(from, to, promotion)
  }
  commit(valid)
}
function commit(move: Move) {
  checkClock()
  const s = get()
  if (s.result || s.sequence || move.before !== s.game.fen()) return
  const remaining = clocks(s)
  const next = s.game.move(move)
  const result = outcome(s.game)
  set({ history: [...s.history, next], result, ended: result ? Date.now() : 0,
    selected: null, promotion: null, thinking: false, remaining, pastClocks: [...s.pastClocks,remaining], ticking: 0,
    sequence: moveSequence(next, result?.reason === 'Checkmate') })
  saveMatch()
}

function think() {
  const { game, result, sequence, config, active, thinking } = get()
  if (!active || config.mode !== 'ai' || thinking || result || sequence || config.side === game.turn()) return
  set({ thinking: true })
  opponent.search(game, config.level, (uci, fallback) => {
    set({ thinking: false })
    if (fallback) set({ notice: 'Stockfish unavailable. Playing a random legal move.' })
    const next = game.moves({verbose:true}).find(m => m.lan === uci)
    if (next) commit(next)
  })
}

export function undo() {
  const s = get()
  if (s.config.mode === 'online' || !s.history.length || s.result) return
  opponent.cancel()
  const previous = [...s.pastClocks]
  let remaining = s.remaining
  do {
    s.game.undo()
    remaining = previous.pop() ?? remaining
  } while (s.config.mode === 'ai' && s.game.turn() !== s.config.side && s.game.history().length)
  set({ history: s.game.history({verbose:true}), pastClocks: previous, remaining, ticking: Date.now(),
    sequence: null, promotion: null, selected: null, thinking: false, notice: '',
    ...(s.config.mode === 'local' && useOptions.getState().autoRotate ? { flipped: s.game.turn() === 'b' } : {}) })
  saveMatch()
  think()
}

export function receiveRoom(room: RoomState | null) {
  const s = get()
  if (!room) {
    if (s.room) set({ room, active:false, sequence:null })
    return
  }
  const same = s.room?.code === room.code && s.room.round === room.round
  const started = room.elapsedMs === undefined && same && s.room?.started
    ? s.started : Date.now() - (room.elapsedMs ?? 0)
  if (same && s.room?.ply === room.ply && s.room.fen === room.fen) {
    const immediateEnd = !!room.result && !s.result && room.result.reason !== 'Checkmate'
    set({
      room,
      result: room.result,
      ended: room.result ? (s.result && s.ended ? s.ended : Date.now()) : 0,
      started,
      ...(immediateEnd ? { sequence: null, selected: null, promotion: null } : {}),
    })
    return
  }
  opponent.cancel()
  const game = readGame(room.pgn, 'pgn')
  const next = fresh({ ...initialConfig, mode:'online', side:room.color },game)
  const last = next.history.at(-1)
  const animate = same && last && last.before === s.game.fen()
  set({ ...next, room, result: room.result, ended: room.result ? Date.now() : 0,
    started, flipped: same ? s.flipped : next.flipped,
    spectate: !!same && s.spectate, resetCamera: same ? s.resetCamera : s.resetCamera + 1,
    sequence: animate ? moveSequence(last, room.result?.reason === 'Checkmate') : null })
}
