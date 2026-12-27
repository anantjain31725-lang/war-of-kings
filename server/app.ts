import { createServer } from 'node:http'
import { Server } from 'socket.io'
import type { ClientEvents, ServerEvents } from '../src/multiplayer/protocol'
import { serveRooms, type RoomLimits } from './rooms'

export function createBattleServer(limits?: Partial<RoomLimits>) {
  const origins = (process.env.ALLOWED_ORIGINS ?? '').split(',').map(value => value.trim()).filter(Boolean)
  const local = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i
  const allowed = (origin?: string) => !origin || local.test(origin) || origins.includes(origin)
  const http = createServer((request, response) => {
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Cache-Control', 'no-store')
    if (pathname === '/health') response.end('OK')
    else response.writeHead(404).end()
  })
  const io = new Server<ClientEvents, ServerEvents>(http, {
    cors: { origin: (origin, done) => done(null, allowed(origin)) },
    allowRequest: (request, done) => done(null, allowed(request.headers.origin)),
    maxHttpBufferSize: 4096,
    pingTimeout: 20_000,
    pingInterval: 10_000,
  })
  serveRooms(io, limits)
  return { http, io }
}
