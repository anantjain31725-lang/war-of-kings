import type { Color, PieceSymbol, Square } from 'chess.js'
import type { Result } from '../game/engine/rules'

export interface RoomState {
  code: string
  color: Color
  connected: boolean
  opponentConnected: boolean
  started: boolean
  elapsedMs?: number
  round: number
  ply: number
  pgn: string
  fen: string
  drawOffer: Color | null
  result: Result | null
  rematch: Color[]
}

export interface Ticket {
  code: string
  token: string
}

export type Admission =
  | { type: 'create' }
  | { type: 'join'; code: string }
  | { type: 'resume'; ticket: Ticket }

export type Action =
  | { type: 'move'; from: Square; to: Square; promotion?: PieceSymbol }
  | { type: 'resign' }
  | { type: 'offer' }
  | { type: 'reply'; accept: boolean }
  | { type: 'rematch' }

export interface ClientEvents {
  enter: (admission: Admission) => void
  play: (action: Action & { round: number; ply: number }) => void
  sync: () => void
  leave: (done: () => void) => void
  forfeit: (ticket: Ticket, done: (ok: boolean) => void) => void
}

export interface ServerEvents {
  seated: (ticket: Ticket) => void
  position: (state: RoomState) => void
  denied: (message: string, fatal: boolean) => void
}
