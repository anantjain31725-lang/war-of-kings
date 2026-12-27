import { memo, useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import {
  Vector3, MathUtils, Mesh, Plane, PlaneGeometry, RingGeometry, MeshBasicMaterial, Matrix4, type InstancedMesh, type InstancedBufferAttribute,
  ShaderMaterial, BoxGeometry, CylinderGeometry, DoubleSide, type Group,
} from 'three'
import { useMatch, select } from '../../store/match'
import { useOptions, type PieceStyle } from '../../store/settings'
import { center, squareAt } from './coordinates'
import { capturedAt, castle, other } from '../engine/rules'
import { boardGeometry, createWarrior, type Action } from '../pieces'
import { armyMaterial } from '../pieces/materials'
import { height } from '../pieces/models'
import { createClassicPiece } from '../pieces/classic'
import { badgeColumn, createBadgeBatch } from '../pieces/badges'
import {
  clamp, duelProgress, ease, frame, clash, guard, impact, reaction, strike,
  transformInProgress, transformOutProgress, type Sequence,
} from '../combat/timeline'
import { Dissolve, TransformBurst, WeaponTrail } from '../combat/Effects'

export function Army() {
  const sequence = useMatch(s => s.sequence)
  const position = useMatch(s => s.sequence?.move.before ?? s.game.fen())
  const pieceStyle = useOptions(s => s.pieceStyle)
  const pieces = useMemo(() => new Chess(position).board().flat().filter(p => !!p), [position])
  const shadows = useRef<InstancedMesh>(null)
  const badges = useRef<InstancedMesh>(null)
  const isWarriors = pieceStyle === 'hybrid'
  const badgeBatch = useMemo(() => isWarriors ? createBadgeBatch() : null, [isWarriors])
  useEffect(() => () => {
    badgeBatch?.geometry.dispose()
    badgeBatch?.material.dispose()
  }, [badgeBatch])
  const high = useOptions(s => s.graphics === 'high')
  const sculptures = useRef(new Map<string, InstancedMesh>())
  const { batches, slots } = useMemo(() => {
    const batches = new Map<string, { type: PieceSymbol, color: Color, count: number }>()
    const slots = pieces.map(piece => {
      const key = piece.color + piece.type
      const batch = batches.get(key) ?? { type: piece.type, color: piece.color, count: 0 }
      batches.set(key, batch)
      return batch.count++
    })
    return { batches, slots }
  }, [pieces])
  useFrame(({ camera }) => {
    for (const batch of sculptures.current.values()) batch.visible = camera.position.y > 6.5
  })
  const useBatches = isWarriors && !high && !sequence?.cinematic && !sequence?.finale
  return <>
    <instancedMesh ref={shadows} args={[shadowPlane, contact, 32]} count={pieces.length} frustumCulled={false} renderOrder={3} raycast={() => {}}/>
    {badgeBatch && <instancedMesh ref={badges} args={[badgeBatch.geometry, badgeBatch.material, 32]} count={pieces.length} frustumCulled={false} renderOrder={8} raycast={() => {}}/>}
    {useBatches && [...batches].map(([key, batch]) =>
      <instancedMesh key={key} ref={mesh => {
        if (mesh) sculptures.current.set(key, mesh)
        else sculptures.current.delete(key)
      }}
      args={[boardGeometry(batch.type), armyMaterial(batch.color), 32]} count={batch.count}
      frustumCulled={false} castShadow receiveShadow raycast={() => {}}/>
    )}
    {pieces.map((p, index) => <UnitActor key={p.square + p.type + p.color + pieceStyle} {...p}
      seq={sequence} pieceStyle={pieceStyle} high={high} shadows={shadows} badges={badges}
      sculptures={sculptures} slot={slots[index]} index={index}/>)}
  </>
}

type Unit = { square: Square, type: PieceSymbol, color: Color, seq: Sequence | null, pieceStyle: PieceStyle, high: boolean, shadows: RefObject<InstancedMesh | null>, badges: RefObject<InstancedMesh | null>, sculptures: RefObject<Map<string, InstancedMesh>>, slot: number, index: number }
const facing = { w: Math.PI, b: 0 }
const ground = new Plane(new Vector3(0,1,0),0)

// Reserve the middle of occupied and legal target tiles for direct square selection.
function pickWarrior(event: ThreeEvent<MouseEvent>, square: Square) {
  event.stopPropagation()
  if (event.delta >= 6) return
  const point = event.ray.intersectPlane(ground,new Vector3())
  const tile = point && squareAt(point.x,point.z)
  if (point && tile && tile !== square) {
    const [x,z] = center(tile)
    const {game,selected} = useMatch.getState()
    const nearCenter = Math.hypot(x-point.x,z-point.z) < .24
    const target = selected && game.moves({square:selected,verbose:true}).some(m=>m.to===tile)
    if (nearCenter && (game.get(tile) || target)) return select(tile)
  }
  select(square)
}

const shadowPlane = new PlaneGeometry(.88,.84).rotateX(-Math.PI / 2)
const contact = new ShaderMaterial({
  transparent:true, depthWrite:false,
  vertexShader: `varying vec2 coord;
    void main() {
      coord = uv;
      vec4 vertex = vec4(position, 1.);
      #ifdef USE_INSTANCING
        vertex = instanceMatrix * vertex;
      #endif
      gl_Position = projectionMatrix * modelViewMatrix * vertex;
    }`,
  fragmentShader: 'varying vec2 coord; void main(){gl_FragColor=vec4(.025,.018,.012,.68*(1.-smoothstep(.05,.5,length(coord-.5))));}',
})
const warriorHitAreas = {
  p: new CylinderGeometry(.21, .26, height.p, 8).translate(0, height.p / 2, 0),
  n: new BoxGeometry(.48, 1.2, .8).translate(0, .6, .03),
  b: new CylinderGeometry(.20, .25, 1.26, 8).translate(0, .63, 0),
  r: new CylinderGeometry(.29, .3, 1.19, 8).translate(0, .595, 0),
  q: new CylinderGeometry(.21, .25, 1.22, 8).translate(0, .61, 0),
  k: new CylinderGeometry(.25, .29, 1.46, 8).translate(0, .73, 0),
}
const hitAreaMaterial = new MeshBasicMaterial({ visible: false })
const baseRingGeo = new RingGeometry(.355, .398, 32)
const baseRingMatW = new MeshBasicMaterial({ color: '#9cc4ff', transparent: true, opacity: .62, depthWrite: false, side: DoubleSide, toneMapped: false })
const baseRingMatB = new MeshBasicMaterial({ color: '#d93848', transparent: true, opacity: .68, depthWrite: false, side: DoubleSide, toneMapped: false })

const UnitActor = memo(function UnitActor({square, type, color, seq, pieceStyle, high, shadows, badges, sculptures, slot, index}: Unit) {
  const move = seq?.move
  const attacking = move?.from === square
  const defending = !!(move?.captured && capturedAt(move) === square)
  const rook = move && castle(move)
  const rookMove = !!(rook && rook[0] === square)
  const selected = useMatch(s => s.selected === square)
  const highlighted = useMatch(s => s.hovered === square || s.selected === square)
  const winner = useMatch(s => s.result?.winner)
  const reduced = useOptions(s => s.reduced)

  const isLiving = pieceStyle === 'living'
  const livingDuelParticipant = !!(isLiving && seq?.living && !reduced && (attacking || defending))
  const livingSurrenderKing = !!(isLiving && seq?.finale && !reduced && winner && color === other(winner) && type === 'k')
  const isWarriorStyle = pieceStyle === 'hybrid'
  const shouldBuildWarrior = isWarriorStyle || livingDuelParticipant || livingSurrenderKing
  const shouldBuildClassic = pieceStyle === 'classic' || isLiving
  const promotedType = attacking && move?.promotion ? move.promotion : type
  const shouldBuildPromotedClassic = !!(livingDuelParticipant && attacking && move?.promotion && move.promotion !== type)

  const warriorActor = useMemo(
    () => shouldBuildWarrior ? createWarrior(type, color) : null,
    [shouldBuildWarrior, type, color],
  )
  const classicActor = useMemo(
    () => shouldBuildClassic ? createClassicPiece(type, color) : null,
    [shouldBuildClassic, type, color],
  )
  const promotedClassicActor = useMemo(
    () => shouldBuildPromotedClassic ? createClassicPiece(promotedType, color) : null,
    [shouldBuildPromotedClassic, promotedType, color],
  )
  useEffect(() => () => {
    warriorActor?.dispose()
    classicActor?.dispose()
    promotedClassicActor?.dispose()
  }, [warriorActor, classicActor, promotedClassicActor])

  const [x,z] = center(square)
  const [tx,tz] = center(rookMove && rook ? rook[1] : move?.to ?? square)
  const [fx,fz] = center(move?.from ?? square)
  const [dx,dz] = center(move ? capturedAt(move) : square)
  const dist = Math.hypot(dx - fx, dz - fz) || 1
  const vx = (dx - fx) / dist, vz = (dz - fz) / dist
  const sign = color === 'w' ? -1 : 1
  const phase = x * 3.3 + z * 2.7
  const sculptureMatrix = useMemo(() => new Matrix4(), [])
  const lastSculpture = useMemo(() => ({ batch: undefined as InstancedMesh | undefined, slot: -1, batched: false }), [])
  const shadowVisible = useRef(true)
  const lastShadow = useMemo(() => ({ x: NaN, z: NaN, scale: NaN, index: -1 }), [])
  const shadowMatrix = useMemo(() => new Matrix4(), [])
  const baseRing = useMemo(() => {
    const mesh = new Mesh(baseRingGeo, color === 'w' ? baseRingMatW : baseRingMatB)
    mesh.rotation.x = -Math.PI/2
    mesh.position.y = .019
    mesh.renderOrder = 4
    mesh.raycast = () => {}
    return mesh
  },[color])
  const badgeMatrix = useMemo(() => new Matrix4(), [])
  const lastBadge = useMemo(() => ({ x: NaN, z: NaN, scale: NaN, index: -1 }), [])
  const inCinematic = !!seq && !reduced && (seq.cinematic || seq.finale > 0)
  const showBaseRing = highlighted && !inCinematic

  useFrame(({clock,camera}) => {
    const time = reduced ? 0 : clock.elapsedTime
    const cRoot = classicActor?.root
    const wRoot = warriorActor?.root
    const pRoot = promotedClassicActor?.root
    const canUseSculpture = (reduced || !high) && !selected && !attacking && !defending && !rookMove
    const still = canUseSculpture ? (camera.position.y > 6.5 ? 'board' : 'detail') : undefined

    const setActor = (
      root: Group | undefined,
      actor: { pose: (action: Action, progress: number, elapsedSeconds: number, still?: 'board' | 'detail') => void } | null,
      visible: boolean,
      px: number, py: number, pz: number,
      rotY: number,
      sc: number,
      action: Action,
      val: number,
    ) => {
      if (!root || !actor) return
      root.visible = visible
      if (!visible) return
      if (root.position.x !== px || root.position.y !== py || root.position.z !== pz) root.position.set(px, py, pz)
      if (root.rotation.y !== rotY) root.rotation.y = rotY
      const scale = Math.max(.01, sc)
      if (root.scale.x !== scale) root.scale.setScalar(scale)
      actor.pose(action, clamp(val), time + 20 + phase, still)
    }

    const baseRotY = facing[color]
    if (pRoot) pRoot.visible = false
    shadowVisible.current = true
    baseRing.visible = showBaseRing && !defending

    if (!seq || !move) {
      const idleAction: Action = selected && !reduced ? 'defend' : 'idle'
      const idleVal = selected && !reduced ? 1 : 0
      if (isLiving || pieceStyle === 'classic') {
        setActor(cRoot, classicActor, true, x, 0, z, baseRotY, 1, idleAction, idleVal)
        if (wRoot) wRoot.visible = false
      } else {
        setActor(wRoot, warriorActor, true, x, 0, z, baseRotY, 1, idleAction, idleVal)
      }
      return
    }

    const { progress: rawT, endProgress: end } = frame(seq, performance.now())
    const t = duelProgress(seq, rawT)

    // Checkmate surrender finale / post-animation idle
    if (rawT >= 1 || reduced) {
      if (defending) {
        if (cRoot) cRoot.visible = false
        if (wRoot) wRoot.visible = false
        if (pRoot) pRoot.visible = false
        shadowVisible.current = false
        return
      }
      const rx = attacking || rookMove ? tx : x
      const rz = attacking || rookMove ? tz : z
      if (livingSurrenderKing && end > 0 && wRoot && cRoot) {
        const sp = ease(end / 0.16)
        const showClassic = sp < 0.52
        const showWarrior = sp >= 0.34
        setActor(cRoot, classicActor, showClassic, rx, 0, rz, baseRotY + sp * 1.4, Math.max(0.08, 1 - sp * 1.6), 'idle', 0)
        setActor(wRoot, warriorActor, showWarrior, rx, 0, rz, baseRotY, Math.min(1, 0.15 + ease((sp - 0.34) / 0.66) * 0.85), 'surrender', end * 1.75)
        return
      }
      const isLoserKing = !!(end && winner && color === other(winner) && type === 'k')
      const isWinner = !!(end > 0.4 && winner === color)
      const endAction: Action = isLoserKing ? 'surrender' : isWinner ? 'victory' : 'idle'
      const endVal = isLoserKing ? end * 1.75 : isWinner ? (end - 0.4) / 0.6 : 0
      if (isLiving || pieceStyle === 'classic') {
        const usePromoted = !!(pRoot && promotedClassicActor)
        if (usePromoted && cRoot) cRoot.visible = false
        setActor(usePromoted ? pRoot : cRoot, usePromoted ? promotedClassicActor : classicActor, true, rx, 0, rz, baseRotY, 1, endAction, endVal)
        if (wRoot) wRoot.visible = false
      } else {
        setActor(wRoot, warriorActor, true, rx, 0, rz, baseRotY, 1, endAction, endVal)
      }
      return
    }

    // Active Living Chess transform progress values (-1 when outside phase)
    const inP = livingDuelParticipant ? transformInProgress(seq, rawT) : -1
    const outP = livingDuelParticipant && attacking ? transformOutProgress(seq, rawT) : -1

    // Defending piece during a capture
    if (defending) {
      if (!seq.battle) {
        const visible = rawT < .75
        setActor(cRoot, classicActor, visible, x, 0, z, baseRotY, 1, 'idle', 0)
        setActor(wRoot, warriorActor, visible, x, 0, z, baseRotY, 1, 'idle', 0)
        return
      }
      if (inP >= 0) {
        const p = ease(inP)
        setActor(cRoot, classicActor, p < 0.52, x, p * 0.08, z, baseRotY + p * 1.8, 1 - p * 1.6, 'idle', 0)
        setActor(wRoot, warriorActor, p >= 0.35, x, 0, z, baseRotY, ease((p - 0.35) / 0.65), 'defend', 0.2 * p)
        return
      }
      const block = seq.cinematic && move.piece !== 'n'
      const recoil = block ? ease((t - clash) / 0.06) * (1 - ease((t - 0.35) / 0.107)) : 0
      const stagger = ease((t - impact - 0.014) / 0.13)
      const thrown = move.piece === 'r' || move.piece === 'n'
      const offset = 0.123 * recoil + stagger * (thrown ? 0.38 : 0.22) + 0.06 * ease((t - 0.68) / 0.1)
      const rotY = baseRotY + Math.atan2(-vx * sign, -vz * sign) * ease(t / 0.185) - recoil * 0.36 + stagger * 0.32
      const px = x + vx * offset, pz = z + vz * offset
      const alive = t < 0.91
      shadowVisible.current = t < 0.844
      const hitAction: Action = block && t < impact ? 'defend' : (reaction(t).action as Action)
      const hitVal = block && t < impact ? guard(t) : reaction(t).value
      if (pieceStyle === 'classic') {
        setActor(cRoot, classicActor, alive, px, 0, pz, rotY, 1, hitAction, hitVal)
      } else {
        if (cRoot) cRoot.visible = false
        // Quick Battle settles the defeated sculpture into its square with the cached armor material.
        const defeatedScale = seq.cinematic ? 1 : 1 - .93 * ease((t - .76) / .15)
        setActor(wRoot, warriorActor, alive, px, 0, pz, rotY, defeatedScale, hitAction, hitVal)
      }
      return
    }

    // Bystander non-moving pieces (always Classic in Living/Classic modes)
    if (!attacking && !rookMove) {
      let visible = true
      if (seq.cinematic && t > 0.14 && t < 0.88 && camera.position.y < 3.7) {
        const cx = camera.position.x - dx, cz = camera.position.z - dz
        const lenSq = cx * cx + cz * cz
        if (lenSq > 0.001) {
          const depth = ((x - dx) * cx + (z - dz) * cz) / lenSq
          const lateral = Math.hypot(x - dx - depth * cx, z - dz - depth * cz)
          visible = !(depth > 0.09 && depth < 1.12 && lateral < 1.15)
        }
      }
      if (isLiving || pieceStyle === 'classic') {
        setActor(cRoot, classicActor, visible, x, 0, z, baseRotY, 1, 'idle', 0)
        if (wRoot) wRoot.visible = false
      } else {
        setActor(wRoot, warriorActor, visible, x, 0, z, baseRotY, 1, 'idle', 0)
      }
      return
    }

    // Attacking piece during a capture
    if (attacking && move.captured && seq.battle) {
      if (inP >= 0) {
        const p = ease(inP)
        setActor(cRoot, classicActor, p < 0.52, fx, p * 0.08, fz, baseRotY + p * 1.8, 1 - p * 1.6, 'idle', 0)
        setActor(wRoot, warriorActor, p >= 0.35, fx, 0, fz, baseRotY, ease((p - 0.35) / 0.65), 'idle', 0)
        return
      }
      if (outP >= 0) {
        const p = ease(outP)
        const targetClassic = pRoot ?? cRoot
        const targetClassicActor = promotedClassicActor ?? classicActor
        if (pRoot && cRoot) cRoot.visible = false
        setActor(wRoot, warriorActor, p < 0.52, tx, 0, tz, baseRotY, 1 - p * 1.6, 'idle', 0)
        setActor(targetClassic, targetClassicActor, p >= 0.35, tx, (1 - p) * 0.08, tz, baseRotY - (1 - p) * 1.6, ease((p - 0.35) / 0.65), 'idle', 0)
        return
      }

      const mounted = type === 'n'
      const bind = seq.cinematic && !mounted
      const approach = ease((t - 0.025) / (bind ? 0.21 : 0.34))
      const settle = ease((t - 0.81) / 0.18)
      const reach = { p: 0.82, n: 1.22, r: 1.18, b: 1.08, q: 0.96, k: 1.14 }[type]
      const jab = bind ? 0.145 * ease((t - 0.225) / 0.065) * (1 - ease((t - clash) / 0.074)) : 0
      const thrust = ease((t - 0.431) / 0.094) * (1 - ease((t - 0.575) / 0.142))
      const travel = Math.max(0, dist - reach) * approach + jab + (mounted ? 0.31 : 0.153) * thrust
      let px = fx + vx * travel, pz = fz + vz * travel
      let py = 0
      px = MathUtils.lerp(px, tx, settle)
      pz = MathUtils.lerp(pz, tz, settle)
      const rotY = baseRotY + Math.atan2(vx * sign, vz * sign) * ease(t / 0.12) * (1 - ease((t - 0.83) / 0.17))
      if (mounted && seq.cinematic) {
        const arc = Math.sin(approach * Math.PI)
        py = arc * 0.63
        px += vz * arc * 0.54
        pz -= vx * arc * 0.54
        shadowVisible.current = arc < 0.01
      }
      const action: Action = bind && t >= 0.18 && t < 0.36 ? 'bind'
        : t < 0.36 ? (dist > 1.6 ? 'run' : 'walk')
        : t < 0.715 ? 'attack'
        : t < 0.81 ? 'idle'
        : 'walk'
      const val = bind && t >= 0.18 && t < 0.36 ? (t - 0.18) / 0.18
        : t < 0.36 ? approach
        : t < 0.715 ? strike(t)
        : t < 0.81 ? 0
        : settle
      if (cRoot) cRoot.visible = false
      setActor(wRoot, warriorActor, true, px, py, pz, rotY, 1, action, val)
      return
    }

    // Quiet move or castling rook move (never transforms in Living Chess!)
    const p = ease(rawT)
    const cavalry = type === 'n'
    shadowVisible.current = !cavalry || p < 0.01 || p > 0.99
    const xFirst = Math.abs(tx - x) > Math.abs(tz - z)
    const px = MathUtils.lerp(x, tx, cavalry ? (xFirst ? ease(p * 1.5) : ease(3 * p - 2)) : p)
    const py = cavalry ? Math.sin(Math.PI * p) * 0.35 : 0
    let pz = MathUtils.lerp(z, tz, cavalry ? (xFirst ? ease(3 * p - 2) : ease(p * 1.5)) : p)
    if (rookMove) pz -= sign * Math.sin(p * Math.PI) * 0.42
    const rotY = baseRotY + Math.atan2((tx - x) * sign, (tz - z) * sign) * ease(rawT * 6) * ease((1 - rawT) * 6)
    const act: Action = cavalry || Math.hypot(tx - x, tz - z) > 2 ? 'run' : 'walk'
    if (isLiving || pieceStyle === 'classic') {
      setActor(cRoot, classicActor, true, px, py, pz, rotY, 1, act, rawT)
      if (wRoot) wRoot.visible = false
    } else {
      setActor(wRoot, warriorActor, true, px, py, pz, rotY, 1, act, rawT)
    }
  })

  useFrame(() => {
    const warriorRoot = warriorActor?.root
    const sculpture = warriorActor?.sculpture
    const batch = sculptures.current.get(color + type)
    const batched = !!(batch?.visible && warriorRoot?.visible && sculpture?.parent === warriorRoot && sculpture?.geometry === batch.geometry)
    if (sculpture) sculpture.visible = !batched
    if (batch && (batch !== lastSculpture.batch || slot !== lastSculpture.slot || batched !== lastSculpture.batched)) {
      if (batched && warriorRoot) sculptureMatrix.compose(warriorRoot.position, warriorRoot.quaternion, warriorRoot.scale)
      else sculptureMatrix.makeScale(0, 0, 0)
      batch.setMatrixAt(slot, sculptureMatrix)
      batch.instanceMatrix.needsUpdate = true
      Object.assign(lastSculpture, { batch, slot, batched })
    }
    const promotedRoot = promotedClassicActor?.root
    const active = warriorRoot?.visible ? warriorRoot : promotedRoot?.visible ? promotedRoot : classicActor?.root
    const px = active?.position.x ?? x
    const pz = active?.position.z ?? z
    const scale = active?.visible && shadowVisible.current ? active.scale.x : 0
    if (shadows.current && (lastShadow.x !== px || lastShadow.z !== pz || lastShadow.scale !== scale || lastShadow.index !== index)) {
      shadows.current.setMatrixAt(index, shadowMatrix.makeScale(scale, 1, scale).setPosition(px, .012, pz))
      shadows.current.instanceMatrix.needsUpdate = true
      Object.assign(lastShadow, { x: px, z: pz, scale, index })
    }
    const badgeScale = warriorRoot?.visible && !inCinematic && !defending && !(attacking && move?.captured) ? 1 : 0
    if (badges.current && (lastBadge.x !== px || lastBadge.z !== pz || lastBadge.scale !== badgeScale || lastBadge.index !== index)) {
      if (lastBadge.index !== index) {
        const tile = badges.current.geometry.getAttribute('tile') as InstancedBufferAttribute
        tile.setXY(index, badgeColumn(type), color === 'w' ? 1 : 0)
        tile.needsUpdate = true
      }
      badges.current.setMatrixAt(index, badgeMatrix.makeScale(badgeScale, badgeScale, 1).setPosition(px, .16, pz))
      badges.current.instanceMatrix.needsUpdate = true
      Object.assign(lastBadge, { x: px, z: pz, scale: badgeScale, index })
    }
  })

  const showWeaponTrail = !!(seq?.battle && !reduced && warriorActor)
  const animated = showWeaponTrail && (attacking || defending) ? warriorActor?.mesh : undefined
  const handR = animated?.getObjectByName('HandR')
  const handL = animated?.getObjectByName('HandL')
  const clickHandler = (e: ThreeEvent<MouseEvent>) => pickWarrior(e, square)
  const overHandler = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); if (useMatch.getState().hovered !== square) useMatch.setState({ hovered: square }) }
  const outHandler = () => { if (useMatch.getState().hovered === square) useMatch.setState({ hovered: null }) }

  return <>
    {classicActor && (
      <primitive object={classicActor.root} position={[x,0,z]} rotation-y={facing[color]}
        onClick={clickHandler} onPointerOver={overHandler} onPointerOut={outHandler}>
        {!warriorActor && <primitive object={baseRing}/>}
      </primitive>
    )}
    {promotedClassicActor && (
      <primitive object={promotedClassicActor.root} position={[tx,0,tz]} rotation-y={facing[color]} visible={false}/>
    )}
    {warriorActor && (
      <primitive object={warriorActor.root} position={[x,0,z]} rotation-y={facing[color]}
        onClick={clickHandler} onPointerOver={overHandler} onPointerOut={outHandler}>
        <mesh geometry={warriorHitAreas[type]} material={hitAreaMaterial}/>
        <primitive object={baseRing}/>
      </primitive>
    )}
    {livingDuelParticipant && seq && (
      <TransformBurst
        position={[x, 0, z]}
        color={color}
        subtle={!seq.cinematic}
        progress={() => {
          return transformInProgress(seq, frame(seq, performance.now()).progress)
        }}
      />
    )}
    {livingDuelParticipant && attacking && seq && (
      <TransformBurst
        position={[tx, 0, tz]}
        color={color}
        subtle={!seq.cinematic}
        progress={() => {
          return transformOutProgress(seq, frame(seq, performance.now()).progress)
        }}
      />
    )}
    {livingSurrenderKing && seq && (
      <TransformBurst
        position={[x, 0, z]}
        color={color}
        progress={() => {
          const end = frame(seq, performance.now()).endProgress
          return end > 0 && end <= 0.18 ? end / 0.18 : 0
        }}
      />
    )}
    {showWeaponTrail && attacking && handR && <WeaponTrail seq={seq!} hand={handR}/>}
    {showWeaponTrail && attacking && type==='q' && handL && <WeaponTrail seq={seq!} left hand={handL}/>}
    {defending && seq?.cinematic && animated && <Dissolve seq={seq} mesh={animated}/>}
  </>
})
