import { Chess, SQUARES } from 'chess.js'
import { describe, expect, test } from 'vitest'
import { center, squareAt } from '../src/game/board/coordinates'
import { capturedAt, castle, canCheckmate, exportPgn, outcome, readGame } from '../src/game/engine/rules'

describe('board geometry', () => {
  test('all 64 squares map to distinct centers with White at the near edge', () => {
    expect(center('a1')).toEqual([-3.5, 3.5])
    expect(center('h8')).toEqual([3.5, -3.5])
    for (const square of SQUARES) {
      const [x, z] = center(square)
      expect(squareAt(x, z)).toBe(square)
      expect(squareAt(x - 0.499, z + 0.499)).toBe(square)
    }
  })

  test('ray hits on the frame do not select a square', () => {
    expect(squareAt(-4, -4)).toBe('a8')
    expect(squareAt(-4.01, 1)).toBeNull()
    expect(squareAt(4, 2)).toBeNull()
    expect(squareAt(0, -4.01)).toBeNull()
    expect(squareAt(3, 4)).toBeNull()
  })
})

describe('special moves', () => {
  test.each([
    ['w', 'O-O', 'h1', 'f1'],
    ['w', 'O-O-O', 'a1', 'd1'],
    ['b', 'O-O', 'h8', 'f8'],
    ['b', 'O-O-O', 'a8', 'd8'],
  ] as const)('moves the correct rook for %s %s', (turn, san, from, to) => {
    const game = readGame('r3k2r/8/8/8/8/8/8/R3K2R ' + turn + ' KQkq - 0 1', 'fen')
    const move = game.move(san)
    expect(castle(move)).toEqual([from, to])
    expect(game.get(from)).toBeUndefined()
    expect(game.get(to)).toEqual({ color: turn, type: 'r' })
  })

  test('en passant removes the passing pawn, only on the immediate response', () => {
    const game = readGame('1. e4 a6 2. e5 d5', 'pgn')
    const capture = game.move('exd6')
    expect(capturedAt(capture)).toBe('d5')
    expect(game.get('d5')).toBeUndefined()
    expect(game.get('d6')?.color).toBe('w')
    expect(castle(capture)).toBeNull()
    game.undo()
    game.move('Nf3')
    game.move('h6')
    expect(game.moves({ square: 'e5' })).not.toContain('exd6')
  })
})

describe('results and interchange', () => {
  test.each([
    ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'Stalemate'],
    ['7k/8/6K1/8/8/8/8/2B5 b - - 0 1', 'Insufficient material'],
    ['7k/8/6K1/8/8/8/8/R7 b - - 100 73', 'Fifty-move rule'],
  ])('adjudicates %s as %s and exports a draw', (fen, reason) => {
    const game = readGame(fen, 'fen')
    const result = outcome(game)
    expect(result).toEqual({ reason, winner: null })
    const restored = readGame(exportPgn(game, result), 'pgn')
    expect(restored.getHeaders().Result).toBe('1/2-1/2')
    expect(restored.fen()).toBe(fen)
  })

  test('preserves the move ledger needed to recognize threefold repetition', () => {
    const game = new Chess()
    const cycle = ['Nf3', 'Nf6', 'Ng1', 'Ng8']
    for (const san of cycle) game.move(san)
    expect(outcome(game)).toBeNull()
    const restored = readGame(exportPgn(game, null), 'pgn')
    for (const san of cycle) restored.move(san)
    expect(outcome(restored)).toEqual({ reason: 'Threefold repetition', winner: null })
  })

  test('imports a check without ending play and preserves a checkmating capture on export', () => {
    const checked = readGame('4k3/8/8/8/8/8/8/4R1K1 b - - 0 1', 'fen')
    expect(checked.inCheck()).toBe(true)
    expect(outcome(checked)).toBeNull()
    const mate = readGame('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#', 'pgn')
    const result = outcome(mate)
    expect(result).toEqual({ winner: 'w', reason: 'Checkmate' })
    const replay = readGame(exportPgn(mate, result), 'pgn')
    expect(replay.getHeaders().Result).toBe('1-0')
    expect(replay.history()).toEqual(mate.history())
    expect(replay.get('e8')).toEqual({ type: 'k', color: 'b' })
  })

  test('rejects malformed imports and positions in which the previous player left their king in check', () => {
    expect(() => readGame('', 'pgn')).toThrow()
    expect(() => readGame('1. e4 e5 2. Ke8', 'pgn')).toThrow()
    expect(() => readGame('empty', 'fen')).toThrow()
    expect(() => readGame('4k3/8/8/8/8/8/8/4R1K1 w - - 0 1', 'fen')).toThrow()
  })

  test.each([
    ['7k/8/8/8/8/8/8/6K1 b - - 0 1', 'w', false], // bare king
    ['7k/8/8/8/8/8/8/5BK1 b - - 0 1', 'w', false], // K+B vs K
    ['7k/8/8/8/8/8/8/5NK1 b - - 0 1', 'w', false], // K+N vs K
    ['7k/5b2/8/8/8/8/8/6KB b - - 0 1', 'w', false], // K+B(light) vs K+B(light)
    ['7k/6b1/8/8/8/8/8/6KB b - - 0 1', 'w', true], // K+B(light) vs K+B(dark)
    ['7k/6n1/8/8/8/8/8/6KB b - - 0 1', 'w', true], // K+B vs K+N
    ['7k/6p1/8/8/8/8/8/6KB b - - 0 1', 'w', true], // K+B vs K+P
    ['7k/6n1/8/8/8/8/8/6KN b - - 0 1', 'w', true], // K+N vs K+N
    ['7k/8/8/8/8/8/8/4NNK1 b - - 0 1', 'w', true], // K+2N vs K
    ['7k/8/8/8/8/8/8/4BNK1 b - - 0 1', 'w', true], // K+B+N vs K
    ['7k/8/8/8/8/8/8/4R1K1 b - - 0 1', 'w', true], // K+R vs K
    ['7k/8/8/8/8/8/8/4B1KB b - - 0 1', 'w', true], // K+2B opposite color
    ['7k/8/8/8/8/8/8/5BKB b - - 0 1', 'w', false], // K+2B same color (f1=light, h1=light? wait f1=5+0=5 dark, h1=7+0=7 dark!)
  ] as const)('evaluates timeout checkmate possibility for %s (%s -> %s)', (fen, side, expected) => {
    expect(canCheckmate(readGame(fen, 'fen'), side)).toBe(expected)
  })
})
