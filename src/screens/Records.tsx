import { useState } from 'react'
import { exportPgn, readGame } from '../game/engine/rules'
import { start, useMatch } from '../store/match'

export function download() {
  const {game,result} = useMatch.getState()
  const url = URL.createObjectURL(new Blob([exportPgn(game,result)], {type:'application/x-chess-pgn'}))
  const a = document.createElement('a')
  a.href = url
  a.download = 'war-of-kings.pgn'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}

export function Records({close}: {close:()=>void}) {
  const {game,result,config} = useMatch()
  const [format,setFormat] = useState<'pgn'|'fen'>('pgn')
  const [value,setValue] = useState(()=>exportPgn(game,result))
  const [feedback,setFeedback] = useState('')
  function load() {
    try {
      const next = readGame(value,format)
      start(config,next)
      close()
    } catch (err) { setFeedback(err instanceof Error ? err.message : 'Invalid game') }
  }
  return <>
    <div className="choices">{(['pgn','fen'] as const).map(f=>
      <button key={f} className={format===f?'chosen':''} onClick={()=>{
        setFormat(f)
        setValue(f==='pgn'?exportPgn(game,result):game.fen())
        setFeedback('')
      }}>{f.toUpperCase()}</button>)}</div>
    <textarea aria-label="Game data" value={value} onChange={e=>setValue(e.target.value)} readOnly={config.mode==='online'} rows={6} spellCheck={false}/>
    <div className="flex justify-between gap-3 my-3">
      <button className="link-btn" onClick={download}>Download PGN</button>
      <button className="link-btn" onClick={async ()=>{
        try { await navigator.clipboard.writeText(value); setFeedback('Copied') }
        catch { setFeedback('Select the text above and press Ctrl+C.') }
      }}>Copy {format.toUpperCase()}</button>
    </div>
    {feedback && <p role="status">{feedback}</p>}
    {config.mode!=='online' && <button className="gold" onClick={load}>Replace game from {format.toUpperCase()}</button>}
  </>
}
