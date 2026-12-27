import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import type { Color } from 'chess.js'
import type { Server, Socket } from 'socket.io'
import { other } from '../src/game/engine/rules'
import type { Admission, ClientEvents, ServerEvents, Ticket } from '../src/multiplayer/protocol'
import { Match } from './match'

type PlayerSocket = Socket<ClientEvents, ServerEvents>

export interface RoomLimits {
  emptyTtlMs: number
  waitingTtlMs: number
  idleTtlMs: number
  sweepIntervalMs: number
  maxRooms: number
  maxRoomsPerIp: number
  maxFailedJoinsPerMin: number
  maxPlayEventsPer5s: number
}

const defaultLimits: RoomLimits = {
  emptyTtlMs: 15 * 60_000,
  waitingTtlMs: 30 * 60_000,
  idleTtlMs: 2 * 60 * 60_000,
  sweepIntervalMs: 60_000,
  maxRooms: 512,
  maxRoomsPerIp: 20,
  maxFailedJoinsPerMin: 20,
  maxPlayEventsPer5s: 30,
}

interface Seat {
  token: string
  color: Color
  socket?: PlayerSocket
}

interface Room {
  code: string
  match: Match
  started: boolean
  seats: Partial<Record<Color, Seat>>
  hostIp: string
  createdAt: number
  lastActivity: number
  emptySince?: number
}

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const codePattern = /^[A-Z2-9]{6}$/
const tokenPattern = /^[0-9a-f]{48}$/

function newCode() {
  return Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
}

function newSeat(color: Color): Seat {
  return { token: randomBytes(24).toString('hex'), color }
}

function tokenMatches(expected: string, provided: string) {
  if (!tokenPattern.test(provided) || expected.length !== provided.length) return false
  return timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(provided, 'utf8'))
}

function allowHit(buckets: Map<string, number[]>, key: string, windowMs: number, limit: number, now = Date.now()) {
  const recent = (buckets.get(key) ?? []).filter(ts => now - ts < windowMs)
  if (recent.length >= limit) {
    buckets.set(key, recent)
    return false
  }
  recent.push(now)
  buckets.set(key, recent)
  return true
}

function expireRoom(rooms: Map<string, Room>, room: Room, reason: string) {
  rooms.delete(room.code)
  for (const seat of Object.values(room.seats)) {
    const socket = seat.socket
    seat.socket = undefined
    if (socket) {
      socket.emit('denied', reason, true)
      socket.disconnect()
    }
  }
}

function findTicket(rooms: Map<string, Room>, ticket?: Partial<Ticket>): [Room, Seat] | null {
  if (!ticket || typeof ticket.code !== 'string' || typeof ticket.token !== 'string') return null
  const code = ticket.code.trim().toUpperCase()
  if (!codePattern.test(code)) return null
  const room = rooms.get(code)
  if (!room) return null
  const seat = Object.values(room.seats).find(player => tokenMatches(player.token, ticket.token!))
  return seat ? [room, seat] : null
}

function sendPosition(room: Room, seat: Seat) {
  const { code, seats, started, match } = room
  const { round, ply, pgn, fen, result, drawOffer, rematch } = match
  seat.socket?.emit('position', {
    code, started, round, ply, pgn, fen, result, drawOffer, elapsedMs: started ? match.elapsedMs : 0,
    color: seat.color,
    connected: true,
    opponentConnected: !!seats[other(seat.color)]?.socket,
    rematch: [...rematch],
  })
}

function broadcast(room: Room) {
  for (const seat of Object.values(room.seats)) sendPosition(room, seat)
}

function swapSides(room: Room) {
  const { w, b } = room.seats
  if (!w || !b) return
  w.color = 'b'
  b.color = 'w'
  room.seats = { w: b, b: w }
  const next = new Match()
  next.round = room.match.round + 1
  room.match = next
}

export function serveRooms(io: Server<ClientEvents, ServerEvents>, overrides?: Partial<RoomLimits>) {
  const limits = { ...defaultLimits, ...overrides }
  const rooms = new Map<string, Room>()
  const failedJoins = new Map<string, number[]>()
  const sweep = setInterval(() => {
    const now = Date.now()
    for (const room of [...rooms.values()]) {
      if (room.emptySince && now - room.emptySince >= limits.emptyTtlMs) {
        expireRoom(rooms, room, 'This room expired after sitting empty.')
      } else if (!room.started && now - room.createdAt >= limits.waitingTtlMs) {
        expireRoom(rooms, room, 'This waiting room expired.')
      } else if (now - room.lastActivity >= limits.idleTtlMs) {
        expireRoom(rooms, room, 'This room expired due to inactivity.')
      }
    }
    for (const [ip, hits] of failedJoins) {
      const recent = hits.filter(ts => now - ts < 60_000)
      if (recent.length) failedJoins.set(ip, recent)
      else failedJoins.delete(ip)
    }
  }, limits.sweepIntervalMs)
  sweep.unref()
  io.httpServer.on('close', () => clearInterval(sweep))

  function admit(request: Admission, ip: string): [Room, Seat] | string {
    const now = Date.now()
    if (request?.type === 'create') {
      if (rooms.size >= limits.maxRooms) return 'All rooms are busy. Try again later.'
      const owned = [...rooms.values()].filter(room => room.hostIp === ip).length
      if (owned >= limits.maxRoomsPerIp) return 'Too many open rooms from this connection.'
      let code = newCode()
      while (rooms.has(code)) code = newCode()
      const seat = newSeat('w')
      const room: Room = { code, match: new Match(), started: false, seats: { w: seat }, hostIp: ip, createdAt: now, lastActivity: now }
      rooms.set(code, room)
      return [room, seat]
    }
    if (request?.type === 'resume') {
      const found = findTicket(rooms, request.ticket)
      if (!found) return 'Your seat has expired. Create or join a new room.'
      found[0].lastActivity = now
      return found
    }
    if (request?.type !== 'join' || typeof request.code !== 'string') return 'Invalid request.'
    const code = request.code.trim().toUpperCase()
    const room = codePattern.test(code) ? rooms.get(code) : undefined
    if (!room) {
      if (!allowHit(failedJoins, ip, 60_000, limits.maxFailedJoinsPerMin, now)) {
        return 'Too many invalid room codes. Wait a minute and try again.'
      }
      return 'Room not found. Check the code.'
    }
    if (room.started) return 'This room is full.'
    const seat = newSeat('b')
    room.seats.b = seat
    room.started = true
    room.lastActivity = now
    room.match.startedAt = now
    return [room, seat]
  }

  function forfeitSeat(room: Room, seat: Seat) {
    if (room.started) room.match.resign(seat.color)
    room.match.rematch.clear()
    delete room.seats[seat.color]
    room.lastActivity = Date.now()
    const players = Object.values(room.seats)
    if (!players.length) rooms.delete(room.code)
    else if (!players.some(player => player.socket)) room.emptySince = Date.now()
    broadcast(room)
  }

  io.on('connection', socket => {
    const ip = socket.handshake.address || 'unknown'
    const events = new Map<string, number[]>()
    let active: [Room, Seat] | undefined

    socket.on('enter', request => {
      if (active) return
      if (!allowHit(events, 'enter', 10_000, 10)) {
        socket.emit('denied', 'Too many requests. Please slow down.', true)
        return
      }
      const entry = admit(request, ip)
      if (typeof entry === 'string') {
        socket.emit('denied', entry, true)
        return
      }
      active = entry
      const [room, seat] = entry
      const oldSocket = seat.socket
      seat.socket = socket
      // A reconnect can arrive before the old transport times out.
      if (oldSocket) {
        oldSocket.emit('denied', 'Your seat was resumed elsewhere.', true)
        oldSocket.disconnect()
      }
      room.emptySince = undefined
      room.lastActivity = Date.now()
      socket.emit('seated', { code: room.code, token: seat.token })
      broadcast(room)
    })

    socket.on('play', action => {
      if (!active) return
      if (!allowHit(events, 'play', 5_000, limits.maxPlayEventsPer5s)) {
        socket.emit('denied', 'Too many actions. Slow down.', false)
        return
      }
      const [room, seat] = active
      if (seat.socket !== socket) return
      const { match } = room
      let error: string | undefined
      if (!room.started || !room.seats[other(seat.color)]) {
        error = 'You need an opponent in the room.'
      } else if (action?.round !== match.round || action.ply !== match.ply) {
        error = 'The position has changed. Review the board and try again.'
      } else {
        error = match.play(seat.color, action)
      }
      if (error) {
        socket.emit('denied', error, false)
        sendPosition(room, seat)
        return
      }
      room.lastActivity = Date.now()
      if (match.rematch.size === 2) swapSides(room)
      broadcast(room)
    })

    socket.on('sync', () => {
      if (active && allowHit(events, 'sync', 5_000, limits.maxPlayEventsPer5s)) sendPosition(...active)
    })

    function depart(forfeit: boolean) {
      if (!active) return
      const [room, seat] = active
      active = undefined
      if (seat.socket !== socket) return
      seat.socket = undefined
      if (forfeit) forfeitSeat(room, seat)
      else {
        const players = Object.values(room.seats)
        if (!players.length) rooms.delete(room.code)
        else if (!players.some(player => player.socket)) room.emptySince = Date.now()
        broadcast(room)
      }
    }

    socket.on('leave', done => {
      depart(true)
      if (typeof done === 'function') done()
    })

    // Allow a client that went offline to forfeit cleanly without rejoining play.
    socket.on('forfeit', (ticket, done) => {
      if (!allowHit(events, 'forfeit', 10_000, 10)) {
        if (typeof done === 'function') done(false)
        return
      }
      const found = findTicket(rooms, ticket)
      if (!found) {
        if (typeof done === 'function') done(false)
        return
      }
      const [room, seat] = found
      const oldSocket = seat.socket
      seat.socket = undefined
      if (oldSocket) oldSocket.disconnect()
      forfeitSeat(room, seat)
      if (typeof done === 'function') done(true)
    })

    socket.on('disconnect', () => depart(false))
  })
}
