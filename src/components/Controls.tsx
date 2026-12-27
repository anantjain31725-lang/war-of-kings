import { useEffect, useRef, type ReactNode } from 'react'
import { Maximize, Minimize, Volume2, VolumeX, X, type LucideIcon } from 'lucide-react'
import { useOptions } from '../store/settings'
import { useState } from 'react'

export function IconButton({label,icon:Icon,onClick,disabled,active}:{
  label:string,icon:LucideIcon,onClick:()=>void,disabled?:boolean,active?:boolean
}) {
  return <button className={'icon-button' + (active ? ' active' : '')} title={label} aria-label={label} disabled={disabled} onClick={onClick}>
    <Icon size={19} strokeWidth={1.65}/>
  </button>
}

export function Utilities() {
  const {muted,update} = useOptions()
  const [full,setFull] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange',change)
    return () => document.removeEventListener('fullscreenchange',change)
  },[])
  return <>
    <IconButton label={muted ? 'Unmute' : 'Mute'} icon={muted ? VolumeX : Volume2} onClick={()=>update({muted:!muted})}/>
    {document.fullscreenEnabled && <IconButton label={full?'Exit fullscreen':'Fullscreen'} icon={full ? Minimize : Maximize}
      onClick={() => void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}/>}
  </>
}

export function Modal({title,children,close}: {title:string,children:ReactNode,close?:()=>void}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  },[])
  return <dialog className="modal" ref={ref} aria-label={title} onCancel={e => {e.preventDefault();close?.()}}>
    {close && <div className="close"><IconButton label="Close" icon={X} onClick={close}/></div>}
    <div className="ornament"><i/></div>
    <h2>{title}</h2>
    {children}
  </dialog>
}

export function formatTime(ms: number) {
  const seconds = Math.max(0,Math.floor(ms/1000))
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0')
}
