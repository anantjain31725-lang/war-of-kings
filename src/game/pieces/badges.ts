import { CanvasTexture, InstancedBufferAttribute, PlaneGeometry, ShaderMaterial, SRGBColorSpace } from 'three'
import type { Color, PieceSymbol } from 'chess.js'
import { chessGlyphPaths } from '../../components/ChessIcons'

const classes = ['p', 'n', 'b', 'r', 'q', 'k'] as const
let atlas: CanvasTexture | undefined

function drawBadge(type: PieceSymbol, color: Color) {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!

  const white = color === 'w'
  const cx = size / 2
  const cy = size / 2
  const r = 54

  // Soft outer drop shadow for legibility on both light marble and dark slate tiles
  ctx.save()
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)'
  ctx.shadowBlur = 8
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = white ? '#0f2f6b' : '#260b11'
  ctx.fill()
  ctx.restore()

  // Inner disc fill
  const grad = ctx.createRadialGradient(cx, cy - 16, 6, cx, cy, r)
  if (white) {
    grad.addColorStop(0, '#2a64c8')
    grad.addColorStop(1, '#0e285b')
  } else {
    grad.addColorStop(0, '#a81e33')
    grad.addColorStop(1, '#3d0812')
  }
  ctx.beginPath()
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2)
  ctx.fillStyle = grad
  ctx.fill()

  // Crisp metallic outer ring
  ctx.lineWidth = 6
  ctx.strokeStyle = white ? '#eef4ff' : '#e4ab55'
  ctx.stroke()

  // Vector Staunton chess silhouette
  ctx.save()
  ctx.translate(cx - 42, cy - 42)
  ctx.scale(84 / 64, 84 / 64)
  const path = new Path2D(chessGlyphPaths[type])
  ctx.fillStyle = '#fff2d7'
  ctx.strokeStyle = white ? '#0a1c42' : '#3d0812'
  ctx.lineWidth = 2.8
  ctx.lineJoin = 'round'
  ctx.fill(path)
  ctx.stroke(path)
  ctx.restore()

  return canvas
}

function badgeAtlas() {
  if (atlas) return atlas
  const canvas = document.createElement('canvas')
  canvas.width = 128 * classes.length
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  classes.forEach((type, i) => {
    ctx.drawImage(drawBadge(type, 'w'), i * 128, 0)
    ctx.drawImage(drawBadge(type, 'b'), i * 128, 128)
  })
  atlas = new CanvasTexture(canvas)
  atlas.colorSpace = SRGBColorSpace
  return atlas
}

export function createBadgeBatch() {
  const geometry = new PlaneGeometry(.31, .31)
  const tile = new InstancedBufferAttribute(new Float32Array(32 * 2), 2)
  geometry.setAttribute('tile', tile)
  const material = new ShaderMaterial({
    uniforms: { atlas: { value: badgeAtlas() } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      attribute vec2 tile;
      varying vec2 badgeUv;
      void main() {
        vec3 ground = instanceMatrix[3].xyz;
        vec2 toward = cameraPosition.xz - ground.xz;
        ground.xz += .42 * toward / max(length(toward), .001);
        vec4 eye = viewMatrix * vec4(ground, 1.);
        eye.xy += position.xy * instanceMatrix[0][0];
        gl_Position = projectionMatrix * eye;
        badgeUv = (uv + tile) / vec2(6., 2.);
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 badgeUv;
      void main() {
        gl_FragColor = texture2D(atlas, badgeUv);
        #include <colorspace_fragment>
      }`,
  })
  return { geometry, material, tile }
}

export function badgeColumn(type: PieceSymbol) {
  return classes.indexOf(type)
}
