import { Chess, type Color } from 'chess.js'
import { exportPgn, other, outcome, promotions } from '../src/game/engine/rules'
import type { Action, RoomState } from '../src/multiplayer/protocol'

export class Match {
  private game = new Chess()
  round = 1
  ply = 0
  startedAt = Date.now()
  private endedAt = 0
  drawOffer: Color | null = null
  result: RoomState['result'] = null
  rematch = new Set<Color>()
  pgn = this.game.pgn()
  fen = this.game.fen()

  private finish(result: NonNullable<RoomState['result']>) {
    this.endedAt = Date.now()
    this.result = result
    this.drawOffer = null
    this.pgn = exportPgn(this.game, result)
  }

  get elapsedMs() {
    return (this.endedAt || Date.now()) - this.startedAt
  }

  resign(color: Color) {
    if (!this.result) this.finish({ winner: other(color), reason: 'Resignation' })
  }

  play(color: Color, action: Action): string | undefined {
    if (action.type === 'rematch') {
      if (!this.result) return 'Finish this battle before starting another.'
      this.rematch.add(color)
      return
    }
    if (this.result) return 'This battle has ended.'

    switch (action.type) {
      case 'move': {
        if (this.game.turn() !== color) return 'Wait for your turn.'
        const { from, to, promotion } = action
        if (typeof from !== 'string' || typeof to !== 'string' ||
          !/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to) ||
          (promotion !== undefined && !promotions.includes(promotion))) {
          return 'Invalid move.'
        }
        try {
          this.game.move({ from, to, promotion })
        } catch {
          return 'Illegal move.'
        }
        this.ply++
        this.fen = this.game.fen()
        if (this.drawOffer !== color) this.drawOffer = null
        const result = outcome(this.game)
        if (result) this.finish(result)
        else this.pgn = this.game.pgn()
        return
      }
      case 'resign':
        this.resign(color)
        return
      case 'offer':
        if (this.drawOffer) return 'A draw offer is already open.'
        this.drawOffer = color
        return
      case 'reply':
        if (this.drawOffer !== other(color) || typeof action.accept !== 'boolean') {
          return 'No draw offer to answer.'
        }
        if (action.accept) this.finish({ winner: null, reason: 'Draw by agreement' })
        else this.drawOffer = null
        return
      default:
        return 'Unknown action.'
    }
  }
}
