import { memo, useEffect, useLayoutEffect, useState, useCallback, useRef, Suspense, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Stats } from '@react-three/drei'
import { useShallow } from 'zustand/react/shallow'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { ACESFilmicToneMapping, DataUtils, EquirectangularReflectionMapping, PMREMGenerator, PCFShadowMap, type DataTexture } from 'three'
import { AdaptiveResolution, adaptiveScales } from './AdaptiveResolution'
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

function downsampleReflection(hdr: DataTexture) {
  const { data, width, height } = hdr.image
  if (!(data instanceof Uint16Array) || width < 1024 || height % 2 || width % 2) return
  const sizeX = width / 2
  const sizeY = height / 2
  const pixels = new Uint16Array(sizeX * sizeY * 4)
  const { fromHalfFloat, toHalfFloat } = DataUtils
  for (let y = 0; y < sizeY; y++) {
    for (let x = 0; x < sizeX; x++) {
      const source = ((y * 2) * width + x * 2) * 4
      const target = (y * sizeX + x) * 4
      for (let channel = 0; channel < 3; channel++) {
        const a = source + channel
        const b = a + width * 4
        pixels[target + channel] = toHalfFloat(.25 * (
          fromHalfFloat(data[a]) + fromHalfFloat(data[a + 4])
          + fromHalfFloat(data[b]) + fromHalfFloat(data[b + 4])
        ))
      }
      pixels[target + 3] = 0x3c00
    }
  }
  hdr.image = { data: pixels, width: sizeX, height: sizeY }
  hdr.needsUpdate = true
}

function Reflections({ full }: { full: boolean }) {
  const {scene,gl,invalidate} = useThree()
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
      scene.environmentIntensity = .32
      invalidate()
      studio.dispose()
      generator.dispose()
    }
    loader.loadAsync(import.meta.env.BASE_URL + 'assets/textures/dusk_sky_1k.hdr').then(hdr => {
      if (!active) { hdr.dispose(); generator.dispose(); return }
      if (!full) downsampleReflection(hdr)
      hdr.mapping = EquirectangularReflectionMapping
      const map = generator.fromEquirectangular(hdr)
      disposedMap = map
      scene.environment = map.texture
      scene.environmentIntensity = .34
      invalidate()
      hdr.dispose()
      generator.dispose()
    }).catch(fallback)
    return () => {
      active = false
      scene.environment = null
      disposedMap?.dispose()
      generator.dispose()
    }
  },[gl,scene,invalidate,full])
  return null
}

function Ready({loaded}: {loaded:()=>void}) {
  useEffect(() => {
    loaded()
  },[loaded])
  return null
}

function PhaseProbe({ container }: { container: RefObject<HTMLDivElement | null> }) {
  const seq = useMatch(s => s.sequence)
  const invalidate = useThree(s => s.invalidate)
  useLayoutEffect(() => { invalidate() }, [seq, invalidate])
  useFrame(() => {
    if (seq) invalidate()
    const el = container.current
    if (!el) return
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
  const lastUpdate = useRef(-Infinity)
  useFrame(() => {
    const now = performance.now()
    if (quality !== 'low' && sequence && now - lastUpdate.current >= 32) {
      renderer.shadowMap.needsUpdate = true
      lastUpdate.current = now
    }
  })
  return null
}

function Battlefield({ onUse2D }: { onUse2D: () => void }) {
  const options = useOptions(useShallow(s => ({
    graphics: s.graphics, shadows: s.shadows, resolution: s.resolution,
    coordinates: s.coordinates, reduced: s.reduced, fast: s.fast,
  })))
  const viewport = useViewport()
  const sequence = useMatch(s => s.sequence)
  const flipped = useMatch(s => s.flipped)
  const containerRef = useRef<HTMLDivElement>(null)
  const mobileDefault = options.graphics === 'medium' && (viewport.isMobile || viewport.isCoarse)
  const adaptive = options.graphics === 'medium'
  const [tier, setTier] = useState(1)
  const [sceneTier, setSceneTier] = useState(1)
  useEffect(() => {
    if (!sequence) setSceneTier(tier)
  }, [sequence, tier])
  const changeTier = useCallback((direction: number) => {
    setTier(current => Math.max(0, Math.min(adaptiveScales.length - 1, current + direction)))
  }, [])
  const sceneQuality = mobileDefault || (adaptive && sceneTier >= 2) ? 'low' : options.shadows
  const effectiveShadows = adaptive ? 'low' : options.shadows
  const effectiveRes = mobileDefault ? Math.min(options.resolution, 1.05) : options.resolution
  const [ready, setReady] = useState(false)
  const [visible, setVisible] = useState(false)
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
    if (!hasWebGL) return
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
  }, [attempt, hasWebGL])
  if (!hasWebGL) {
    return <GraphicsFallback
      title="WebGL not supported"
      message="The 3D battlefield requires WebGL 2. You can continue this match in 2D."
      onReturnToMenu={menu} onUse2D={onUse2D}
    />
  }
  const dpr = Math.min(window.devicePixelRatio,effectiveRes) * (adaptive ? adaptiveScales[tier] : 1)
  return <BattlefieldBoundary onReturnToMenu={menu} onUse2D={onUse2D} onRetry={retry}>
    <div ref={containerRef} className="battlefield" data-ready={visible && !contextLost} data-phase="idle">
      <Canvas key={attempt} frameloop={options.graphics === 'high' && !options.reduced ? 'always' : 'demand'} shadows={effectiveShadows === 'low' ? false : {type:PCFShadowMap}} dpr={dpr}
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
          <Reflections full={options.graphics === 'high'}/>
          <BoardShadows ready={ready} quality={effectiveShadows} contextLost={contextLost}/>
          <Arena quality={sceneQuality} shadowQuality={effectiveShadows} coordinates={options.coordinates} flipped={flipped} reducedMotion={options.reduced}/>
          <Board/>
          {ready && <Army/>}
          {ready && !visible && <Ready loaded={()=>setVisible(true)}/>}
          {sequence?.battle && !options.reduced && !options.fast && <Impact seq={sequence}/>}
        </Suspense>
        <AdaptiveResolution enabled={adaptive} change={changeTier}/>
        {import.meta.env.DEV && new URLSearchParams(location.search).has('stats') && <Stats/>}
      </Canvas>
      {!visible && !contextLost && <div className="loading">Entering the courtyard…</div>}
      {contextLost && <GraphicsFallback
        title="Graphics context lost"
        message="Your graphics driver reset the 3D view. Waiting for it to restore, or retry below. Your match is preserved."
        onRetry={retry}
        onReturnToMenu={menu} onUse2D={onUse2D}
      />}
    </div>
  </BattlefieldBoundary>
}

export default memo(Battlefield)
