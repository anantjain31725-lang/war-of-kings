import type { CSSProperties } from 'react'
import { type Square } from 'chess.js'
import { useMatch, canPlay, select } from '../store/match'
import { useOptions } from '../store/settings'
import { capturedAt, castle, other } from '../game/engine/rules'
import { ChessGlyph, pieceTitles } from './ChessIcons'

const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
const ranks = [8, 7, 6, 5, 4, 3, 2, 1] as const

export function Minimap({ variant = 'mini' }: { variant?: 'mini' | 'full' }) {
  const state = useMatch()
  const { game, history, selected, flipped, sequence } = state
  const hints = useOptions(s => s.hints)
  const showCoords = useOptions(s => s.coordinates)
  const last = history.at(-1)
  const targets = new Map<Square, boolean>()
  if (selected && hints && !sequence) {
    for (const m of game.moves({ square: selected, verbose: true })) {
      if (!m.promotion || m.promotion === 'q') targets.set(m.to, !!m.captured)
    }
  }
  const kingInCheck = game.inCheck() ? game.findPiece({ type: 'k', color: game.turn() })[0] : null
  const displayRanks = flipped ? [...ranks].reverse() : ranks
  const displayFiles = flipped ? [...files].reverse() : files
  const full = variant === 'full'
  const playable = canPlay(state)
  const animatedMove = full && sequence?.flat && sequence.duration > 0 ? sequence.move : null
  const rookMove = animatedMove && castle(animatedMove)
  const captured = animatedMove?.captured ? capturedAt(animatedMove) : null
  const motion = (from: string, to: Square) => {
    const direction = flipped ? -1 : 1
    return {
      '--from-x': (from.charCodeAt(0) - to.charCodeAt(0)) * 100 * direction + '%',
      '--from-y': (Number(to[1]) - Number(from[1])) * 100 * direction + '%',
      '--move-time': sequence!.duration + 'ms',
    } as CSSProperties
  }

  const describe = (square: Square) => {
    const piece = game.get(square)
    const target = targets.get(square)
    const parts: string[] = [square]
    if (piece) parts.push(`${piece.color === 'w' ? 'White' : 'Black'} ${pieceTitles[piece.type]}`)
    if (target === true) parts.push('capture')
    else if (target === false) parts.push('legal move')
    return parts.join(' ')
  }

  return (
    <aside
      className={full ? 'board-2d' : 'minimap'}
      aria-label={full ? 'Interactive 2D chess board' : '2D tactical board minimap'}
    >
      {!full && (
        <div className="minimap-head">
          <span>2D Board</span>
          <span>{flipped ? 'Black' : 'White'} bottom</span>
        </div>
      )}
      <div className={full ? 'board-2d-frame' : undefined}>
        <div className={full ? 'board-2d-grid' : 'minimap-grid'} role="grid" aria-label="Chess board">
          {displayRanks.map(rank =>
            displayFiles.map((file, fileIdx) => {
              const square = (file + rank) as Square
              const piece = game.get(square)
              const dark = ((file.charCodeAt(0) - 97) + (rank - 1)) % 2 === 0
              const mover = animatedMove?.to === square ? animatedMove.from
                : rookMove?.[1] === square ? rookMove[0] : null
              const defeated = captured === square ? animatedMove?.captured : null
              const isSel = selected === square
              const isLast = last && (last.from === square || last.to === square)
              const isCheck = kingInCheck === square
              const isTarget = targets.has(square)
              const isCapture = targets.get(square) === true
              const isBottomRank = rank === displayRanks[7]
              const isLeftFile = fileIdx === 0
              const classes = [
                'mm-sq',
                full ? 'sq-full' : '',
                dark ? 'dark' : 'light',
                isLast ? 'last' : '',
                isSel ? 'selected' : '',
                isCheck ? 'check' : '',
              ].filter(Boolean).join(' ')
              return (
                <button
                  key={square}
                  type="button"
                  role="gridcell"
                  data-square={square}
                  className={classes}
                  aria-label={describe(square)}
                  aria-pressed={isSel || undefined}
                  disabled={!playable}
                  onClick={() => select(square)}
                >
                  {full && showCoords && isLeftFile && <span className="coord-rank" aria-hidden="true">{rank}</span>}
                  {full && showCoords && isBottomRank && <span className="coord-file" aria-hidden="true">{file}</span>}
                  {defeated && animatedMove && <span className="flat-captured" aria-hidden="true"
                    style={{ '--move-time': sequence!.duration + 'ms' } as CSSProperties}>
                    <ChessGlyph type={defeated} color={other(animatedMove.color)} size={38}/>
                  </span>}
                  {piece && (mover ? <span className="flat-move" aria-hidden="true" style={motion(mover, square)}>
                    <ChessGlyph type={animatedMove?.to === square && animatedMove.promotion ? animatedMove.piece : piece.type}
                      color={piece.color} size={38}/>
                  </span> : <ChessGlyph type={piece.type} color={piece.color} size={full ? 38 : 18}/>)}
                  {isCheck && full && sequence?.flat && sequence.finale > 0 &&
                    <span className="flat-mate" aria-hidden="true"
                      style={{ '--move-time': sequence.duration + 'ms', '--finale-time': sequence.finale + 'ms' } as CSSProperties}/>}
                  {isTarget && <i className={isCapture ? 'mm-cap' : 'mm-dot'} aria-hidden="true" />}
                </button>
              )
            })
          )}
        </div>
      </div>
    </aside>
  )
}
