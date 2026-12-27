import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, BufferAttribute, Color, Group, PlaneGeometry, Vector2, type Texture } from 'three'
import { Blocks, useGeometry } from './blocks'

const TAU = Math.PI * 2
const granitic = new Color(0.32, 0.36, 0.46)
const limestone = new Color(0.48, 0.51, 0.6)

/** A recessed doorway with a wedge-stone arch and iron bars. */
function arch(blocks: Blocks, x: number, z: number, radius: number, height: number) {
  const joint = radius * 0.18
  const depth = z + 0.04
  const dark = '#251d18'
  blocks.box(x, height / 2 - 0.28, z, radius * 2, height + 0.55, 0.085, dark)
  for (const sign of [-1, 1]) {
    const jamb = x + sign * (radius + joint / 2)
    blocks.box(jamb, height / 2, depth, joint, height, joint, limestone)
    blocks.box(jamb, height, depth, joint * 1.45, joint, joint * 1.5, limestone)
    blocks.box(jamb, 0, depth, joint * 1.6, joint * 2, joint * 1.5, limestone)
  }
  for (let i = -7; i <= 7; i++) {
    const angle = i * Math.PI / 15
    const distance = radius + joint / 2
    const voussoir = new BoxGeometry(radius * 0.222, joint * (i ? 1 : 1.5), joint * 1.3)
    voussoir.rotateZ(angle).translate(x - distance * Math.sin(angle), height + distance * Math.cos(angle), depth)
    blocks.add(voussoir, i % 2 ? granitic : limestone)
    const offset = i * radius / 7.5
    const crown = Math.sqrt(radius * radius - offset * offset)
    blocks.box(x + offset, height + crown / 2, z, radius / 7.34, crown, 0.08, dark)
    blocks.box(x + offset, (height + crown) / 2 - 0.2, z + 0.065, 0.045, height + crown + 0.4, 0.05, '#8a8177')
  }
  for (let i = 0; i < 4; i++) {
    blocks.box(x, i * height / 3, z + 0.08, 2 * radius, 0.065, 0.05, '#97918a')
  }
}

function tower(blocks: Blocks, x: number, z: number, height: number, radius: number) {
  const metal = '#5f7299'
  blocks.column(x, height / 2 - 0.5, z, radius, radius * 1.11, height, granitic, 20)
  blocks.column(x, height - 0.53, z, radius * 1.18, radius, 0.48, limestone, 20)
  blocks.column(x, height - 0.18, z, radius * 1.18, radius * 1.18, 0.29, granitic, 20)
  blocks.column(x, height + 0.02, z, radius * 1.22, radius * 1.22, 0.11, limestone, 20)
  blocks.column(x, height * 0.6, z, radius * 1.08, radius * 1.09, 0.16, limestone, 20)
  for (let i = 0; i < 14; i++) {
    const a = i * TAU / 14
    const dx = radius * Math.sin(a)
    const dz = radius * Math.cos(a)
    blocks.box(x + dx * 1.06, height + 0.32, z + dz * 1.06, radius * 0.28, 0.5, radius * 0.32, granitic, a)
    blocks.box(x + dx * 1.06, height + 0.59, z + dz * 1.06, radius * 0.32, 0.07, radius * 0.36, limestone, a)
    blocks.box(x + dx, height - 0.88, z + dz, radius * 0.2, 0.33, radius * 0.26, limestone, a)
    if (i % 2 === 0) {
      blocks.box(x + dx, height - 1.85, z + dz, radius * 0.115, 0.84, 0.09, '#241d1b', a)
    }
  }
  if (height > 7) {
    blocks.column(x, height + 0.56, z, radius * 0.77, radius * 0.77, 1.25, granitic, 16)
    blocks.column(x, height + 1.38, z, radius * 0.66, radius, 0.47, metal, 16)
    blocks.column(x, height + 3.57, z, 0.035, radius * 0.69, 4.12, metal, 16)
    blocks.column(x, height + 5.7, z, 0.014, 0.065, 0.92, '#c79558', 8)
  }
}

function rampart() {
  const wall = new Blocks(1.89)
  wall.box(0, 1.94, -12.7, 25, 5.05, 1.45, granitic)
  wall.box(0, 4.48, -12.7, 25, 0.24, 1.82, limestone)
  wall.box(0, 3.85, -12.7, 25, 0.13, 1.66, limestone)
  wall.box(0, 0, -12.7, 25, 1.04, 1.95, limestone)
  for (let i = -12; i <= 12; i++) {
    wall.box(i, 4.9, -12.1, 0.52, 0.7, 0.6, granitic)
    wall.box(i, 5.24, -12.1, 0.58, 0.09, 0.67, limestone)
    wall.box(i, 4.2, -12, 0.31, 0.43, 0.45, limestone)
  }
  wall.box(0, 2.42, -12, 5.6, 6, 1.25, granitic)
  wall.box(0, 5.45, -12, 5.96, 0.24, 1.6, limestone)
  arch(wall, 0, -11.33, 1.47, 2.36)
  for (const sign of [-1, 1]) {
    arch(wall, sign * 4.9, -11.93, 0.73, 1.93)
    arch(wall, sign * 9.8, -11.93, 0.73, 1.93)
    tower(wall, sign * 2.49, -11.66, 6.47, 0.93)
    tower(wall, sign * 7.34, -11.9, 8.73, 1.39)
    tower(wall, sign * 10.4, -19.3, 12.55, 1.83)
  }
  return wall.finish()
}

function ground() {
  const surface = new PlaneGeometry(27, 27, 108, 108)
  surface.rotateX(-Math.PI / 2)
  surface.translate(0, -0.514, 0)
  const { position, uv } = surface.attributes
  const colors = new Float32Array(position.count * 3)
  const tint = new Color()
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(position.getX(i))
    const z = Math.abs(position.getZ(i))
    const edge = Math.max(x, z)
    // Bake occlusion under the plinth and warm pools of torchlight into the cobbles.
    const pedestal = Math.min((x - 5.9) ** 2 + (z - 5.6) ** 2, (x - 7.3) ** 2 + (z - 1.3) ** 2)
    const shade = Math.min(1, Math.max(0.12, edge - 4.66)) * Math.min(1, Math.max(0.2, (12 - edge) / 4))
    const lightDistance = (x - 5.49) ** 2 + (z - 3.64) ** 2
    const warmth = 0.72 / (0.34 + lightDistance ** 1.55)
    tint.setRGB(0.14 * shade + warmth * 0.64, 0.17 * shade + warmth * 0.25, 0.25 * shade + warmth * 0.06)
    tint.multiplyScalar(Math.min(1, 0.03 + Math.min(pedestal, lightDistance) * 0.58))
    tint.toArray(colors, i * 3)
    uv.setXY(i, uv.getX(i) * 7.2, uv.getY(i) * 7.2)
  }
  surface.setAttribute('color', new BufferAttribute(colors, 3))
  return surface
}

interface FortressProps {
  floor: Texture
  floorNormal: Texture
  floorRough: Texture
  wall: Texture
  wallNormal: Texture
  wallRough: Texture
  low: boolean
}

export function Fortress({ floor, floorNormal, floorRough, wall, wallNormal, wallRough, low }: FortressProps) {
  const paving = useGeometry(ground)
  const facade = useGeometry(rampart)
  const enclosingWalls = useRef<Group>(null)
  const floorNormalScale = useMemo(() => new Vector2(0.7, 0.7), [])
  const wallNormalScale = useMemo(() => new Vector2(0.85, 0.85), [])
  useFrame(({ camera }) => {
    if (!enclosingWalls.current) return
    const { x, z } = camera.position
    const distances = [-z, -x, z, x]
    enclosingWalls.current.children.forEach((side, i) => {
      side.visible = distances[i] < 9.7
    })
  })
  return <group>
    <mesh geometry={paving} receiveShadow>
      <meshStandardMaterial
        map={floor}
        normalMap={low ? null : floorNormal}
        roughnessMap={low ? null : floorRough}
        normalScale={floorNormalScale}
        vertexColors
        roughness={low ? 0.76 : 0.9}
      />
    </mesh>
    <group ref={enclosingWalls}>
      {[0, 1, 2, 3].map(i => <mesh key={i} geometry={facade} rotation-y={i * Math.PI / 2}>
        <meshStandardMaterial
          map={wall}
          normalMap={low ? null : wallNormal}
          roughnessMap={low ? null : wallRough}
          normalScale={wallNormalScale}
          vertexColors
          roughness={low ? 0.92 : 1}
        />
      </mesh>)}
    </group>
  </group>
}
