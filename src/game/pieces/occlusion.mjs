import { Vector3 } from 'three'

// Offline only. Render orthographic depth from evenly distributed directions,
// accumulating per-vertex sky visibility in the bind pose directly into vertex colors.
// UV coordinates are left completely untouched for the 1024x1024 PBR atlas.
const size = 256
const samples = 48

function rasterize(depth, a, b, c) {
  const minX = Math.ceil(Math.min(a.x, b.x, c.x))
  const maxX = Math.floor(Math.max(a.x, b.x, c.x))
  const minY = Math.ceil(Math.min(a.y, b.y, c.y))
  const maxY = Math.floor(Math.max(a.y, b.y, c.y))
  const dx1 = b.x - a.x
  const dx2 = c.x - a.x
  const dy1 = b.y - a.y
  const dy2 = c.y - a.y
  const determinant = dx1 * dy2 - dx2 * dy1
  if (Math.abs(determinant) < 0.00001) return
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const u = ((x - a.x) * dy2 - (y - a.y) * dx2) / determinant
      const v = ((y - a.y) * dx1 - (x - a.x) * dy1) / determinant
      if (u < 0 || v < 0 || u + v > 1) continue
      const z = a.z * (1 - u - v) + b.z * u + c.z * v
      const p = y * size + x
      depth[p] = Math.max(depth[p], z)
    }
  }
}

export function bakeOcclusion(geometry) {
  const { position, normal, color } = geometry.attributes
  const count = position.count
  const triangles = geometry.index.array
  const { radius, center } = geometry.boundingSphere
  const points = Array.from({ length: count }, (_, i) => new Vector3().fromBufferAttribute(position, i).sub(center))
  const screen = points.map(() => new Vector3())
  const normals = points.map((_, i) => new Vector3().fromBufferAttribute(normal, i))
  const depth = new Float32Array(size * size)
  const visible = new Float32Array(count)
  const total = new Float32Array(count)
  const scale = (size - 2) / (2 * radius)
  for (let i = 0; i < samples; i++) {
    const azimuth = i * Math.PI * (3 - Math.sqrt(5))
    const vertical = 1 - (2 * i + 1) / samples
    const horizontal = Math.sqrt(1 - vertical ** 2)
    const eye = new Vector3(horizontal * Math.cos(azimuth), vertical, horizontal * Math.sin(azimuth))
    const right = new Vector3(0, 1, 0).cross(eye).normalize()
    const up = eye.clone().cross(right)
    depth.fill(-Infinity)
    for (let j = 0; j < count; j++) {
      const point = points[j]
      screen[j].set(size / 2 + point.dot(right) * scale, size / 2 + point.dot(up) * scale, point.dot(eye))
    }
    for (let j = 0; j < triangles.length; j += 3) {
      rasterize(depth, screen[triangles[j]], screen[triangles[j + 1]], screen[triangles[j + 2]])
    }
    for (let j = 0; j < count; j++) {
      const weight = Math.max(0, normals[j].dot(eye))
      total[j] += weight
      const { x, y, z } = screen[j]
      const idx = Math.max(0, Math.min(size - 1, Math.round(y))) * size + Math.max(0, Math.min(size - 1, Math.round(x)))
      const distance = depth[idx] - z
      if (distance < 0.011) visible[j] += weight
    }
  }
  // Store neutral grayscale sky visibility so both armies share identical occlusion.
  for (let i = 0; i < count; i++) {
    const ambient = 0.28 + 0.72 * (total[i] ? visible[i] / total[i] : 1)
    color.setXYZ(i, ambient, ambient, ambient)
  }
}
