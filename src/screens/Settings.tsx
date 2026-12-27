import { useState } from 'react'
import { defaults, presets, useOptions, type BoardView, type Options, type PieceStyle, type Quality } from '../store/settings'

type Toggle = { [K in keyof Options]: Options[K] extends boolean ? K : never }[keyof Options]
type Slider = 'master'|'music'|'ambient'|'combat'|'speed'|'resolution'

function Check({name,label}: {name:Toggle,label:string}) {
  const s = useOptions()
  return <label className="setting">{label}<input type="checkbox" checked={s[name]} onChange={e=>s.update({[name]:e.target.checked})}/></label>
}
function Range({name,label,min=0,max=1,step=.01}: {name:Slider,label:string,min?:number,max?:number,step?:number}) {
  const s = useOptions()
  return <label className="setting">{label}<span>
    <input type="range" min={min} max={max} step={step} value={s[name]} onChange={e=>s.update({[name]:+e.target.value})}/>
    <output>{name==='speed' ? s[name]+'×' : Math.round(s[name]*100)+'%'}</output>
  </span></label>
}

export function Settings() {
  const s = useOptions()
  const [tab,setTab] = useState('Gameplay')
  return <>
    <div className="choices settings-tabs" role="group" aria-label="Settings category">{['Gameplay','Graphics','Audio'].map(t=>
      <button key={t} aria-pressed={tab===t} className={tab===t?'chosen':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {tab==='Graphics' && <>
      <label className="setting">Quality<select value={s.graphics} onChange={e=>{
        const graphics = e.target.value as Options['graphics']
        s.update(graphics === 'custom' ? {graphics} : {graphics,...presets[graphics]})
      }}>
        <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="custom">Custom</option>
      </select></label>
      {s.graphics==='custom' && <>
        <Range name="resolution" label="Resolution cap" min={.65} max={1.5} step={.05}/>
        <label className="setting">Shadow quality<select value={s.shadows} onChange={e=>s.update({shadows:e.target.value as Quality})}>
          <option value="low">Off</option><option value="medium">Medium</option><option value="high">High</option>
        </select></label>
      </>}
      <p>Medium adapts resolution and scenery detail and uses contact shadows. High keeps full-detail animation and projected shadows.</p>
    </>}
    {tab==='Audio' && <>
      <Check name="muted" label="Mute all"/>
      <Range name="master" label="Master"/>
      <Range name="music" label="Music"/>
      <Range name="combat" label="Combat"/>
      <Range name="ambient" label="Ambience"/>
    </>}
    {tab==='Gameplay' && <>
      <label className="setting">Board view<select value={s.boardView} onChange={e=>s.update({boardView:e.target.value as BoardView})}>
        <option value="auto">Auto (2D / 3D)</option>
        <option value="3d">3D Battlefield</option>
        <option value="2d">2D Tactical Board</option>
      </select></label>
      <label className="setting">Display mode<select value={s.pieceStyle} onChange={e=>s.update({pieceStyle:e.target.value as PieceStyle})}>
        <option value="living">Living Chess</option>
        <option value="hybrid">Warriors</option>
        <option value="classic">Classic (Staunton)</option>
      </select></label>
      <Check name="showMinimap" label="2D board minimap"/>
      <Check name="showHoverName" label="Hover piece names"/>
      <Check name="fast" label="Fast play"/>
      <label className="setting">Capture animation<select
        value={!s.cinematics ? 'simple' : s.extendedCombat ? 'cinematic' : 'quick'}
        onChange={e=>s.update({cinematics: e.target.value !== 'simple', extendedCombat: e.target.value === 'cinematic'})}>
        <option value="quick">Quick Battle</option>
        <option value="cinematic">Extended Cinematic</option>
        <option value="simple">Traditional Capture</option>
      </select></label>
      <Range name="speed" label="Animation speed" min={.5} max={2} step={.25}/>
      <Check name="hints" label="Legal move indicators"/>
      <Check name="coordinates" label="Board coordinates"/>
      <Check name="autoRotate" label="Flip after local turns"/>
      <Check name="reduced" label="Reduced motion"/>
    </>}
    <button className="link-btn mt-4" onClick={()=>s.update(defaults)}>Restore defaults</button>
  </>
}
