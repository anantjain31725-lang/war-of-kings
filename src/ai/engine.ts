import { Chess } from 'chess.js'

export const levels = {
  Beginner: { skill: 0, depth: 1, time: 160 },
  Easy: { skill: 3, depth: 4, time: 240 },
  Medium: { skill: 8, depth: 8, time: 550 },
  Hard: { skill: 14, depth: 13, time: 1100 },
  Expert: { skill: 20, depth: 22, time: 2600 },
}
export type Level = keyof typeof levels

export class Opponent {
  private worker?: Worker
  private timer?: ReturnType<typeof setTimeout>
  private request = 0

  cancel() {
    this.request++
    clearTimeout(this.timer)
    this.worker?.terminate()
    this.worker = undefined
  }

  search(game: Chess, level: Level, done: (uci: string, fallback: boolean) => void) {
    this.cancel()
    const ticket = this.request
    const settings = levels[level]
    const history = game.history({ verbose: true })
    const start = history[0]?.before ?? game.fen()
    const line = history.map(move => move.lan).join(' ')
    const legal = game.moves({ verbose: true })
    const resolve = (uci?: string) => {
      if (ticket !== this.request) return
      const move = legal.find(m => m.lan === uci)
      this.cancel()
      if (legal.length) done((move ?? legal[Math.floor(Math.random() * legal.length)]).lan, !move)
    }
    this.timer = setTimeout(resolve, 18000)
    try {
      const worker = new Worker(import.meta.env.BASE_URL + 'engine/stockfish.js')
      this.worker = worker
      worker.onerror = () => resolve()
      worker.onmessage = ({ data }) => {
        if (ticket !== this.request) return
        const text = String(data).trim()
        if (text === 'uciok') {
          worker.postMessage('setoption name Hash value 16')
          worker.postMessage('setoption name Skill Level value ' + settings.skill)
          worker.postMessage('isready')
        } else if (text === 'readyok') {
          worker.postMessage('position fen ' + start + (line ? ' moves ' + line : ''))
          worker.postMessage(`go depth ${settings.depth} movetime ${settings.time}`)
        } else if (text.startsWith('bestmove ')) resolve(text.split(' ')[1])
      }
      worker.postMessage('uci')
    } catch {
      resolve()
    }
  }
}
export const opponent = new Opponent()
