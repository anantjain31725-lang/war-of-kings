import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Euler,
  MeshBasicMaterial, MeshStandardMaterial, RingGeometry,
  Vector3, type Mesh, type Object3D, type SkinnedMesh, type Sprite,
  CanvasTexture, Color, type InstancedMesh, Matrix4, Quaternion,
} from 'three'
import type { Color as ChessColor } from 'chess.js'
import { clash, clamp, duelProgress, ease, frame, impact, landing, type Sequence } from './timeline'
import { center } from '../board/coordinates'
import { capturedAt } from '../engine/rules'
import { height } from '../pieces/models'
import { grip, secondGrip } from '../pieces/armory'

const length = {p:.44, r:.82, b:.64, n:1.05, k:.64, q:.49}
const samples = 10

function ribbon() {
  const geometry = new BufferGeometry()
  const positions = new BufferAttribute(new Float32Array(samples*6),3)
  const uv = []
  const indices = []
  for (let i=0; i<samples; i++) {
    const age = i/(samples-1)
    uv.push(age,0,age,1)
    const k = i*2
    if (i>0) indices.push(k-2,k-1,k,k-1,k+1,k)
  }
  geometry.setAttribute('position',positions)
  geometry.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2))
  geometry.setIndex(indices)
  return {geometry,positions}
}

// A short ribbon in world space tracks the real bones, even as the camera moves.
export function WeaponTrail({hand,seq,left=false}:{hand:Object3D,seq:Sequence,left?:boolean}) {
  const ref = useRef<Mesh>(null)
  const type = seq.move.piece
  const {geometry,positions} = useMemo(ribbon,[])
  const tip = useMemo(()=>new Vector3(0,height[type]*length[type],0)
    .applyEuler(new Euler(...(left ? secondGrip : grip[type]))),[left,type])
  const point = useMemo(()=>new Vector3(),[])
  const uniforms = useMemo(()=>({alpha:{value:0}}),[])
  const prev = useRef(-1)
  useEffect(()=>()=>geometry.dispose(),[geometry])
  useFrame(()=>{
    if (!ref.current) return
    const t = duelProgress(seq, frame(seq,performance.now()).progress)
    const duringBind = seq.cinematic && type!=='n' && (type==='q' ? left : !left) && t>.221 && t<.36
    const cut = left ? .55 : .457
    const span = duringBind ? (t-.221)/.139 : (t-cut)/.184
    ref.current.visible = span>0 && span<1
    if (!ref.current.visible) { prev.current=-1; return }
    hand.updateWorldMatrix(true,false)
    const buffer = positions.array
    buffer.copyWithin(6,0,buffer.length-6)
    point.copy(tip).multiplyScalar(.32).applyMatrix4(hand.matrixWorld).toArray(buffer,0)
    point.copy(tip).applyMatrix4(hand.matrixWorld).toArray(buffer,3)
    if (prev.current<0 || t-prev.current>.035) {
      for (let i=1;i<samples;i++) buffer.copyWithin(i*6,0,6)
    }
    prev.current=t
    positions.needsUpdate=true
    uniforms.alpha.value=Math.sin(Math.PI*span)*(seq.cinematic ? .78 : .36)
  })
  return <mesh ref={ref} geometry={geometry} frustumCulled={false}>
    <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} uniforms={uniforms}
      vertexShader="varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}"
      fragmentShader={`varying vec2 v; uniform float alpha;
        void main(){
          float rim = smoothstep(.88,1.,v.y);
          float inv = max(0., 1. - v.x);
          float fade = inv * inv * v.y * (.36 + rim);
          gl_FragColor=vec4(.88,.93,1.,alpha*fade);
        }`}/>
  </mesh>
}

// Only the defeated warrior gets this material. Its skinned surface erodes
// into embers after ground contact, leaving the shared army palette intact.
export function Dissolve({mesh,seq}:{mesh:SkinnedMesh,seq:Sequence}) {
  const burn = useMemo(()=>({value:0}),[])
  useEffect(()=>{
    const original = mesh.material as MeshStandardMaterial
    const ashes = original.clone()
    ashes.onBeforeCompile = shader=>{
      shader.uniforms.burn = burn
      shader.vertexShader = 'varying vec3 surface;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nsurface=position;')
      shader.fragmentShader = 'varying vec3 surface; uniform float burn;\n' + shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
          vec3 tile=floor(surface*52.);
          float noise=fract(sin(dot(tile,vec3(12.9898,78.233,46.31)))*43758.5453);
          float edge=noise*.52 + surface.y*.38 + .11 - burn*1.28;
          if(edge < 0.) discard;
          outgoingLight += vec3(3.5,.94,.12) * (1.-smoothstep(0.,.085,edge));
          #include <opaque_fragment>`)
    }
    mesh.material=ashes
    return ()=>{mesh.material=original; mesh.castShadow=true; ashes.dispose()}
  },[mesh,burn])
  useFrame(()=>{
    burn.value=ease((duelProgress(seq, frame(seq,performance.now()).progress)-.805)/.099)
    mesh.castShadow=burn.value<.38
  })
  return null
}

function softLight() {
  const canvas = document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')!
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#fff')
  gradient.addColorStop(.22,'#ffffff8c')
  gradient.addColorStop(1,'#ffffff00')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,128,128)
  return new CanvasTexture(canvas)
}

const count=72
const particles=Array.from({length:count},(_,i)=>{
  const angle=i*2.39996
  const speed=.32+.79*((i*31)%61)/61
  return {x:Math.cos(angle)*speed,z:Math.sin(angle)*speed,y:.35+(i*23%47)/36}
})
const up=new Vector3(0,1,0)

export function Impact({seq}:{seq:Sequence}) {
  const sparks=useRef<InstancedMesh>(null)
  const flare=useRef<Sprite>(null)
  const dust=useRef<Sprite>(null)
  const texture=useMemo(softLight,[])
  useEffect(()=>()=>texture.dispose(),[texture])
  const [x,z]=center(capturedAt(seq.move))
  const [fx,fz]=center(seq.move.from)
  const d=Math.hypot(x-fx,z-fz)
  const dx=(x-fx)/d, dz=(z-fz)/d
  const heavy=['n','r','b'].includes(seq.move.piece)
  const sparkCount = seq.cinematic ? count : 16
  const {matrix,point,scale,rotation,dir,color}=useMemo(()=>({
    matrix:new Matrix4(), point:new Vector3(), scale:new Vector3(), rotation:new Quaternion(),
    dir:new Vector3(), color:new Color(),
  }),[])
  useFrame(()=>{
    if (!sparks.current || !flare.current || !dust.current) return
    const t=duelProgress(seq, frame(seq,performance.now()).progress)
    const first=t<impact
    const fall=t>=landing
    const p=fall ? (t-landing)/.186 : (t-(first?clash:impact))/.164
    const show=p>=0 && p<1 && (seq.cinematic ? (!first || seq.move.piece!=='n') : !first && !fall && p < .6)
    sparks.current.visible=show
    flare.current.visible=seq.cinematic && show && !fall && p<.28
    dust.current.visible=show && fall
    if (!show) return
    const amount=!seq.cinematic || first ? .58 : heavy ? 1.25 : .92
    const offset=fall ? .39 : first ? -.25 : -.106
    const y=fall ? .07 : seq.move.captured==='n' ? .88 : .64
    const ox=x+dx*offset, oz=z+dz*offset
    flare.current.position.set(ox,y,oz)
    flare.current.scale.setScalar((.88+p*.65)*amount)
    flare.current.material.opacity=clamp(1-p/.24)*.62
    dust.current.position.set(ox,.105+p*.25,oz)
    dust.current.scale.set(1.25+2*p,.3+.8*p,1)
    dust.current.material.opacity=.63*Math.sin(Math.PI*Math.sqrt(p))
    const gravity=fall ? .18 : 1.72
    for(let i=0;i<sparkCount;i++) {
      const v=particles[i]
      const age=clamp(p*(1+(i%6)*.14))
      const fade=1-age
      const m=fall ? .32+age*.43 : age*amount
      point.set(ox+v.x*m,y+v.y*age-gravity*age*age,oz+v.z*m)
      dir.set(v.x,v.y-2*gravity*age,v.z).normalize()
      rotation.setFromUnitVectors(up,dir)
      const size=(.0055+.0022*(i%3))*fade
      scale.set(size,fall?size*1.35:size*(3.2+i%6),size)
      matrix.compose(point,rotation,scale)
      sparks.current.setMatrixAt(i,matrix)
      color.setRGB(1,.32+fade*.42,fade*fade*.28)
      sparks.current.setColorAt(i,color)
    }
    sparks.current.instanceMatrix.needsUpdate=true
    if (sparks.current.instanceColor) sparks.current.instanceColor.needsUpdate=true
  })
  return <>
    <instancedMesh ref={sparks} args={[undefined,undefined,sparkCount]} frustumCulled={false}>
      <boxGeometry/><meshBasicMaterial transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false}/>
    </instancedMesh>
    <sprite ref={flare}><spriteMaterial map={texture} color="#ffc770" depthWrite={false} blending={AdditiveBlending}/></sprite>
    <sprite ref={dust}><spriteMaterial map={texture} color="#c2a585" depthWrite={false}/></sprite>
  </>
}

const burstCount = 36
const burstRingGeo = new RingGeometry(0.28, 0.44, 36)
const burstPillarGeo = new CylinderGeometry(0.24, 0.42, 1.32, 24, 1, true)
const burstSeeds = Array.from({ length: burstCount }, (_, i) => ({
  angle: (i / burstCount) * Math.PI * 2,
  radius: 0.22 + ((i * 19) % 23) / 100,
  height: 0.65 + ((i * 13) % 17) / 22,
  size: 0.018 + ((i * 7) % 5) * 0.004,
}))

/**
 * Glowing gold & army-colored magical reveal/return burst for Living Chess transformations.
 * Runs cleanly without touching shared piece materials.
 */
export function TransformBurst({
  position,
  color,
  progress,
  subtle = false,
}: {
  position: [number, number, number]
  color: ChessColor
  progress: () => number
  subtle?: boolean
}) {
  const ringRef = useRef<Mesh>(null)
  const pillarRef = useRef<Mesh>(null)
  const sparksRef = useRef<InstancedMesh>(null)
  const { matrix, point, scale, quat, col, armyCol, goldCol } = useMemo(() => ({
    matrix: new Matrix4(),
    point: new Vector3(),
    scale: new Vector3(),
    quat: new Quaternion(),
    col: new Color(),
    armyCol: new Color(color === 'w' ? '#58a2ff' : '#e6334a'),
    goldCol: new Color('#ffd46b'),
  }), [color])

  useFrame(() => {
    const p = progress()
    const visible = p > 0 && p < 1
    if (ringRef.current) ringRef.current.visible = visible
    if (pillarRef.current) pillarRef.current.visible = visible
    if (sparksRef.current) sparksRef.current.visible = visible
    if (!visible) return

    const env = Math.sin(Math.PI * p)
    if (ringRef.current) {
      const rScale = 0.72 + p * (subtle ? .5 : 1.18)
      ringRef.current.scale.set(rScale, rScale, 1)
      ;(ringRef.current.material as MeshBasicMaterial).opacity = env * (subtle ? .44 : .88)
    }
    if (pillarRef.current) {
      const pScale = 0.75 + env * 0.35
      pillarRef.current.scale.set(pScale, 0.55 + env * 0.65, pScale)
      ;(pillarRef.current.material as MeshBasicMaterial).opacity = env * 0.28
    }
    if (sparksRef.current) {
      for (let i = 0; i < burstCount; i++) {
        const s = burstSeeds[i]
        const theta = s.angle + p * 3.8
        const rad = s.radius * (0.65 + 0.9 * Math.sin(Math.PI * p))
        const y = 0.04 + s.height * (p * 0.88 + (i % 4) * 0.07)
        point.set(Math.cos(theta) * rad, y, Math.sin(theta) * rad)
        const sz = s.size * (0.4 + env * 0.95)
        scale.set(sz, sz * 2.2, sz)
        matrix.compose(point, quat, scale)
        sparksRef.current.setMatrixAt(i, matrix)
        col.copy(i % 2 === 0 ? goldCol : armyCol)
        sparksRef.current.setColorAt(i, col)
      }
      sparksRef.current.instanceMatrix.needsUpdate = true
      if (sparksRef.current.instanceColor) sparksRef.current.instanceColor.needsUpdate = true
    }
  })

  return (
    <group position={position}>
      <mesh ref={ringRef} geometry={burstRingGeo} rotation-x={-Math.PI / 2} position-y={0.032} renderOrder={7} visible={false}>
        <meshBasicMaterial color={color === 'w' ? '#a8d1ff' : '#ffb866'} transparent opacity={0}
          depthWrite={false} blending={AdditiveBlending} side={DoubleSide} toneMapped={false} />
      </mesh>
      {!subtle && <>
        <mesh ref={pillarRef} geometry={burstPillarGeo} position-y={0.62} renderOrder={6} visible={false}>
          <meshBasicMaterial color={color === 'w' ? '#7abaff' : '#ff5e4d'} transparent opacity={0}
            depthWrite={false} blending={AdditiveBlending} side={DoubleSide} toneMapped={false} />
        </mesh>
        <instancedMesh ref={sparksRef} args={[undefined, undefined, burstCount]} frustumCulled={false} visible={false}>
          <boxGeometry />
          <meshBasicMaterial transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </instancedMesh>
      </>}
    </group>
  )
}
