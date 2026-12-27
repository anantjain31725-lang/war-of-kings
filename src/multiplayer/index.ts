import type { PieceSymbol, Square } from 'chess.js'
import { io, type Socket } from 'socket.io-client'
import type { Action, Admission, ClientEvents, RoomState, ServerEvents, Ticket } from './protocol'

export type { RoomState } from './protocol'

type Listener = {
  update: (state: RoomState | null) => void
  error: (message: string) => void
}
type SessionStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type Connection = Socket<ServerEvents, ClientEvents>

const storageKey = 'war-of-kings:online'

function endpoint() {
  return import.meta.env.VITE_SERVER_URL || window.location.protocol + '//' + window.location.hostname + ':3210'
}

function tabStorage() {
  try {
    return window.sessionStorage
  } catch {
    return undefined
  }
}

function readTicket(storage?: SessionStore): Ticket | null {
  try {
    const entry = JSON.parse(storage?.getItem(storageKey) ?? 'null')
    if (typeof entry?.code === 'string' && typeof entry?.token === 'string') return entry
  } catch {
    // Ignore a corrupt tab session and allow a new match.
  }
  return null
}

export function createOnlineClient(url?: string, storage: SessionStore | undefined = tabStorage()) {
  const listeners = new Set<Listener>()
  let connection: Connection | null = null
  let current: RoomState | null = null
  let ticket = readTicket(storage)

  function remember(next: Ticket | null) {
    ticket = next
    try {
      if (next) storage?.setItem(storageKey, JSON.stringify(next))
      else storage?.removeItem(storageKey)
    } catch {
      // Socket reconnection still works in memory if storage is disabled.
    }
  }

  function update(state: RoomState | null) {
    current = state
    for (const listener of listeners) listener.update(state)
  }

  function report(message: string) {
    for (const listener of listeners) listener.error(message)
  }

  function close(forfeit: boolean) {
    const socket = connection
    const pending = ticket
    connection = null
    socket?.removeAllListeners()
    if (forfeit && socket?.connected) {
      socket.timeout(2000).emit('leave', () => socket.disconnect())
    } else {
      socket?.disconnect()
      if (forfeit && pending) {
        // Attempt a single bounded forfeit when leaving while the active transport is down.
        const cleanupSocket: Connection = io(url ?? endpoint(), {
          autoConnect: false,
          forceNew: true,
          reconnection: false,
          timeout: 2500,
        })
        const finishCleanup = () => {
          cleanupSocket.removeAllListeners()
          cleanupSocket.disconnect()
        }
        cleanupSocket.once('connect', () => {
          cleanupSocket.timeout(2000).emit('forfeit', pending, finishCleanup)
        })
        cleanupSocket.once('connect_error', finishCleanup)
        cleanupSocket.connect()
      }
    }
    remember(null)
    update(null)
  }

  function open(request: Admission) {
    if (connection) {
      if (request.type === 'resume') connection.connect()
      else report('Leave the current room first.')
      return
    }
    const socket: Connection = io(url ?? endpoint(), {
      autoConnect: false,
      forceNew: true,
      timeout: 6000,
      reconnectionAttempts: 5,
    })
    connection = socket
    let admission = request
    let resumeRetries = 0
    socket.on('connect', () => {
      resumeRetries = 0
      socket.emit('enter', admission)
    })
    socket.on('seated', next => {
      remember(next)
      admission = { type: 'resume', ticket: next }
    })
    socket.on('position', update)
    socket.on('denied', (message, fatal) => {
      if (fatal) close(false)
      report(message)
    })
    socket.on('disconnect', () => {
      if (current) update({ ...current, connected: false })
    })
    socket.on('connect_error', () => {
      if (current) return // Socket.IO retries while the offline position stays visible.
      if (admission.type === 'resume' && resumeRetries < 2) {
        resumeRetries++
        return
      }
      socket.removeAllListeners()
      socket.disconnect()
      connection = null
      report('Cannot reach the room server. Check the connection and try again.')
    })
    socket.connect()
  }

  function play(action: Action) {
    if (!connection?.connected || !current?.connected) {
      report('Wait for the room to reconnect.')
      return
    }
    connection.emit('play', { ...action, round: current.round, ply: current.ply })
  }

  return {
    subscribe(update: Listener['update'], error: Listener['error']) {
      const listener = { update, error }
      listeners.add(listener)
      if (current) update(current)
      return () => { listeners.delete(listener) }
    },
    hasSession: () => !!ticket,
    create: () => open({ type: 'create' }),
    join: (code: string) => open({ type: 'join', code: code.trim().toUpperCase() }),
    resume() {
      if (ticket) open({ type: 'resume', ticket })
      else report('No saved room in this tab.')
    },
    leave: () => close(true),
    move: (from: Square, to: Square, promotion?: PieceSymbol) => play({ type: 'move', from, to, promotion }),
    resign: () => play({ type: 'resign' }),
    offerDraw: () => play({ type: 'offer' }),
    replyDraw: (accept: boolean) => play({ type: 'reply', accept }),
    rematch: () => play({ type: 'rematch' }),
    sync() {
      if (connection?.connected) connection.emit('sync')
      else if (ticket) open({ type: 'resume', ticket })
    },
  }
}

export const online = createOnlineClient()
