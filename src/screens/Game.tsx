import { lazy, Suspense, useEffect, useState, useRef, memo } from 'react'
import {
  ArrowLeft, ArrowLeftRight, Settings as Gear, RotateCcw, FastForward, Camera, Eye,
  Flag, Handshake, History, FileText, Undo2, BookOpen, SkipForward, Shield, Swords,
  LayoutGrid, Box, MoreHorizontal,
} from 'lucide-react'
import { type Color, type Move } from 'chess.js'
import { useShallow } from 'zustand/react/shallow'
import { online } from '../multiplayer'
import { useMatch, start, menu, undo, skip, resign, agreeDraw, clocks, play } from '../store/match'
import { useOptions } from '../store/settings'
import { other, promotions, sideName, units } from '../game/engine/rules'
import { useViewport } from '../hooks/useViewport'
import { IconButton, Modal, Utilities, formatTime } from '../components/Controls'
import { ChessGlyph, pieceTitles } from '../components/ChessIcons'
import { Minimap } from '../components/Minimap'
import { Settings } from './Settings'
import { Guide } from './Menu'
import { Records, download } from './Records'
import { BattlefieldBoundary } from '../game/BattlefieldBoundary'

const Battlefield = lazy(()=>import('../game/Battlefield'))

const Player = memo(function Player({color, compact = false}:{color: Color, compact?: boolean}) {
  const { turn,config,history } = useMatch(useShallow(s => ({
    turn: s.sequence?.move.color ?? s.game.turn(), config: s.config, history: s.history,
  })))
  const [now,setNow] = useState(Date.now)
  useEffect(()=>{
    if (!config.minutes) return
    const timer = setInterval(()=>setNow(Date.now()),200)
    return ()=>clearInterval(timer)
  },[config.minutes])
  const active = turn === color
  const player = config.mode === 'local' ? color==='w' ? 'Player 1' : 'Player 2' :
    config.side===color ? 'You' : config.mode === 'ai' ? 'AI · '+config.level : 'Opponent'
  const captured = history.filter(m=>m.color===color && m.captured)
  return <div className={'player '+color+(active?' current':'')+(compact?' compact':'')}>
    <div className="shield"><Shield size={compact ? 28 : 37}/><span>♚</span></div>
    <div className="player-info">
      <div className="player-label">{player}{active && <i/>}</div>
      <h3>{sideName[color]}</h3>
      {captured.length>0 && (
        <div aria-label="Captured pieces" className="taken">
          {compact && captured.length > 5
            ? <span className="taken-count">+{captured.length} captured</span>
            : captured.map((m,i)=><ChessGlyph key={i} type={m.captured!} color={other(color)} size={compact ? 14 : 18}/>)}
        </div>
      )}
    </div>
    {config.minutes>0 && <time>{formatTime(Math.ceil(clocks(useMatch.getState(),now)[color]/1000)*1000)}</time>}
  </div>
})

function LedgerRows({moves}:{moves:Move[]}) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(()=>{ if (list.current) list.current.scrollTop = list.current.scrollHeight },[moves])
  const rows = new Map<number,{w?:string,b?:string}>()
  for (const move of moves) {
    const number = Number(move.before.split(' ')[5])
    rows.set(number,{...rows.get(number),[move.color]:move.san})
  }
  return <div className="ledger-scroll" ref={list}>
    {!rows.size && <p>Awaiting first move</p>}
    {rows.size > 0 && <div className="ledger-columns"><span>Move</span><span>White</span><span>Black</span></div>}
    {[...rows.entries()].map(([n,row])=><div className="move" key={n}><span>{n}.</span><b>{row.w || '…'}</b><b>{row.b}</b></div>)}
  </div>
}

function Ledger({moves}:{moves:Move[]}) {
  return <aside className="ledger">
    <h3>Move history</h3>
    <LedgerRows moves={moves}/>
  </aside>
}

function ResultScreen() {
  const {result,started,ended,history,room} = useMatch()
  if (!result) return null
  const waiting = room?.rematch.includes(room.color)
  return <Modal title={result.winner ? sideName[result.winner] + ' wins' : 'Draw'}>
    <p className="text-center">{result.reason} · {formatTime(ended-started)} · {history.length} {history.length===1?'move':'moves'}</p>
    <button className="gold" disabled={waiting || !!room && !room.opponentConnected} onClick={()=>start()}>
      {room && !room.opponentConnected ? 'Opponent offline' : waiting?'Waiting for opponent':'Rematch'}
    </button>
    <button className="steel my-3" onClick={menu}>Main menu</button>
    <button className="link-btn block mx-auto" onClick={download}>Export PGN</button>
  </Modal>
}

const panels = {
  settings:'Settings', guide:'How to play', records:'Game records', history:'Move history',
  more:'Battle controls', restart:'Restart battle?', resign:'Resign?', draw:'Agree to a draw?', exit:'Leave room?',
}
type Panel = keyof typeof panels

function HoverPiece() {
  const hovered = useMatch(s => s.hovered)
  const hoveredPiece = useMatch(useShallow(s => s.hovered && !s.sequence ? s.game.get(s.hovered) : null))
  const showHoverName = useOptions(o=>o.showHoverName)
  if (!hovered || !hoveredPiece || !showHoverName) return null
  return <div className="hover-pill" aria-live="off">
      <ChessGlyph type={hoveredPiece.type} color={hoveredPiece.color} size={18}/>
      <strong>{hoveredPiece.color === 'w' ? 'White' : 'Black'} {pieceTitles[hoveredPiece.type]}</strong>
      <span>{hovered}</span>
    </div>
}

export function Game() {
  const s = useMatch(useShallow(({ hovered: _hovered, ...state }) => state))
  const viewport = useViewport()
  const {game,history,sequence,config,room,result,promotion,selected,notice} = s
  const [panel,setPanel] = useState<Panel|null>(null)
  const [ledger,setLedger] = useState(true)
  const fast = useOptions(o=>o.fast)
  const pieceStyle = useOptions(o=>o.pieceStyle)
  const boardView = useOptions(o=>o.boardView)
  const showMinimap = useOptions(o=>o.showMinimap)
  const selectedPiece = selected ? game.get(selected) : null
  const set = useMatch.setState
  const close = ()=>setPanel(null)
  const top = s.flipped ? 'w' : 'b'
  const turn = sequence?.move.color ?? game.turn()
  const status = s.spectate ? 'Spectator mode' : sequence?.finale && result ? 'Checkmate' :
    sequence?.move.captured ? 'In combat' : game.inCheck() ? 'Check' :
    s.thinking ? 'AI thinking' : selectedPiece && selected ? pieceTitles[selectedPiece.type] + ' · ' + units[selectedPiece.type] + ' · ' + selected : sideName[turn] + ' to move'
  const waiting = room && !room.started
  const confirm = {restart:()=>start(),resign,draw:agreeDraw,exit:menu}
  const showSkip = !!(sequence && (sequence.battle || sequence.finale > 0))
  const cinematic = !!(sequence && (sequence.cinematic || (!sequence.battle && sequence.finale > 0)))
  const effectiveView = boardView === 'auto' ? (viewport.isPortraitNarrow ? '2d' : '3d') : boardView
  const is2D = effectiveView === '2d'
  const showCaptureOverlay = is2D && showSkip && pieceStyle !== 'classic'
  const show3DCanvas = !is2D || showCaptureOverlay
  const toggleView = () => useOptions.getState().update({ boardView: is2D ? '3d' : '2d' })
  useEffect(() => {
    // Warm warrior GLBs in memory on 2D matches so the first Living Chess capture starts immediately.
    if (is2D && pieceStyle !== 'classic') {
      void import('../game/pieces').then(({ preloadWarriors }) => preloadWarriors()).catch(() => {})
    }
  }, [is2D, pieceStyle])

  const sharedModals = <>
    {waiting && <Modal title="Waiting for opponent" close={menu}>
      <p>Send this code to the other player.</p>
      <strong className="roomcode">{room.code}</strong>
      <button className="gold" onClick={async ()=>{
        try { await navigator.clipboard.writeText(room.code); set({notice:'Room code copied'}) }
        catch { set({notice:'Select the code above and press Ctrl+C.'}) }
      }}>Copy code</button>
      {notice && <p>{notice}</p>}
    </Modal>}
    {promotion && !result && <Modal title="Choose promotion" close={()=>set({promotion:null})}>
      <div className="choices promotion">{promotions.map(p=>
        <button key={p} aria-label={'Promote to '+p} onClick={()=>play(promotion.from,promotion.to,p)}>
          <ChessGlyph type={p} color={game.turn()} size={42}/>
          <span className="promo-name">{pieceTitles[p]}</span>
        </button>)}</div>
    </Modal>}
    {result && !sequence && <ResultScreen/>}
    {panel && (!result || sequence) && <Modal title={panels[panel]} close={close}>
      {panel==='settings' && <Settings/>}
      {panel==='guide' && <Guide/>}
      {panel==='records' && <Records close={close}/>}
      {panel==='history' && <div className="mobile-ledger"><LedgerRows moves={history}/></div>}
      {panel==='more' && <div className="more-sheet">
        <button className="steel" onClick={() => { useOptions.getState().update({ fast: !fast }); close() }}>
          <FastForward size={18}/> Fast play: {fast ? 'On' : 'Off'}
        </button>
        {!is2D && <>
          <button className="steel" onClick={() => { set({ resetCamera: s.resetCamera + 1, spectate: false }); close() }}>
            <Camera size={18}/> Reset camera
          </button>
          <button className="steel" onClick={() => { set({ spectate: !s.spectate, selected: null }); close() }}>
            <Eye size={18}/> Spectator: {s.spectate ? 'On' : 'Off'}
          </button>
        </>}
        {!room && <button className="steel" onClick={() => setPanel('restart')}><RotateCcw size={18}/> Restart battle</button>}
        {config.mode !== 'ai' && <button className="steel" disabled={!!room?.drawOffer}
          onClick={() => { close(); if (room) agreeDraw(); else setPanel('draw') }}><Handshake size={18}/> Offer draw</button>}
        <button className="steel" onClick={() => setPanel('resign')}><Flag size={18}/> Resign</button>
        <button className="steel" onClick={() => setPanel('guide')}><BookOpen size={18}/> How to play</button>
        {viewport.isMobile && <button className="steel" onClick={() => setPanel('records')}><FileText size={18}/> PGN / FEN records</button>}
      </div>}
      {panel in confirm && <>
        <p>{panel==='restart' ? 'Your current game will be replaced.' : panel==='draw' ? 'Both players must agree to end the game.' : panel==='exit' && room && !room.connected ? 'You are offline. Leaving will attempt to forfeit your seat if the server is reachable.' : 'Your opponent will win this match.'}</p>
        <button className="gold" onClick={()=>{close();confirm[panel as keyof typeof confirm]()}}>Confirm</button>
        <button className="link-btn mt-4" onClick={close}>Cancel</button>
      </>}
    </Modal>}
  </>

  if (viewport.isMobile) {
    const modeClass = viewport.isPortraitNarrow ? 'mobile-portrait' : 'mobile-landscape'
    return <main className={`game mobile ${modeClass}${cinematic ? ' cinematic' : ''}${is2D ? ' view-2d' : ' view-3d'}`}>
      {show3DCanvas && (
        <div className={is2D ? 'cinematic-overlay' : 'mobile-3d-bg'}>
          <BattlefieldBoundary onReturnToMenu={() => { if (is2D) skip(); else menu() }}>
            <Suspense fallback={<div className="loading">Entering the courtyard…</div>}><Battlefield/></Suspense>
          </BattlefieldBoundary>
        </div>
      )}
      {!is2D && <div className="vignette"/>}

      {viewport.isPortraitNarrow ? (
        <div className="m-portrait-shell">
          <header className="m-topbar">
            <div className="m-group">
              <IconButton label="Main menu" icon={ArrowLeft} onClick={()=>room?.started&&!result?setPanel('exit'):menu()}/>
              <IconButton label="Settings" icon={Gear} onClick={()=>setPanel('settings')}/>
              <Utilities/>
            </div>
            <div className="m-group">
              <button type="button" className="m-view-btn" aria-label={is2D ? 'Switch to 3D view' : 'Switch to 2D board'} onClick={toggleView}>
                {is2D ? <><Box size={16}/>3D</> : <><LayoutGrid size={16}/>2D</>}
              </button>
              <IconButton label="Move history" icon={History} onClick={()=>setPanel('history')}/>
              <IconButton label="More controls" icon={MoreHorizontal} onClick={()=>setPanel('more')}/>
            </div>
          </header>

          <div className="m-player-bar"><Player color={top} compact/></div>

          <div className={'m-turn'+(game.inCheck()?' check':'')} aria-live="polite">
            {selectedPiece ? <ChessGlyph type={selectedPiece.type} color={selectedPiece.color} size={18}/> : <Swords size={15}/>}
            <span>{status}</span>
          </div>
          {room && !waiting && <div className="m-room">Room {room.code}{!room.connected?' · Reconnecting…':!room.opponentConnected?' · Opponent disconnected':''}</div>}
          {notice && <button className="m-toast" onClick={()=>set({notice:''})}>{notice} ×</button>}
          {room?.drawOffer && !result && <div className="m-offer">
            {room.drawOffer===room.color ? 'Draw offered' : <>Accept draw?
              <button onClick={()=>online.replyDraw(true)}>Yes</button><button onClick={()=>online.replyDraw(false)}>No</button></>}
          </div>}

          <div className={is2D ? 'm-board-stage' : 'm-board-stage m-board-3d-spacer'}>
            {is2D && <Minimap variant="full"/>}
          </div>

          <div className="m-player-bar"><Player color={other(top)} compact/></div>

          <footer className="m-dock">
            <div className="m-dock-actions">
              {!room && <IconButton label="Undo" disabled={!history.length || !!result} icon={Undo2} onClick={undo}/>}
              <IconButton label="Flip board" icon={ArrowLeftRight} onClick={()=>set({flipped:!s.flipped})}/>
            </div>
          </footer>
        </div>
      ) : (
        <div className="m-land-shell">
          <div className="m-land-rail left-rail">
            <div className="m-land-tools">
              <IconButton label="Main menu" icon={ArrowLeft} onClick={()=>room?.started&&!result?setPanel('exit'):menu()}/>
              <IconButton label="Settings" icon={Gear} onClick={()=>setPanel('settings')}/>
              <Utilities/>
              <IconButton label="Move history" icon={History} onClick={()=>setPanel('history')}/>
            </div>
            <Player color={top} compact/>
            <Player color={other(top)} compact/>
          </div>
          <div className={is2D ? 'm-land-board' : 'm-land-board m-board-3d-spacer'}>
            {is2D && <Minimap variant="full"/>}
          </div>
          <div className="m-land-rail right-rail">
            <div className={'m-turn'+(game.inCheck()?' check':'')} aria-live="polite">
              {selectedPiece ? <ChessGlyph type={selectedPiece.type} color={selectedPiece.color} size={18}/> : <Swords size={15}/>}
              <span>{status}</span>
            </div>
            {room && !waiting && <div className="m-room">Room {room.code}{!room.connected?' · Reconnecting…':!room.opponentConnected?' · Opponent off':''}</div>}
            {notice && <button className="m-toast" onClick={()=>set({notice:''})}>{notice} ×</button>}
            {room?.drawOffer && !result && <div className="m-offer">
              {room.drawOffer===room.color ? 'Draw offered' : <>Draw?
                <button onClick={()=>online.replyDraw(true)}>Yes</button><button onClick={()=>online.replyDraw(false)}>No</button></>}
            </div>}
            <button type="button" className="m-view-btn w-full" aria-label={is2D ? 'Switch to 3D view' : 'Switch to 2D board'} onClick={toggleView}>
              {is2D ? <><Box size={16}/>3D view</> : <><LayoutGrid size={16}/>2D board</>}
            </button>
            <div className="m-land-actions">
              {!room && <IconButton label="Undo" disabled={!history.length || !!result} icon={Undo2} onClick={undo}/>}
              <IconButton label="Flip board" icon={ArrowLeftRight} onClick={()=>set({flipped:!s.flipped})}/>
              <IconButton label="More controls" icon={MoreHorizontal} onClick={()=>setPanel('more')}/>
            </div>
          </div>
        </div>
      )}

      {showSkip && (!is2D || showCaptureOverlay) && <button className="skip mobile-skip" onClick={()=>skip()}><SkipForward size={18}/> Skip</button>}
      {sharedModals}
    </main>
  }

  return <main className={`game${cinematic ? ' cinematic' : ''}${is2D ? ' view-2d' : ' view-3d'}`}>
    {show3DCanvas ? (
      <div className={is2D ? 'cinematic-overlay' : undefined} style={is2D ? undefined : { position: 'absolute', inset: 0 }}>
        <BattlefieldBoundary onReturnToMenu={is2D ? skip : menu}>
          <Suspense fallback={<div className="loading">Entering the courtyard…</div>}><Battlefield/></Suspense>
        </BattlefieldBoundary>
      </div>
    ) : (
      <div className="desktop-2d-stage"><Minimap variant="full"/></div>
    )}
    {!is2D && <div className="vignette"/>}
    <div className="game-tools left">
      <IconButton label="Main menu" icon={ArrowLeft} onClick={()=>room?.started&&!result?setPanel('exit'):menu()}/>
      <IconButton label="Settings" icon={Gear} onClick={()=>setPanel('settings')}/>
      <Utilities/>
    </div>
    <div className="game-tools right">
      {!is2D && <IconButton label="2D minimap" icon={LayoutGrid} active={showMinimap} onClick={()=>useOptions.getState().update({showMinimap:!showMinimap})}/>}
      <IconButton label="More controls" icon={MoreHorizontal} onClick={()=>setPanel('more')}/>
      <IconButton label="Game records" icon={FileText} onClick={()=>setPanel('records')}/>
      <IconButton label="Move history" icon={History} active={ledger} onClick={()=>setLedger(!ledger)}/>
    </div>
    <div className="players top"><Player color={top}/></div>
    <div className="players bottom"><Player color={other(top)}/></div>
    <div aria-live="polite" className={'turn '+(game.inCheck()?'check':'')}><Swords size={16}/>{status}</div>
    {!is2D && <HoverPiece/>}
    {ledger && <Ledger moves={history}/>}
    {showMinimap && !cinematic && !is2D && <Minimap/>}
    {room && !waiting && <div className="room">Room {room.code} {!room.connected?' · Reconnecting…':!room.opponentConnected?' · Opponent disconnected':''}</div>}
    {notice && <button className="toast" onClick={()=>set({notice:''})}>{notice} ×</button>}
    {room?.drawOffer && !result && <div className="offer">
      {room.drawOffer===room.color ? 'Draw offered' : <>Accept draw?
        <button onClick={()=>online.replyDraw(true)}>Yes</button><button onClick={()=>online.replyDraw(false)}>No</button></>}
    </div>}
    {!room && <div className="actions">
      <IconButton label="Undo" disabled={!history.length || !!result} icon={Undo2} onClick={undo}/>
    </div>}
    <div className="camera-tools">
      <IconButton label={is2D ? 'Switch to 3D view' : 'Switch to 2D board'} icon={is2D ? Box : LayoutGrid} onClick={toggleView}/>
      <IconButton label="Flip board" icon={ArrowLeftRight} onClick={()=>set({flipped:!s.flipped})}/>
    </div>
    {showSkip && (!is2D || showCaptureOverlay) && <button className="skip" onClick={()=>skip()}><SkipForward size={16}/> Skip <kbd>Space</kbd></button>}
    {sharedModals}
  </main>
}
