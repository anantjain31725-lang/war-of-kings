import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useShallow } from 'zustand/react/shallow'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { PerspectiveCamera, Vector3, Spherical } from 'three'
import { center } from '../board/coordinates'
import { useMatch } from '../../store/match'
import { useOptions } from '../../store/settings'
import { capturedAt } from '../engine/rules'
import { clash, duelProgress, ease, frame, impact, landing } from '../combat/timeline'

const origin = new Vector3(0,-.25,0)
const propClearance: readonly [number, number, number][] = [
  [-5.49, 3.64, 1.15], [5.49, 3.64, 1.15], [-5.49, -3.64, 1.15], [5.49, -3.64, 1.15],
  [-3.54, -9.5, 1.15], [3.54, -9.5, 1.15], [-3.54, 9.5, 1.15], [3.54, 9.5, 1.15],
  [5.9, 5.6, 1.05], [7.3, 1.3, 1.05], [-5.9, 5.6, 1.05], [-7.3, 1.3, 1.05],
  [5.9, -5.6, 1.05], [7.3, -1.3, 1.05], [-5.9, -5.6, 1.05], [-7.3, -1.3, 1.05],
]

/** Keep cinematic cameras inside courtyard walls, above the marble board, and clear of braziers/banners. */
export function safeCameraPosition(position: Vector3, focus: Vector3) {
  position.x = Math.max(-9.85, Math.min(9.85, position.x))
  position.z = Math.max(-9.85, Math.min(9.85, position.z))
  position.y = Math.max(0.62, position.y)
  for (const [px, pz, minRadius] of propClearance) {
    const dx = position.x - px
    const dz = position.z - pz
    const dist = Math.hypot(dx, dz)
    if (dist < minRadius && position.y < 3.4) {
      const fx = px - focus.x
      const fz = pz - focus.z
      const baseX = dist > 0.001 ? dx / dist : (Math.hypot(fx, fz) > 0.001 ? -fx / Math.hypot(fx, fz) : 1)
      const baseZ = dist > 0.001 ? dz / dist : (Math.hypot(fx, fz) > 0.001 ? -fz / Math.hypot(fx, fz) : 0)
      position.x = px + baseX * minRadius
      position.z = pz + baseZ * minRadius
      position.y = Math.max(position.y, 1.12)
    }
  }
  position.x = Math.max(-9.85, Math.min(9.85, position.x))
  position.z = Math.max(-9.85, Math.min(9.85, position.z))
  return position
}
export function Rig() {
  const {camera,gl,size,invalidate} = useThree()
  const {sequence, flipped, spectate, resetCamera} = useMatch(useShallow(s => ({
    sequence: s.sequence, flipped: s.flipped, spectate: s.spectate, resetCamera: s.resetCamera,
  })))
  const reduced = useOptions(s => s.reduced)
  const orbit = useMemo(() => new OrbitControls(camera), [camera])
  useLayoutEffect(() => {
    orbit.connect(gl.domElement)
    const redraw = () => invalidate()
    orbit.addEventListener('change', redraw)
    return () => {
      orbit.removeEventListener('change', redraw)
      orbit.dispose()
    }
  }, [orbit, gl, invalidate])
  const transition = useRef<{time:number, from:Spherical, delta:number, target:Spherical} | null>(null)
  const aspect = size.width / Math.max(1, size.height)
  const isNarrow = aspect < 1
  const distance = isNarrow ? Math.max(1.2, 0.88 / aspect) : Math.max(1, 1.32 / aspect)
  const saved = useRef(new Vector3())
  const look = useMemo(() => new Vector3(), [])
  const combat = !!sequence && !reduced && (sequence.battle || !!sequence.finale)
  useLayoutEffect(() => {
    orbit.enablePan = false
    orbit.enableDamping = true
    orbit.dampingFactor = .15
    orbit.rotateSpeed = .7
    orbit.zoomSpeed = .65
    orbit.minDistance = isNarrow ? 7 : 5
    orbit.maxDistance = Math.max(17, 15.5 * distance)
    orbit.maxPolarAngle = Math.PI*.34
    orbit.minPolarAngle = .09
    orbit.target.copy(origin)
    const targetFov = isNarrow ? 48 : 38
    if (camera instanceof PerspectiveCamera && Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov = targetFov
      camera.updateProjectionMatrix()
    }
    invalidate()
  }, [orbit, camera, distance, isNarrow, invalidate])
  useLayoutEffect(() => {
    orbit.autoRotate = spectate && !reduced
    orbit.autoRotateSpeed = .45
    invalidate()
  }, [orbit,spectate,reduced,invalidate])
  useLayoutEffect(() => {
    if (!combat) return
    const previous = saved.current.copy(camera.position)
    orbit.enabled = false
    return () => {
      camera.position.copy(previous)
      camera.lookAt(origin)
      orbit.enabled = true
      orbit.update()
    }
  }, [orbit,combat,camera,sequence])
  const first = useRef(true)
  useLayoutEffect(() => {
    const goal = new Vector3(0,12.6,flipped ? -7.2 : 7.2).multiplyScalar(distance)
    if (first.current || reduced || combat) {
      if (combat) saved.current.copy(goal)
      else camera.position.copy(goal)
      camera.lookAt(origin)
      first.current = false
      transition.current = null
      invalidate()
      return
    }
    const from = new Spherical().setFromVector3(camera.position)
    const target = new Spherical().setFromVector3(goal)
    const delta = Math.atan2(Math.sin(target.theta-from.theta),Math.cos(target.theta-from.theta))
    transition.current = { time:performance.now(), from, target, delta }
    invalidate()
  }, [camera,flipped,resetCamera,distance,reduced]) // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_,dt) => {
    const now = performance.now()
    if (!combat || !sequence) {
      const tween = transition.current
      if (tween) {
        const p = ease((now - tween.time) / 570)
        camera.position.setFromSphericalCoords(
          tween.from.radius + p*(tween.target.radius-tween.from.radius),
          tween.from.phi + p*(tween.target.phi-tween.from.phi),
          tween.from.theta + tween.delta*p)
        if (p === 1) transition.current = null
        else invalidate()
      }
      orbit.update(Math.min(dt, .05))
      if (orbit.autoRotate) invalidate()
      return
    }
    const { progress:rawT, endProgress:end } = frame(sequence,now)
    const t = duelProgress(sequence, rawT)
    const { move } = sequence
    if (end > 0) {
      const state = useMatch.getState()
      const king = state.game.findPiece({type:'k',color:state.game.turn()})[0]
      if (!king) return
      const [x,z] = center(king)
      const blend = ease(end * 3.6) * (1-ease((end-.79)/.21))
      look.set(x,.57,z)
      camera.position.set(x+1.4,2.4,z+(move.color === 'w' ? 2.5 : -2.5))
      safeCameraPosition(camera.position, look)
      camera.position.lerp(saved.current,1-blend)
      camera.lookAt(look.lerp(origin,1-blend))
    } else if (!sequence.cinematic) {
      const zoom = sequence.battle ? .015 * Math.sin(Math.PI * rawT) ** 2 : 0
      camera.position.copy(saved.current).lerp(origin, zoom)
      camera.lookAt(origin)
    } else {
      const [fx,fz] = center(move.from)
      const [x,z] = center(capturedAt(move))
      const d = Math.hypot(x-fx,z-fz) || 1
      const dx = (x-fx)/d, dz = (z-fz)/d
      const angle = x*dz - z*dx > 1.8 ? 1 : -1
      // In Living Chess mode, start framing the transformation burst smoothly right away
      // and hold close through the return-to-classic morph before pulling back.
      const blend = sequence.living
        ? ease(rawT / 0.11) * (1 - ease((rawT - 0.90) / 0.10))
        : ease(t / .237) * (1-ease((t-.805)/.195))
      const heavy = move.piece==='r' || move.piece==='n' || move.piece==='b'
      const push = ease((t-.30)/.222)
      const recoil = ease((t-impact)/.057)
      const fall = ease((t-.59)/.22)
      const radius = 2.65 - .55*push + .27*recoil + .28*fall + (heavy ? .32 : 0)
      const shake = (at:number) => {
        const age = (t-at)*sequence.duration/1000
        return age<0 ? 0 : Math.exp(-age*14)*Math.sin(86*age)
      }
      const kick = (heavy ? .105 : .071) * shake(impact) + .039 * shake(landing)
        + (move.piece === 'n' ? 0 : .032 * shake(clash))
      const shift = -.83 + 1.27*ease((t-.17)/.64)
      const focus = .46 - .3*fall + kick*.31
      look.set(x-dx*focus,.56+.10*push-.23*fall,z-dz*focus)
      camera.position.set(look.x+dz*angle*radius+dx*shift,1.26-.37*push+.61*fall+kick,look.z-dx*angle*radius+dz*shift)
      safeCameraPosition(camera.position, look)
      camera.position.lerp(saved.current,1-blend)
      camera.lookAt(look.lerp(origin,1-blend))
    }
  },-1)
  return null
}
