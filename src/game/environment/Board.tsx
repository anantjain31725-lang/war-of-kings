import { useEffect, useMemo } from 'react'
import { CanvasTexture, Color, PlaneGeometry, SRGBColorSpace, Vector2, type MeshStandardMaterial, type Texture } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Blocks, useGeometry } from './blocks'

function chessTiles() {
  const tiles = new Blocks(3.85)
  const ivory = new Color(1.18, 1.22, 1.29)
  const slate = new Color(0.055, 0.102, 0.184)
  for (let rank = 1; rank <= 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const tile = new RoundedBoxGeometry(0.992, 0.095, 0.992, 1, 0.012)
      tile.translate(file - 3.5, -0.0475, 4.5 - rank)
      tiles.add(tile, (file + rank) % 2 === 1 ? slate : ivory)
      // The original slabs were cut separately. Vary vein orientation and position.
      const uv = tile.getAttribute('uv')
      const rotation = rank * 17 + file * 11
      const cos = Math.cos(rotation)
      const sin = Math.sin(rotation)
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i)
        const v = uv.getY(i)
        uv.setXY(i, u * cos - v * sin, u * sin + v * cos)
      }
    }
  }
  return tiles.finish()
}

function dais() {
  const stone = new Blocks(3.7)
  stone.box(0, -0.456, 0, 9.86, 0.14, 9.86, '#525e71')
  stone.box(0, -0.374, 0, 9.49, 0.13, 9.49, '#485365')
  stone.box(0, -0.305, 0, 9.13, 0.14, 9.13, '#7c8da4')
  stone.box(0, -0.218, 0, 8.89, 0.15, 8.89, '#344152')
  stone.box(0, -0.135, 0, 8.83, 0.09, 8.83, '#687082')
  stone.box(0, -0.085, 0, 8.66, 0.056, 8.66, '#0b0d11')
  for (const dir of [-1, 1]) {
    stone.box(0, -0.049, dir * 4.167, 8.66, 0.094, 0.326, '#374354')
    stone.box(dir * 4.167, -0.049, 0, 0.326, 0.094, 8, '#374354')
  }
  return stone.finish()
}

function inlay() {
  const brass = new Blocks()
  for (const dir of [-1, 1]) {
    for (const [r, y, width, height] of [
      [4.014, -0.012, 0.025, 0.028],
      [4.053, -0.003, 0.007, 0.01],
      [4.283, -0.003, 0.007, 0.01],
      [4.338, -0.05, 0.045, 0.105],
      [4.42, -0.15, 0.012, 0.045],
      [4.53, -0.242, 0.026, 0.018],
    ]) {
      const tint = width > 0.03 ? '#b48444' : '#ebc375'
      brass.box(0, y, dir * r, r * 2 + width, height, width, tint)
      brass.box(dir * r, y, 0, width, height, r * 2 - width, tint)
    }
    for (let i = -3; i <= 3; i++) {
      brass.box(i, 0.003, dir * 4.168, 0.041, 0.009, 0.041, '#e5b66c', Math.PI / 4)
      brass.box(dir * 4.168, 0.003, i, 0.041, 0.009, 0.041, '#e5b66c', Math.PI / 4)
    }
    for (const side of [-1, 1]) {
      const x = 4.168 * side
      const z = 4.168 * dir
      brass.box(x, 0.002, z, 0.215, 0.013, 0.215, '#b68951', Math.PI / 4)
      brass.box(x, 0.008, z, 0.177, 0.012, 0.177, '#523c25')
      brass.box(x, 0.016, z, 0.123, 0.012, 0.123, '#e2bb75', Math.PI / 4)
      brass.column(x, 0.029, z, 0.019, 0.06, 0.02, '#eac87f', 8)
    }
  }
  return brass.finish()
}

// Four narrow strips share a single atlas, leaving the center of the board unshaded.
function coordinateStrips() {
  const strips = []
  for (const direction of [-1, 1]) {
    for (const vertical of [false, true]) {
      const strip = new PlaneGeometry(8, 0.25)
      const uv = strip.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) {
        uv.setY(i, (uv.getY(i) + (vertical ? 0 : 1)) / 2)
      }
      strip.rotateX(-Math.PI / 2).translate(0, 0.002, 4.168 * direction)
      if (vertical) strip.rotateY(Math.PI / 2)
      strips.push(strip)
    }
  }
  return mergeGeometries(strips)
}

function coordinateAtlas(flipped: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.font = 'bold 50px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#f0d7a2'
  ctx.shadowColor = '#09090c'
  ctx.shadowOffsetY = 2
  ctx.shadowBlur = 2
  for (let i = 0; i < 8; i++) {
    for (const vertical of [false, true]) {
      ctx.save()
      ctx.translate(i * 256 + 128, vertical ? 96 : 32)
      ctx.rotate((vertical ? Math.PI / 2 : 0) + (flipped ? Math.PI : 0))
      ctx.fillText(vertical ? String(i + 1) : 'ABCDEFGH'[i], 0, 2)
      ctx.restore()
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function Coordinates({ flipped }: { flipped: boolean }) {
  const map = useMemo(() => coordinateAtlas(flipped), [flipped])
  useEffect(() => () => map.dispose(), [map])
  const labels = useGeometry(coordinateStrips)
  return <mesh geometry={labels}>
    <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
  </mesh>
}

interface BoardProps {
  marble: Texture
  marbleNormal: Texture
  marbleRough: Texture
  coordinates: boolean
  flipped: boolean
  low: boolean
}

// Soften the deepest fissures so that dark veins never obscure a square's color.
function polishMarble(shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0]) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
    vec3 stone = texture2D(map, vMapUv).rgb;
    diffuseColor.rgb *= mix(vec3(.33, .273, .21), stone, .68);
  `)
}

export function Board({ marble, marbleNormal, marbleRough, coordinates, flipped, low }: BoardProps) {
  const squares = useGeometry(chessTiles)
  const base = useGeometry(dais)
  const filigree = useGeometry(inlay)
  const marbleScale = useMemo(() => new Vector2(0.2, 0.2), [])
  return <group>
    <mesh geometry={squares} receiveShadow>
      <meshStandardMaterial
        map={marble}
        normalMap={low ? null : marbleNormal}
        roughnessMap={low ? null : marbleRough}
        normalScale={marbleScale}
        vertexColors
        roughness={low ? 0.48 : 0.68}
        metalness={0.05}
        onBeforeCompile={polishMarble}
      />
    </mesh>
    <mesh geometry={base} receiveShadow>
      <meshStandardMaterial map={marble} vertexColors roughness={0.62} />
    </mesh>
    <mesh geometry={filigree} receiveShadow>
      <meshStandardMaterial vertexColors metalness={0.76} roughness={0.28} />
    </mesh>
    {coordinates && <Coordinates flipped={flipped} />}
  </group>
}
