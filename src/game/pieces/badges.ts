import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Color, PieceSymbol } from 'chess.js'
import { chessGlyphPaths } from '../../components/ChessIcons'

const cache = new Map<string, CanvasTexture>()

/**
 * Generates a crisp circular medallion CanvasTexture displaying a high-contrast
 * standard Staunton chess silhouette for warrior class markers.
 */
export function pieceBadgeTexture(type: PieceSymbol, color: Color): CanvasTexture {
  const key = color + type
  const existing = cache.get(key)
  if (existing) return existing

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

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  cache.set(key, texture)
  return texture
}

export function disposeBadgeTextures() {
  for (const tex of cache.values()) tex.dispose()
  cache.clear()
}
