// @vitest-environment node
import { once } from 'node:events'
import { Chess, type Square } from 'chess.js'
import { io as connect } from 'socket.io-client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createBattleServer } from '../server/app'
import { createOnlineClient, type RoomState } from '../src/multiplayer'

let server: ReturnType<typeof createBattleServer>
let url: string
const cleanup: (() => void)[] = []

beforeEach(async () => {
  server = createBattleServer()
  server.http.listen(0, '127.0.0.1')
  await once(server.http, 'listening')
  const address = server.http.address()
  if (!address || typeof address === 'string') throw new Error('Missing test port')
  url = 'http://127.0.0.1:' + address.port
})

afterEach(async () => {
  for (const close of cleanup.splice(0)) close()
  await server.io.close()
})

function player(cache = new Map<string, string>()) {
  const client = createOnlineClient(url, {
    getItem: key => cache.get(key) ?? null,
    setItem: (key, data) => cache.set(key, data),
    removeItem: key => cache.delete(key),
  })
  const errors: string[] = []
  let room: RoomState | null = null
  const unsubscribe = client.subscribe(next => { room = next }, message => errors.push(message))
  cleanup.push(unsubscribe, client.leave)
  return { client, errors, cache, room: () => room }
}

function until(test: () => boolean | undefined) {
  return vi.waitFor(() => expect(test()).toBe(true), { timeout: 3000, interval: 10 })
}

async function pair() {
  const white = player()
  const black = player()
  white.client.create()
  await until(() => white.client.hasSession() && !!white.room())
  const code = white.room()!.code
  expect(code).toMatch(/^[A-Z2-9]{6}$/)
  black.client.join(' ' + code.toLowerCase() + ' ')
  await until(() => white.room()?.started && black.room()?.started)
  expect(white.room()?.color).toBe('w')
  expect(black.room()?.color).toBe('b')
  expect(white.room()).not.toHaveProperty('token')
  return { white, black, code }
}

test('validates seats, turns and legality, and synchronizes a checkmate PGN', async () => {
  const { white, black, code } = await pair()
  const extra = player()
  extra.client.join(code)
  await until(() => extra.errors.length === 1)
  expect(extra.client.hasSession()).toBe(false)
  black.client.move('e7', 'e5')
  white.client.move('e2', 'e5')
  await until(() => white.errors.length === 1 && black.errors.length === 1)
  expect(white.room()?.fen).toBe(new Chess().fen())
  expect(black.room()?.ply).toBe(0)

  const moves: [Square, Square][] = [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']]
  for (const [index, [from, to]] of moves.entries()) {
    const side = index % 2 ? black : white
    side.client.move(from, to)
    await until(() => white.room()?.ply === index + 1 && black.room()?.ply === index + 1)
  }
  expect(black.room()?.result).toEqual({ reason: 'Checkmate', winner: 'b' })
  expect(black.room()?.pgn).toBe(white.room()?.pgn)
  const replay = new Chess()
  replay.loadPgn(black.room()!.pgn)
  expect(replay.fen()).toBe(white.room()?.fen)
  expect(replay.isCheckmate()).toBe(true)
  expect(replay.getHeaders().Result).toBe('0-1')
})

test('rejects a stale action and resumes the same seat after a transport interruption', async () => {
  const { white, black } = await pair()
  white.client.move('e2', 'e4')
  white.client.resign() // Same ply was already used to move.
  await until(() => black.room()?.ply === 1 && white.errors.length === 1)
  expect(black.room()?.result).toBeNull()
  const [socket] = server.io.sockets.sockets.values()
  socket.conn.close()
  await until(() => white.room()?.connected === false && black.room()?.opponentConnected === false)
  black.client.move('e7', 'e5')
  await until(() => white.room()?.connected && white.room()?.ply === 2 && black.room()?.opponentConnected)
  expect(white.room()?.fen).toBe(black.room()?.fen)
  expect(white.room()?.color).toBe('w')
})

test('rejects a forged ticket, replaces the old connection on reload and forfeits on exit', async () => {
  const { white, black } = await pair()
  const forged = new Map(white.cache)
  for (const [key, value] of forged) forged.set(key, JSON.stringify({ ...JSON.parse(value), token: 'wrong' }))
  const stranger = player(forged)
  stranger.client.resume()
  await until(() => stranger.errors.length === 1)
  expect(stranger.room()).toBeNull()
  expect(stranger.client.hasSession()).toBe(false)

  const replacement = player(new Map(white.cache))
  replacement.client.resume()
  await until(() => replacement.room()?.color === 'w' && !white.room())
  expect(replacement.room()?.fen).toBe(black.room()?.fen)
  replacement.client.leave()
  await until(() => black.room()?.result?.winner === 'b')
  expect(black.room()?.result?.reason).toBe('Resignation')
  expect(black.room()?.opponentConnected).toBe(false)
})

test('draw replies require the opposing seat and a rematch swaps armies exactly once', async () => {
  const { white, black } = await pair()
  white.client.offerDraw()
  await until(() => black.room()?.drawOffer === 'w')
  white.client.replyDraw(true)
  await until(() => white.errors.length === 1)
  black.client.replyDraw(false)
  await until(() => white.room()?.drawOffer === null)
  black.client.offerDraw()
  await until(() => white.room()?.drawOffer === 'b')
  white.client.replyDraw(true)
  await until(() => black.room()?.result?.reason === 'Draw by agreement')
  white.client.rematch()
  await until(() => black.room()?.rematch.includes('w'))
  black.client.rematch()
  await until(() => white.room()?.round === 2 && black.room()?.round === 2)
  expect(white.room()?.color).toBe('b')
  expect(black.room()?.color).toBe('w')
  expect(black.room()?.result).toBeNull()
  expect(black.room()?.fen).toBe(new Chess().fen())
  white.client.resign()
  await until(() => black.room()?.result?.winner === 'w')
})

test('ignores submitted FEN, PGN and color, and never lets a lone host play', async () => {
  const socket = connect(url)
  cleanup.push(() => socket.disconnect())
  const position = new Promise<RoomState>(resolve => socket.once('position', resolve))
  socket.emit('enter', { type: 'create' })
  const initial = await position
  const action = {
    type: 'move', round: 1, ply: 0, color: 'b',
    fen: 'invalid', pgn: '1. g4', from: 'e2', to: 'e4',
  }
  const rejected = new Promise<string>(resolve => socket.once('denied', resolve))
  socket.emit('play', action)
  expect(await rejected).toContain('opponent')
  const guest = player()
  guest.client.join(initial.code)
  await until(() => guest.room()?.started)
  socket.emit('play', action)
  await until(() => guest.room()?.ply === 1)
  const expected = new Chess()
  expected.move('e4')
  expect(guest.room()?.fen).toBe(expected.fen())
  expect(guest.room()?.pgn).toBe(expected.pgn())
})

test('offline leave forfeits cleanly via ticket and server rejects invalid forfeit tickets', async () => {
  const { white, black } = await pair()
  const badTicket = { code: black.room()!.code, token: '0'.repeat(48) }
  const helper = connect(url)
  cleanup.push(() => helper.disconnect())
  const deniedOk = await new Promise<boolean>(resolve => helper.emit('forfeit', badTicket, resolve))
  expect(deniedOk).toBe(false)
  expect(black.room()?.result).toBeNull()

  // Simulate white transport dropping before white explicitly leaves.
  const whiteSocket = [...server.io.sockets.sockets.values()].find(s => s.id !== helper.id)
  whiteSocket?.conn.close()
  await until(() => white.room()?.connected === false)
  white.client.leave()
  await until(() => black.room()?.result?.reason === 'Resignation' && black.room()?.result?.winner === 'b')
  expect(black.room()?.opponentConnected).toBe(false)
})

test('expires waiting, empty and idle rooms and enforces per-IP limits and failed-join rate limit', async () => {
  await server.io.close()
  server = createBattleServer({
    waitingTtlMs: 80,
    emptyTtlMs: 80,
    idleTtlMs: 140,
    sweepIntervalMs: 25,
    maxRoomsPerIp: 2,
    maxFailedJoinsPerMin: 2,
  })
  server.http.listen(0, '127.0.0.1')
  await once(server.http, 'listening')
  const address = server.http.address()
  if (!address || typeof address === 'string') throw new Error('Missing test port')
  url = 'http://127.0.0.1:' + address.port

  const host = player()
  host.client.create()
  await until(() => host.errors.length === 1 && !host.room())
  expect(host.errors[0]).toMatch(/expired/i)

  const a = player()
  const b = player()
  const c = player()
  a.client.create()
  b.client.create()
  await until(() => !!a.room() && !!b.room())
  c.client.create()
  await until(() => c.errors.length === 1)
  expect(c.errors[0]).toMatch(/too many/i)

  const guess = player()
  guess.client.join('ZZZZZ2')
  await until(() => guess.errors.length === 1)
  guess.client.join('ZZZZZ3')
  await until(() => guess.errors.length === 2)
  guess.client.join('ZZZZZ4')
  await until(() => guess.errors.length === 3)
  expect(guess.errors[2]).toMatch(/too many invalid/i)
})
