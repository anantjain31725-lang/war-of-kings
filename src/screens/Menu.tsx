import { useState } from 'react'
import { BookOpen, ScrollText, Settings2, Users, Globe2, Swords, Crown, Play, ChevronRight } from 'lucide-react'
import { levels, type Level } from '../ai/engine'
import { online } from '../multiplayer'
import { hasSave, initialConfig, restoreMatch, start, useMatch } from '../store/match'
import { Modal, Utilities } from '../components/Controls'
import { Settings } from './Settings'
import { units } from '../game/engine/rules'
import { ChessGlyph, pieceTitles } from '../components/ChessIcons'
import type { PieceSymbol } from 'chess.js'

const panels = {
  ai: 'Play against AI', local: 'Local multiplayer', online: 'Online multiplayer',
  settings: 'Settings', guide: 'How to play', credits: 'Credits',
}
type Panel = keyof typeof panels

function NewGame({mode}:{mode:'ai'|'local'}) {
  const [level,setLevel] = useState<Level>('Medium')
  const [side,setSide] = useState<'w'|'b'>('w')
  const [minutes,setMinutes] = useState(0)
  return <>
    {mode==='ai' ? <>
      <label className="setting">Difficulty
        <select value={level} onChange={e=>setLevel(e.target.value as Level)}>
          {Object.keys(levels).map(l=><option key={l}>{l}</option>)}
        </select>
      </label>
      <label className="setting">Your army
        <select value={side} onChange={e=>setSide(e.target.value as 'w'|'b')}>
          <option value="w">Silver Kingdom</option><option value="b">Crimson Dominion</option>
        </select>
      </label>
    </> : <p>Share this board with a second player. The Silver Kingdom moves first.</p>}
    <label className="setting">Time per player
      <select value={minutes} onChange={e=>setMinutes(+e.target.value)}>
        {[0,3,5,10,15,30].map(t=><option key={t} value={t}>{t ? t+' minutes':'Untimed'}</option>)}
      </select>
    </label>
    {hasSave() && <p>Starting a new battle replaces your saved match.</p>}
    <button className="gold mt-6" onClick={()=>start({...initialConfig,mode,level,side,minutes})}><Swords/>Start battle</button>
  </>
}

function Lobby() {
  const [code,setCode] = useState('')
  const notice = useMatch(s=>s.notice)
  if (import.meta.env.MODE === 'pages' && !import.meta.env.VITE_SERVER_URL) return <p>Online multiplayer requires a separately hosted room server. This public development preview supports AI and local multiplayer.</p>
  return <>
    <p>Share a private room code with your opponent. Both players must connect to the same game server.</p>
    {online.hasSession() && <button className="steel mb-3" onClick={online.resume}>Reconnect to room</button>}
    <button className="gold" onClick={online.create}>Create room</button>
    <div className="ornament my-6"><i/></div>
    <form onSubmit={e=>{ e.preventDefault(); online.join(code) }}>
      <input aria-label="Room code" value={code} placeholder="Room code" maxLength={6} autoComplete="off" onChange={e=>setCode(e.target.value.toUpperCase())}/>
      <button className="steel mt-3" disabled={code.length!==6}>Join room</button>
    </form>
    {notice && <p role="alert">{notice}</p>}
  </>
}

export function Guide() {
  const moves = {
    p:'Advances one square, or two on its first move. Captures diagonally. Promotes on the last rank.',
    n:'Leaps two squares along one axis and one across.',
    b:'Travels diagonally.', r:'Travels along ranks and files.', q:'Travels in any straight or diagonal line.',
    k:'Steps one square in any direction. Protect your commander.',
  }
  return <div className="guide">
    <p>Checkmate the enemy king. Select a warrior and then a destination. Gold dots mark legal moves and red rings mark captures. A combat scene always resolves the chess move.</p>
    {(['p','n','b','r','q','k'] as PieceSymbol[]).map(p=>
      <div className="unit" key={p}><span className="unit-glyph"><ChessGlyph type={p} color="w" size={28}/></span><div><strong>{pieceTitles[p]} · {units[p]}</strong><br/>{moves[p]}</div></div>)}
    <p>Castle by moving the king two squares. For en passant, move the pawn diagonally behind the enemy pawn immediately after its two-square advance.</p>
    <p>Draws are adjudicated automatically for stalemate, insufficient material, threefold repetition, and the fifty-move rule (rather than requiring manual claims).</p>
    <p>Drag to orbit, scroll to zoom and press Space or Escape to skip a sequence. Spectator mode frees the camera and pauses selection. Offline games save automatically when you leave.</p>
  </div>
}

export function Menu() {
  const [panel,setPanel] = useState<Panel|null>(null)
  const resume = hasSave()
  function close() {
    if (panel==='online' && !online.hasSession()) online.leave()
    setPanel(null)
    useMatch.setState({notice:''})
  }
  return <main className="menu">
    <div className="embers" aria-hidden="true">{Array.from({length:22},(_,i)=>
      <i key={i} style={{left: (i*17.39)%100+'%', animationDelay:-i*2.19+'s', animationDuration:(7+i%6)+'s'}}/>)}</div>
    <nav className="utilities"><Utilities/></nav>
    <div className="menu-column">
      <header className="wordmark">
        <div className="regalia"><Crown strokeWidth={1.3}/></div>
        <h1>War <em>of</em> Kings</h1>
        <div className="ornament"><i/></div>
      </header>
      <div className="modes">
        {resume && <button className="gold" onClick={restoreMatch}><Play/>Continue game<ChevronRight/></button>}
        {([['ai',Swords],['local',Users],['online',Globe2]] as const).map(([key,Icon])=>
          <button className={key==='ai'&&!resume?'gold':'steel'} key={key} onClick={()=>setPanel(key)}>
            <Icon/>{panels[key]}<ChevronRight/>
          </button>)}
      </div>
      <nav className="menu-links">
        {([['settings',Settings2],['guide',BookOpen],['credits',ScrollText]] as const).map(([key,Icon])=>
          <button key={key} onClick={()=>setPanel(key)}><Icon/>{panels[key]}</button>)}
      </nav>
    </div>
    {panel && <Modal title={panels[panel]} close={close}>
      {(panel==='ai'||panel==='local') && <NewGame mode={panel}/>}
      {panel==='settings' && <Settings/>}
      {panel==='online' && <Lobby/>}
      {panel==='guide' && <Guide/>}
      {panel==='credits' && <>
        <p>War of Kings combines six original warrior models and a custom castle courtyard with stone textures from Amal Kumar and Dimitrios Savva on Poly Haven.</p>
        <p>Original artwork by OpenAI ImageGen. Music, ambience and effects by OpenAI Sound. Typography by the Cinzel and Source Sans teams.</p>
        <p>Powered by Three.js, React Three Fiber, chess.js and Stockfish 19 Lite by the Stockfish contributors and Nathan Rugg.</p>
        <a className="link-btn" href={import.meta.env.BASE_URL + 'credits.txt'} target="_blank" rel="noreferrer">Licenses and credits</a>
      </>}
    </Modal>}
  </main>
}
