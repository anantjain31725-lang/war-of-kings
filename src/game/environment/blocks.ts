import { useEffect, useMemo } from 'react'
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Tint = string | Color

/** Bake a material's static details into a single draw, with stone UVs in world units. */
export class Blocks {
  private parts: BufferGeometry[] = []

  constructor(private tileSize = 3) {}

  add(part: BufferGeometry, tint: Tint) {
    const color = new Color(tint)
    const { position, normal, uv } = part.attributes
    const colors = new Float32Array(position.count * 3)
    for (let i = 0; i < position.count; i++) {
      color.toArray(colors, i * 3)
      const horizontal = Math.abs(normal.getY(i)) > 0.7
      const alongZ = !horizontal && Math.abs(normal.getX(i)) > 0.7
      const u = alongZ ? position.getZ(i) : position.getX(i)
      const v = horizontal ? -position.getZ(i) : position.getY(i)
      uv.setXY(i, u / this.tileSize, v / this.tileSize)
    }
    part.setAttribute('color', new BufferAttribute(colors, 3))
    this.parts.push(part)
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, tint: Tint, yaw = 0) {
    this.add(new BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z), tint)
  }

  column(x: number, y: number, z: number, top: number, base: number, height: number, tint: Tint, sides = 12) {
    const column = new CylinderGeometry(top, base, height, sides)
    const original = column.getAttribute('uv').clone()
    this.add(column.translate(x, y, z), tint)
    const { normal, uv } = column.attributes
    const circumference = Math.PI * (top + base)
    for (let i = 0; i < normal.count; i++) {
      if (Math.abs(normal.getY(i)) < 0.99) {
        uv.setXY(i, original.getX(i) * circumference / this.tileSize,
          (original.getY(i) * height + y - height / 2) / this.tileSize)
      }
    }
  }

  finish() {
    const geometry = mergeGeometries(this.parts)
    this.parts.forEach(part => part.dispose())
    this.parts.length = 0
    return geometry
  }
}

export function useGeometry(factory: () => BufferGeometry) {
  const geometry = useMemo(factory, [factory])
  useEffect(() => () => geometry.dispose(), [geometry])
  return geometry
}
