import { Chess } from 'chess.js'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { levels, Opponent, type Level } from '../src/ai/engine'

const workers: WorkerStub[] = []

class WorkerStub {
  postMessage = vi.fn()
  terminate = vi.fn()
  onmessage?: (message: { data: string }) => void
  onerror?: () => void

  constructor() { workers.push(this) }
  reply(data: string) { this.onmessage?.({ data }) }
}

beforeEach(() => {
  workers.length = 0
  vi.useFakeTimers()
  vi.stubGlobal('Worker', WorkerStub)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test.each(Object.keys(levels) as Level[])('sends the full UCI move history and %s search limits', level => {
  const engine = new Opponent()
  const done = vi.fn()
  const game = new Chess()
  const initial = game.fen()
  game.move('e4')
  game.move('e5')
  engine.search(game, level, done)
  const worker = workers[0]
  worker.reply('uciok')
  worker.reply('readyok')
  const limits = levels[level]
  expect(worker.postMessage).toHaveBeenCalledWith('uci')
  expect(worker.postMessage).toHaveBeenCalledWith('setoption name Skill Level value ' + limits.skill)
  expect(worker.postMessage).toHaveBeenCalledWith('position fen ' + initial + ' moves e2e4 e7e5')
  expect(worker.postMessage).toHaveBeenCalledWith('go depth ' + limits.depth + ' movetime ' + limits.time)
  worker.reply('info depth 1 nodes 50')
  expect(done).not.toHaveBeenCalled()
  worker.reply('bestmove g1f3 ponder b8c6')
  expect(done).toHaveBeenCalledExactlyOnceWith('g1f3', false)
  expect(worker.terminate).toHaveBeenCalledOnce()
})

test('superseding a search and then cancelling discards queued moves, errors and timeouts', () => {
  const engine = new Opponent()
  const done = vi.fn()
  engine.search(new Chess(), 'Hard', done)
  engine.search(new Chess(), 'Easy', done)
  expect(workers[0].terminate).toHaveBeenCalledOnce()
  workers[0].reply('bestmove e2e4')
  workers[0].onerror?.()
  engine.cancel()
  workers[1].reply('bestmove d2d4')
  vi.runAllTimers()
  expect(workers[1].terminate).toHaveBeenCalledOnce()
  expect(done).not.toHaveBeenCalled()
})

test.each(['error', 'timeout', 'illegal'])('an engine %s returns exactly one legal fallback move', fault => {
  const done = vi.fn()
  const game = new Chess()
  new Opponent().search(game, 'Medium', done)
  if (fault === 'error') workers[0].onerror?.()
  if (fault === 'illegal') workers[0].reply('bestmove e2e8')
  vi.runAllTimers()
  workers[0].reply('bestmove b1a3')
  expect(done).toHaveBeenCalledOnce()
  const [uci, fallback] = done.mock.calls[0]
  expect(fallback).toBe(true)
  expect(game.moves({ verbose: true }).map(move => move.lan)).toContain(uci)
})
