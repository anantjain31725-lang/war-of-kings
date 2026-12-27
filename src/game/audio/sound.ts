import { Howl, Howler } from 'howler'
import { useOptions } from '../../store/settings'
import { clash, impact, landing, transformIn, transformOut, type Sequence } from '../combat/timeline'

const sprite: Record<string, [number, number]> = {
  slash:[0,1150], parry:[0,329], shield:[1790,780], heavy:[4540,1050], armor:[5870,620],
  step:[8090,600], horse:[9760,1800], fall:[11930,1490], check:[13900,1480], victory:[15900,2510],
}
let score: Howl | undefined
let field: Howl | undefined
let effects: Howl | undefined
function mix() {
  const s = useOptions.getState()
  Howler.mute(s.muted)
  Howler.volume(s.master)
  score?.volume(s.music)
  field?.volume(s.ambient)
  effects?.volume(s.combat)
}
export function unlockAudio() {
  if (effects || Howler.noAudio) return
  const track = (name: string, loop: boolean) => new Howl({
    src: [import.meta.env.BASE_URL + 'assets/audio/' + name + '.mp3'], loop, sprite: loop ? {} : sprite,
    onloaderror: () => console.warn('Audio unavailable', name),
  })
  score = track('score',true)
  field = track('wind',true)
  effects = track('foley',false)
  mix()
  score.play()
  field.play()
  useOptions.subscribe(mix)
}
export function cue(sound: string) {
  if (effects?.state() === 'loaded' && !useOptions.getState().muted) effects.play(sound)
}
export function playSequence(seq: Sequence) {
  const timers: ReturnType<typeof setTimeout>[] = []
  const { move, duration, living } = seq
  const mapT = (u: number) => living ? transformIn + u * (transformOut - transformIn) : u
  const atRaw = (t: number, sound: string) => {
    timers.push(setTimeout(() => cue(sound), Math.max(0,seq.start + duration*t - performance.now())))
  }
  const at = (u: number, sound: string) => atRaw(mapT(u), sound)
  if (living) {
    atRaw(0.02, 'armor')
    atRaw(transformOut + 0.02, 'armor')
  }
  if (duration > 150) {
    at(.02, move.piece === 'n' ? 'horse' : 'armor')
    if (move.piece !== 'n') at(.18, 'step')
  }
  if (move.captured) {
    const heavy = ['b','r','n'].includes(move.piece)
    if (seq.cinematic && move.piece!=='n') {
      at(clash,'parry')
      at(clash,'shield')
      at(.405,'armor')
    }
    at(impact,'slash')
    if (heavy) at(impact,'heavy')
    if (duration > 700) at(landing-.025,'fall')
  } else if (duration <= 150) atRaw(0,'step')
  if (seq.finale) atRaw(1 + .44 * seq.finale/duration,'victory')
  else if (move.san.endsWith('+')) at(.88,'check')
  return () => timers.forEach(clearTimeout)
}
