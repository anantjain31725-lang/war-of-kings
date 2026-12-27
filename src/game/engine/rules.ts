import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'

export type Result = { winner: Color | null, reason: string }
export type Mode = 'ai' | 'local' | 'online'
export const sideName = { w: 'Silver Kingdom', b: 'Crimson Dominion' }
export const units = { p: 'Foot Soldier', n: 'Mounted Cavalry', b: 'Warrior Priest', r: 'Heavy Guardian', q: 'Royal Warrior', k: 'Royal Commander' }
export const symbols = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' }
export const promotions: PieceSymbol[] = ['q','r','b','n']
export const other = (side: Color): Color => side === 'w' ? 'b' : 'w'

/**
 * Evaluates automatic terminal game states.
 *
 * Draw policy (documented intentionally):
 * - Stalemate and insufficient material are automatic draws (FIDE mandatory).
 * - Threefold repetition and the fifty-move rule are applied automatically
 *   rather than requiring a manual claim, matching standard digital chess UX
 *   and keeping offline/AI/server adjudication deterministic.
 * - Fivefold repetition and the seventy-five-move rule are strictly subsumed
 *   by the automatic threefold and fifty-move rules above.
 */
export function outcome(game: Chess): Result | null {
  if (game.isCheckmate()) return { winner: other(game.turn()), reason: 'Checkmate' }
  if (game.isStalemate()) return { winner: null, reason: 'Stalemate' }
  if (game.isInsufficientMaterial()) return { winner: null, reason: 'Insufficient material' }
  if (game.isThreefoldRepetition()) return { winner: null, reason: 'Threefold repetition' }
  if (game.isDrawByFiftyMoves()) return { winner: null, reason: 'Fifty-move rule' }
  return null
}

function squareColor(square: Square): 0 | 1 {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  return ((file + rank) & 1) as 0 | 1
}

/**
 * Determines whether `side` can deliver checkmate by any sequence of legal moves
 * (used for FIDE Article 6.9 timeout adjudication).
 * Returns false only when checkmate is impossible even with full opponent cooperation.
 */
export function canCheckmate(game: Chess, side: Color): boolean {
  const pieces = game.board().flat().filter((p): p is NonNullable<typeof p> => !!p)
  const own = pieces.filter(p => p.color === side && p.type !== 'k')
  const opp = pieces.filter(p => p.color !== side && p.type !== 'k')

  if (own.length === 0) return false
  if (own.some(p => p.type === 'p' || p.type === 'r' || p.type === 'q')) return true

  const ownKnights = own.filter(p => p.type === 'n').length
  const ownBishops = own.filter(p => p.type === 'b')
  const ownBishopColors = new Set(ownBishops.map(b => squareColor(b.square)))

  // Two knights, bishop+knight, or opposite-colored bishops can all mate even vs a bare king.
  if (ownKnights >= 2) return true
  if (ownKnights >= 1 && ownBishops.length >= 1) return true
  if (ownBishopColors.size >= 2) return true

  // Single knight vs bare king cannot checkmate, but against any opponent piece
  // (pawn, knight, bishop, rook, queen) a cooperative corner mate is legal.
  if (ownKnights === 1) return opp.length > 0

  // Remaining case: winner has only bishop(s), all on the same square color.
  // Mate is impossible against a bare king or only bishops of that same square color.
  const color = [...ownBishopColors][0]
  return opp.some(p => p.type !== 'b' || squareColor(p.square) !== color)
}

export function readGame(input: string, format: 'pgn' | 'fen') {
  if (!input.trim()) throw Error('Enter a position or game first.')
  const game = new Chess()
  if (format === 'fen') game.load(input.trim())
  else game.loadPgn(input.trim())
  // A legal position cannot leave the previous mover in check.
  const previous = other(game.turn())
  const king = game.findPiece({ type: 'k', color: previous })[0]
  if (!king || game.isAttacked(king, game.turn()) || game.history({verbose:true}).some(m => m.captured === 'k')) {
    throw Error('Invalid king position.')
  }
  return game
}

export function exportPgn(game: Chess, result: Result | null) {
  const score = !result ? '*' : result.winner === 'w' ? '1-0' : result.winner === 'b' ? '0-1' : '1/2-1/2'
  game.setHeader('Result', score)
  return game.pgn()
}

export function capturedAt(move: Move): Square {
  return move.isEnPassant() ? (move.to[0] + move.from[1]) as Square : move.to
}

export function castle(move: Move): [Square, Square] | null {
  const rank = move.color === 'w' ? '1' : '8'
  if (move.isKingsideCastle()) return [`h${rank}`, `f${rank}`]
  if (move.isQueensideCastle()) return [`a${rank}`, `d${rank}`]
  return null
}
