import { memo, useEffect, useLayoutEffect, useState, useCallback, useRef, Suspense, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor, Stats } from '@react-three/drei'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { ACESFilmicToneMapping, EquirectangularReflectionMapping, PMREMGenerator, PCFShadowMap } from 'three'
import { Army } from './board/Army'
import { Impact } from './combat/Effects'
import { Arena } from './environment'
import { Board } from './board/Board'
import { Rig } from './camera/Rig'
import { BattlefieldBoundary, GraphicsFallback, supportsWebGL } from './BattlefieldBoundary'
import { preloadWarriors } from './pieces'
import { armyMaterial } from './pieces/materials'
import { frame, sequencePhase } from './combat/timeline'
import { menu, useMatch } from '../store/match'
import { useOptions } from '../store/settings'
import { useViewport } from '../hooks/useViewport'

function Reflections() {
  const {scene,gl} = useThree()
  useEffect(() => {
    let active = true
    let disposedMap: { dispose: () => void } | null = null
    const generator = new PMREMGenerator(gl)
    const loader = new HDRLoader()
    const fallback = () => {
      if (!active) return
      const studio = new RoomEnvironment()
      const map = generator.fromScene(studio,.035)
      disposedMap = map
      scene.environment = map.texture
      scene.environmentIntensity = .42
      studio.dispose()
      generator.dispose()
    }
    loader.loadAsync(import.meta.env.BASE_URL + 'assets/textures/dusk_sky_1k.hdr').then(hdr => {
      if (!active) { hdr.dispose(); generator.dispose(); return }
      hdr.mapping = EquirectangularReflectionMapping
      const map = generator.fromEquirectangular(hdr)
      disposedMap = map
      scene.environment = map.texture
      scene.environmentIntensity = .44
      hdr.dispose()
      generator.dispose()
    }).catch(fallback)
    return () => {
      active = false
      scene.environment = null
      disposedMap?.dispose()
      generator.dispose()
    }
  },[gl,scene])
  return null
}

function Ready({loaded}: {loaded:()=>void}) {
  useEffect(() => {
    loaded()
  },[loaded])
  return null
}

function PhaseProbe({ container }: { container: RefObject<HTMLDivElement | null> }) {
  useFrame(() => {
    const el = container.current
    if (!el) return
    const seq = useMatch.getState().sequence
    const phase = seq ? sequencePhase(seq, frame(seq, performance.now()).progress) : 'idle'
    if (el.dataset.phase !== phase) el.dataset.phase = phase
  })
  return null
}

function BoardShadows({ ready, quality, contextLost }: { ready: boolean; quality: string; contextLost: boolean }) {
  const renderer = useThree(s => s.gl)
  const history = useMatch(s => s.history)
  const sequence = useMatch(s => s.sequence)
  const pieceStyle = useOptions(s => s.pieceStyle)
  useLayoutEffect(() => {
    renderer.shadowMap.autoUpdate = false
    return () => { renderer.shadowMap.autoUpdate = true }
  }, [renderer, contextLost])
  useLayoutEffect(() => {
    renderer.shadowMap.needsUpdate = true
  }, [renderer, ready, history, pieceStyle, quality, sequence, contextLost])
  useFrame(() => {
    if (sequence) renderer.shadowMap.needsUpdate = true
  })
  return null
}

function Battlefield() {
  const options = useOptions()
  const viewport = useViewport()
  const sequence = useMatch(s => s.sequence)
  const flipped = useMatch(s => s.flipped)
  const containerRef = useRef<HTMLDivElement>(null)
  const mobileDefault = options.graphics === 'medium' && (viewport.isMobile || viewport.isCoarse)
  const effectiveShadows = mobileDefault ? 'low' : options.shadows
  const effectiveRes = mobileDefault ? Math.min(options.resolution, 1.05) : options.resolution
  const [ready, setReady] = useState(false)
  const [visible, setVisible] = useState(false)
  const [cap,setCap] = useState(mobileDefault ? 1.1 : 1.5)
  const [contextLost, setContextLost] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [hasWebGL] = useState(supportsWebGL)
  const canvasCleanup = useRef<(() => void) | null>(null)
  useEffect(() => () => canvasCleanup.current?.(), [])
  const retry = useCallback(() => {
    canvasCleanup.current?.()
    canvasCleanup.current = null
    setContextLost(false)
    setVisible(false)
    setAttempt(a => a + 1)
  }, [])
  useEffect(() => {
    let active = true
    void preloadWarriors().then(status => {
      if (!active) return
      if (status?.fallbacks.length) {
        useMatch.setState({ notice: 'Some warrior models failed to load; using built-in backups.' })
      }
      // Use the preloaded atlases, or generate backups if the textures were unavailable.
      armyMaterial('w')
      armyMaterial('b')
      setReady(true)
    })
    return () => { active = false }
  }, [attempt])
  if (!hasWebGL) {
    return <GraphicsFallback
      title="WebGL not supported"
      message="War of Kings requires WebGL 2 hardware or software acceleration in Edge, Chrome, or Firefox."
      onReturnToMenu={menu}
    />
  }
  const dpr = Math.min(window.devicePixelRatio,effectiveRes,cap)
  return <BattlefieldBoundary onReturnToMenu={menu} onRetry={retry}>
    <div ref={containerRef} className="battlefield" data-ready={visible && !contextLost} data-phase="idle">
      <Canvas key={attempt} shadows={{type:PCFShadowMap}} dpr={dpr}
        gl={{antialias:true,alpha:false,powerPreference:'high-performance',toneMapping:ACESFilmicToneMapping,toneMappingExposure:0.96}}
        camera={{fov:38,near:.06,far:95,position:[0,12.6,7.2]}}
        onCreated={({gl}) => {
          const canvas = gl.domElement
          const onLost = (event: Event) => {
            event.preventDefault()
            setContextLost(true)
          }
          const onRestored = () => {
            setContextLost(false)
          }
          canvasCleanup.current?.()
          canvas.addEventListener('webglcontextlost', onLost, false)
          canvas.addEventListener('webglcontextrestored', onRestored, false)
          canvasCleanup.current = () => {
            canvas.removeEventListener('webglcontextlost', onLost, false)
            canvas.removeEventListener('webglcontextrestored', onRestored, false)
          }
        }}>
        <color attach="background" args={['#121923']}/>
        <Rig/>
        <PhaseProbe container={containerRef}/>
        <Suspense fallback={null}>
          <Reflections/>
          <BoardShadows ready={ready} quality={effectiveShadows} contextLost={contextLost}/>
          <Arena quality={effectiveShadows} coordinates={options.coordinates} flipped={flipped} reducedMotion={options.reduced}/>
          <Board/>
          {ready && <Army/>}
          {ready && !visible && <Ready loaded={()=>setVisible(true)}/>}
          {sequence?.move.captured && !options.reduced && !options.fast && <Impact seq={sequence}/>}
        </Suspense>
        <PerformanceMonitor bounds={() => [29,52]} onDecline={() => setCap(c => Math.max(.72,c-.2))}
          onIncline={() => setCap(c => Math.min(1.5,c+.1))}/>
        {import.meta.env.DEV && new URLSearchParams(location.search).has('stats') && <Stats/>}
      </Canvas>
      {!visible && !contextLost && <div className="loading">Entering the courtyard…</div>}
      {contextLost && <GraphicsFallback
        title="Graphics context lost"
        message="Your graphics driver reset the 3D view. Waiting for it to restore, or retry below. Your match is preserved."
        onRetry={retry}
        onReturnToMenu={menu}
      />}
    </div>
  </BattlefieldBoundary>
}

export default memo(Battlefield)
