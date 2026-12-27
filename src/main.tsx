import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { Menu } from './screens/Menu'
import { Game } from './screens/Game'
import { useMatch, receiveRoom, checkClock, saveMatch, skip } from './store/match'
import { useOptions } from './store/settings'
import { online } from './multiplayer'
import { playSequence, unlockAudio, cue } from './game/audio/sound'
import '@fontsource/cinzel/latin-600.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/source-sans-3/latin-400.css'
import '@fontsource/source-sans-3/latin-600.css'
import './styles.css'

function App() {
  const active = useMatch(s => s.active)
  const sequence = useMatch(s => s.sequence)
  const result = useMatch(s => s.result)
  const reduced = useOptions(s=>s.reduced)
  useEffect(()=>{
    const unsubscribe = online.subscribe(receiveRoom, notice=>useMatch.setState({notice}))
    const check = () => {
      checkClock()
      if (document.hidden) { skip(); saveMatch() }
    }
    const keyboard = (event:KeyboardEvent) => {
      if ((event.code==='Space' || event.code==='Escape') && useMatch.getState().sequence && !document.querySelector('dialog[open]')) {
        event.preventDefault()
        skip()
      }
    }
    const stopOpt = useOptions.subscribe((state, prev) => {
      if ((state.reduced && !prev.reduced) || (state.fast && !prev.fast)) skip()
    })
    const tick = setInterval(checkClock,200)
    window.addEventListener('pagehide',saveMatch)
    document.addEventListener('visibilitychange',check)
    document.addEventListener('keydown',keyboard)
    return ()=>{
      clearInterval(tick)
      stopOpt()
      unsubscribe()
      window.removeEventListener('pagehide',saveMatch)
      document.removeEventListener('visibilitychange',check)
      document.removeEventListener('keydown',keyboard)
    }
  },[])
  useEffect(()=>{
    if (!sequence) return
    const stop = playSequence(sequence)
    const duration = sequence.start + sequence.duration + sequence.finale - performance.now()
    const timer = setTimeout(()=>skip(sequence), document.hidden ? 0 : Math.max(duration,0))
    return ()=>{ clearTimeout(timer); stop() }
  },[sequence])
  useEffect(()=>{
    if (result?.winner && !sequence?.finale) cue('victory')
  },[result]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className={reduced?'reduced':''} onPointerDown={unlockAudio} onKeyDown={unlockAudio}>
    {active ? <Game/> : <Menu/>}
  </div>
}

createRoot(document.getElementById('root')!).render(<App/>)
