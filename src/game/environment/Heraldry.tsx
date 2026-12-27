import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, DoubleSide, Group, PlaneGeometry, SRGBColorSpace, type Texture } from 'three'
import { Blocks, useGeometry } from './blocks'

function standardTexture(silver: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const trim = silver ? '#c4b68d' : '#c68e48'
  const dark = silver ? '#071934' : '#2e0206'
  ctx.fillStyle = silver ? '#163465' : '#721323'
  ctx.fillRect(0, 0, 256, 512)
  for (let i = 0; i < 512; i += 2) {
    ctx.fillStyle = '#0b070709'
    ctx.fillRect(0, i, 256, 1)
  }
  ctx.strokeStyle = trim
  ctx.fillStyle = trim
  ctx.lineWidth = 5
  ctx.strokeRect(8, 8, 240, 496)
  ctx.lineWidth = 1.5
  ctx.strokeRect(17, 17, 222, 478)
  for (let i = 0; i < 8; i++) {
    const y = 44 + i * 60
    for (const x of [17, 239]) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(Math.PI / 4)
      ctx.fillRect(-4, -4, 8, 8)
      ctx.restore()
    }
  }
  // Crown above a rising falcon or a downward spearhead.
  ctx.fill(new Path2D('M80 131 L72 93 L99 114 L106 96 L116 110 L128 78 L140 110 L150 96 L157 114 L184 93 L176 131 Z'))
  ctx.fillRect(80, 136, 96, 5)
  for (const sign of [-1, 1]) {
    ctx.save()
    ctx.translate(128, 153)
    ctx.scale(sign, 1)
    const wing = silver
      ? 'M0 24 L33 3 L16 42 L50 23 L92 0 L79 41 L46 51 L81 47 L64 71 L32 78 L61 79 L36 103 L20 97 L34 140 L0 124 Z'
      : 'M0 12 L23 54 L88 2 L64 65 L35 75 L62 82 L27 117 L14 147 L0 191 Z'
    ctx.fill(new Path2D(wing))
    ctx.restore()
  }
  ctx.fillStyle = dark
  ctx.fill(new Path2D('M128 202 L143 226 L128 268 L113 226 Z'))
  ctx.fillStyle = trim
  ctx.fill(new Path2D('M128 216 L134 226 L128 247 L122 226 Z'))
  ctx.fill(new Path2D('M128 362 L144 399 L128 455 L112 399 Z'))
  for (let i = 0; i < 256; i++) {
    const dim = 0.12 + 0.08 * Math.sin(i * 0.135) + 0.04 * Math.sin(i * 0.3)
    ctx.fillStyle = 'rgba(5, 2, 7,' + dim + ')'
    ctx.fillRect(i, 0, 1, 512)
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}

function fabric() {
  const cloth = new PlaneGeometry(1.31, 2.2, 30, 8)
  const { position, uv } = cloth.attributes
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i)
    const v = uv.getY(i)
    const point = (1 - 2 * Math.abs(u - 0.5)) * Math.max(0, 1 - v * 5)
    const fold = Math.sin(32 * u + v * 1.8) * 0.04 + Math.sin(16 * u + v) * 0.02
    position.setY(i, position.getY(i) - point * 0.34)
    position.setZ(i, fold + 0.16 * (1 - v) ** 2)
  }
  cloth.computeVertexNormals()
  return cloth
}

function flagstaff() {
  const pole = new Blocks()
  const bronze = '#ae854a'
  const base = '#303442'
  pole.column(0, -0.41, 0, 0.43, 0.5, 0.2, base, 8)
  pole.column(0, -0.25, 0, 0.27, 0.38, 0.19, bronze, 8)
  pole.column(0, -0.06, 0, 0.12, 0.19, 0.32, base, 8)
  pole.column(0, 1.27, 0, 0.038, 0.067, 2.94, base)
  pole.column(0, 2.71, 0, 0.088, 0.038, 0.15, bronze, 8)
  pole.column(0, 2.94, 0, 0, 0.088, 0.31, bronze, 8)
  pole.box(0, 2.61, 0.082, 1.61, 0.052, 0.047, bronze)
  for (const x of [-0.76, 0.76]) pole.box(x, 2.61, 0.082, 0.083, 0.083, 0.083, bronze, Math.PI / 4)
  return pole.finish()
}

const flags = [[5.9, 5.6], [7.3, 1.3], [-5.9, 5.6], [-7.3, 1.3]]

function Standards({ map, side, reducedMotion }: { map: Texture, side: number, reducedMotion: boolean }) {
  const banner = useGeometry(fabric)
  const staff = useGeometry(flagstaff)
  const group = useRef<Group>(null)
  useFrame(({ camera, clock }) => {
    if (!group.current) return
    const { x, y, z } = camera.position
    group.current.children.forEach((standard, i) => {
      const dx = standard.position.x - x
      const dz = standard.position.z - z
      // Hide a foreground standard if the sightline through its rail reaches the board.
      const ratio = 2.75 / Math.max(y - 2.75, 0.1)
      const railX = standard.position.x + dx * ratio
      const railZ = standard.position.z + dz * ratio
      standard.visible = (y < 3 || Math.max(Math.abs(railX), Math.abs(railZ)) > 4.9) && dx * dx + dz * dz > 1
      standard.children[1].rotation.x = reducedMotion ? 0 : Math.sin(clock.elapsedTime * 1.5 + i) * 0.046
    })
  })
  return <>
    <group ref={group}>
      {flags.map(([x, z], i) => <group key={i} position={[x, 0, z * side]} rotation-y={Math.atan2(-x, -z * side)}>
        <mesh geometry={staff}>
          <meshStandardMaterial vertexColors metalness={0.55} roughness={0.42} />
        </mesh>
        <group position={[0, 2.61, 0.1]}>
          <mesh geometry={banner} position-y={-1.1}>
            <meshStandardMaterial map={map} side={DoubleSide} roughness={0.94} />
          </mesh>
        </group>
      </group>)}
    </group>
    <mesh position={[0, -0.507, side * 8.11]} rotation={[-Math.PI / 2, 0, side < 0 ? 0 : Math.PI]} receiveShadow>
      <planeGeometry args={[2.34, 6.34]} />
      <meshStandardMaterial map={map} color="#897974" roughness={0.92} />
    </mesh>
  </>
}

export function Heraldry({ reducedMotion }: { reducedMotion: boolean }) {
  const silver = useMemo(() => standardTexture(true), [])
  const crimson = useMemo(() => standardTexture(false), [])
  useEffect(() => () => {
    silver.dispose()
    crimson.dispose()
  }, [silver, crimson])
  return <>
    <Standards map={silver} side={1} reducedMotion={reducedMotion} />
    <Standards map={crimson} side={-1} reducedMotion={reducedMotion} />
  </>
}
