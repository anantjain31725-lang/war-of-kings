import {
  Bone, BufferGeometry, CatmullRomCurve3, Color, Euler, Float32BufferAttribute, Matrix4,
  MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3,
} from 'three'
import { palette, tileBounds, type Finish } from './materials.ts'

export type { Finish }
export type Point = [number, number, number]
export type Section = [height: number, radiusX: number, radiusZ: number, offsetZ?: number, offsetX?: number]

const up = new Vector3(0, 1, 0)
const colorCache = new Map<Finish, Color>()
function baseColor(finish: Finish) {
  let c = colorCache.get(finish)
  if (!c) {
    c = new Color(palette[finish][0])
    colorCache.set(finish, c)
  }
  return c
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v))
}

function mapUV(finish: Finish, u: number, v: number): [number, number] {
  const [u0, v0, uw, vh] = tileBounds(finish)
  return [u0 + clamp01(u) * uw, v0 + clamp01(v) * vh]
}

/**
 * High-tessellation anatomical procedural mesh builder.
 * Generates a single skinned mesh per piece class with smooth curved lofts,
 * multi-bone skin weights for capes, and tile-safe UVs into the 4x4 PBR atlas.
 */
export class Forge {
  constructor(private readonly detail = 1) {}

  private space = new Matrix4()
  private positions: number[] = []
  private colours: number[] = []
  private uv: number[] = []
  private indices: number[] = []
  private skin: number[] = []
  private weights: number[] = []
  private joints: Bone[] = []
  private jointIndex = 0

  frame(origin: Point, rotation: Point, work: () => void, scale = 1) {
    const previous = this.space
    const rotationQ = new Quaternion().setFromEuler(new Euler(...rotation))
    const local = new Matrix4().compose(new Vector3(...origin), rotationQ, new Vector3(scale, scale, scale))
    this.space = previous.clone().multiply(local)
    work()
    this.space = previous
  }

  joint(name: string, parent: string | null, origin: Point) {
    const joint = new Bone()
    joint.name = name
    joint.position.set(...origin).applyMatrix4(this.space)
    if (parent) {
      const base = this.joints.find(bone => bone.name === parent)
      if (!base) throw new Error('Missing joint ' + parent)
      joint.position.sub(base.getWorldPosition(new Vector3()))
      base.add(joint)
    }
    this.jointIndex = this.joints.push(joint) - 1
    return this.jointIndex
  }

  jointId(name: string) {
    const idx = this.joints.findIndex(j => j.name === name)
    return idx >= 0 ? idx : this.jointIndex
  }

  private vertex(
    finish: Finish,
    p: Point,
    u = 0.5,
    v = 0.5,
    boneA = this.jointIndex,
    boneB = 0,
    wA = 1,
    wB = 0,
  ) {
    const position = new Vector3(...p).applyMatrix4(this.space)
    const color = baseColor(finish)
    const [mu, mv] = mapUV(finish, u, v)
    this.positions.push(position.x, position.y, position.z)
    this.colours.push(color.r, color.g, color.b)
    this.uv.push(mu, mv)
    this.skin.push(boneA, boneB, 0, 0)
    this.weights.push(wA, wB, 0, 0)
    return this.positions.length / 3 - 1
  }

  quad(
    finish: Finish,
    a: Point, b: Point, c: Point, d: Point,
    ua = 0, va = 0, ub = 1, vb = 1,
    boneA = this.jointIndex, boneB = 0, wA = 1, wB = 0,
  ) {
    const first = this.vertex(finish, a, ua, va, boneA, boneB, wA, wB)
    this.vertex(finish, b, ub, va, boneA, boneB, wA, wB)
    this.vertex(finish, c, ub, vb, boneA, boneB, wA, wB)
    this.vertex(finish, d, ua, vb, boneA, boneB, wA, wB)
    this.indices.push(first, first + 1, first + 2, first + 2, first + 3, first)
  }

  /** Smooth indexed surface in the front-facing local XY plane. */
  patch(finish: Finish, columns: number, rows: number, point: (u: number, v: number) => Point) {
    const base = this.positions.length / 3
    const stride = columns + 1
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const u = column / columns, v = row / rows
        this.vertex(finish, point(u, v), u, v)
        if (row && column) {
          const a = base + (row - 1) * stride + column - 1
          this.indices.push(a, a + 1, a + 1 + stride, a, a + 1 + stride, a + stride)
        }
      }
    }
  }

  /**
   * Smoothly lofted elliptical armor shell with optional vertical Catmull-Rom interpolation
   * and Gothic medial front ridge (`keel`) for breastplates and visored helms.
   */
  shell(finish: Finish, sections: Section[], sides = 16, opts: { subdiv?: number, keel?: number, flute?: number, caps?: boolean } = {}) {
    const { subdiv: subdivisions = sections.length >= 3 ? 2 : 1, keel = 0, flute = 0, caps = true } = opts
    const subdiv = Math.max(1, Math.round(subdivisions * this.detail))
    if (sides > 6) sides = Math.max(6, Math.round(sides * this.detail))
    let rings: Section[] = sections
    if (subdiv > 1 && sections.length >= 3) {
      const curvePts = sections.map(([y, rx, rz, z = 0, x = 0]) => [y, rx, rz, z, x] as const)
      const sampled: Section[] = []
      const count = (sections.length - 1) * subdiv
      const cat = (p0: number, p1: number, p2: number, p3: number, t: number) => {
        const t2 = t * t, t3 = t2 * t
        return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
      }
      for (let step = 0; step <= count; step++) {
        const f = step / subdiv
        const i = Math.min(sections.length - 2, Math.floor(f))
        const t = f - i
        const a = curvePts[Math.max(0, i - 1)]
        const b = curvePts[i]
        const c = curvePts[i + 1]
        const d = curvePts[Math.min(sections.length - 1, i + 2)]
        sampled.push([
          cat(a[0], b[0], c[0], d[0], t),
          Math.max(0.0004, cat(a[1], b[1], c[1], d[1], t)),
          Math.max(0.0004, cat(a[2], b[2], c[2], d[2], t)),
          cat(a[3], b[3], c[3], d[3], t),
          cat(a[4], b[4], c[4], d[4], t),
        ])
      }
      rings = sampled
    }

    const ringPt = (i: number, j: number): [Point, number, number] => {
      const [y, xRadius, zRadius, z = 0, x = 0] = rings[i]
      const frac = j / sides
      const theta = (j + (sides === 4 ? 0.5 : 0)) * Math.PI * 2 / sides
      const sinT = Math.sin(theta)
      const cosT = Math.cos(theta)
      const vFrac = rings.length > 1 ? i / (rings.length - 1) : 0.5
      const ridgeEnv = Math.sin(vFrac * Math.PI)
      const frontPeak = keel && cosT > 0.25 ? keel * ridgeEnv * Math.pow((cosT - 0.25) / 0.75, 2.2) : 0
      const fluting = flute ? Math.sin(theta * 8) * flute * ridgeEnv : 0
      const u = Math.min(1, Math.abs(frac * 2 - 1)) // symmetric mirror avoids UV seam pop
      return [[x + sinT * (xRadius + fluting), y, z + cosT * (zRadius + fluting) + frontPeak], u, vFrac]
    }

    const stride = sides + 1
    const base = this.positions.length / 3
    for (let i = 0; i < rings.length; i++) {
      for (let j = 0; j <= sides; j++) {
        const [pt, u, v] = ringPt(i, j)
        this.vertex(finish, pt, u, v)
        if (i === 0 || j === sides) continue
        const a = base + (i - 1) * stride + j
        const b = a + 1
        this.indices.push(a, b, b + stride, a, b + stride, a + stride)
      }
    }
    if (caps) {
      for (const end of [0, rings.length - 1]) {
        const [y, , , z = 0, x = 0] = rings[end]
        const centerIdx = this.vertex(finish, [x, y, z], 0.5, 0.5)
        const ringStart = this.positions.length / 3
        for (let j = 0; j <= sides; j++) {
          const [pt, u] = ringPt(end, j)
          this.vertex(finish, pt, u, end === 0 ? 0.1 : 0.9)
        }
        for (let j = 0; j < sides; j++) {
          if (end === 0) this.indices.push(centerIdx, ringStart + j + 1, ringStart + j)
          else this.indices.push(centerIdx, ringStart + j, ringStart + j + 1)
        }
      }
    }
  }

  rod(finish: Finish, from: Point, to: Point, radius: number, tip = radius, sides = 12) {
    const start = new Vector3(...from)
    const direction = new Vector3(...to).sub(start)
    const length = direction.length()
    if (length < 1e-5) return
    const tilt = new Quaternion().setFromUnitVectors(up, direction.normalize())
    const previous = this.space
    const local = new Matrix4().makeRotationFromQuaternion(tilt).setPosition(start)
    this.space = previous.clone().multiply(local)
    this.shell(finish, [[0, radius, radius], [length, tip, tip]], sides, { subdiv: 1 })
    this.space = previous
  }

  /** Smooth swept curve tube for crown arches, crossguards, horse reins, trim and handles. */
  tube(finish: Finish, points: Point[], radii: number | number[], tubularSegs = 14, radialSegs = 10) {
    const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)))
    if (this.detail < 1) {
      tubularSegs = Math.min(tubularSegs, Math.max(4, Math.round(tubularSegs * this.detail)))
      radialSegs = Math.min(radialSegs, Math.max(4, Math.round(radialSegs * this.detail)))
    }
    const frames = curve.computeFrenetFrames(tubularSegs, false)
    const getRadius = (t: number) => {
      if (typeof radii === 'number') return radii
      const idx = t * (radii.length - 1)
      const lo = Math.floor(idx)
      const hi = Math.min(radii.length - 1, lo + 1)
      return radii[lo] + (radii[hi] - radii[lo]) * (idx - lo)
    }
    const stride = radialSegs + 1
    const base = this.positions.length / 3
    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs
      const p = curve.getPointAt(t)
      const r = getRadius(t)
      const N = frames.normals[i]
      const B = frames.binormals[i]
      for (let j = 0; j <= radialSegs; j++) {
        const theta = j * Math.PI * 2 / radialSegs
        const c = Math.cos(theta)
        const s = Math.sin(theta)
        const pt: Point = [
          p.x + r * (c * N.x + s * B.x),
          p.y + r * (c * N.y + s * B.y),
          p.z + r * (c * N.z + s * B.z),
        ]
        this.vertex(finish, pt, Math.min(1, Math.abs((j / radialSegs) * 2 - 1)), t)
        if (i > 0 && j < radialSegs) {
          const a = base + (i - 1) * stride + j
          this.indices.push(a, a + 1, a + 1 + stride, a, a + 1 + stride, a + stride)
        }
      }
    }
    for (const end of [0, tubularSegs]) {
      const p = curve.getPointAt(end ? 1 : 0)
      const centerIdx = this.vertex(finish, [p.x, p.y, p.z], 0.5, end ? 1 : 0)
      const ringBase = base + end * stride
      for (let j = 0; j < radialSegs; j++) {
        if (end === 0) this.indices.push(centerIdx, ringBase + j + 1, ringBase + j)
        else this.indices.push(centerIdx, ringBase + j, ringBase + j + 1)
      }
    }
  }

  /** Extruded beveled convex plate in the local XY plane with optional front/back curvature. */
  relief(finish: Finish, points: [number, number][], z: number, depth: number, ridge = 0.002, curveX = 0) {
    const n = points.length
    const cx = points.reduce((s, p) => s + p[0], 0) / n
    const cy = points.reduce((s, p) => s + p[1], 0) / n
    const xs = points.map(p => p[0])
    const ys = points.map(p => p[1])
    const minX = Math.min(...xs), maxX = Math.max(...xs)
    const minY = Math.min(...ys), maxY = Math.max(...ys)
    const spanX = Math.max(1e-4, maxX - minX)
    const spanY = Math.max(1e-4, maxY - minY)
    const area = points.reduce((sum, [x, y], i) => {
      const next = points[(i + 1) % n]
      return sum + x * next[1] - y * next[0]
    }, 0)
    const outline = area > 0 ? points : points.slice().reverse()
    const bend = (x: number) => curveX ? -curveX * (x - cx) * (x - cx) : 0
    for (let i = 0; i < n; i++) {
      const a = outline[i]
      const b = outline[(i + 1) % n]
      const za = z + bend(a[0])
      const zb = z + bend(b[0])
      const ua = (a[0] - minX) / spanX
      const ub = (b[0] - minX) / spanX
      this.quad(finish,
        [a[0], a[1], za - depth], [b[0], b[1], zb - depth],
        [b[0], b[1], zb + depth], [a[0], a[1], za + depth],
        ua, 0.1, ub, 0.9,
      )
      for (const dir of [-1, 1]) {
        const cIdx = this.vertex(finish, [cx, cy, z + dir * (depth + ridge)], 0.5, 0.5)
        const v1 = this.vertex(finish, [a[0], a[1], za + dir * depth], ua, (a[1] - minY) / spanY)
        const v2 = this.vertex(finish, [b[0], b[1], zb + dir * depth], ub, (b[1] - minY) / spanY)
        if (dir > 0) this.indices.push(cIdx, v1, v2)
        else this.indices.push(cIdx, v2, v1)
      }
    }
  }

  /** Double-sided smoothly weighted draped cloth grid between two vertical cape joints. */
  drape(
    outerFinish: Finish,
    innerFinish: Finish,
    trimFinish: Finish,
    cols: number,
    rows: number,
    upperBone: number,
    lowerBone: number,
    sample: (u: number, v: number) => Point,
  ) {
    const stride = cols + 1
    for (const face of [1, -1]) {
      const finish = face === 1 ? outerFinish : innerFinish
      const base = this.positions.length / 3
      for (let r = 0; r <= rows; r++) {
        const v = r / rows
        const lowW = clamp01((v - 0.25) / 0.55)
        const smoothW = lowW * lowW * (3 - 2 * lowW)
        const upW = 1 - smoothW
        for (let c = 0; c <= cols; c++) {
          const u = c / cols
          const [px, py, pz] = sample(u, v)
          const off = face * 0.0028
          const isTrim = (r === rows || c === 0 || c === cols) && face === 1
          this.vertex(isTrim ? trimFinish : finish, [px, py, pz + off], u, v, upperBone, lowerBone, upW, smoothW)
          if (r > 0 && c > 0) {
            const a = base + (r - 1) * stride + c - 1
            const b = a + 1
            const d = a + stride
            const e = d + 1
            if (face === 1) this.indices.push(a, b, e, e, d, a)
            else this.indices.push(a, e, b, e, a, d)
          }
        }
      }
    }
  }

  /** True diamond-section medieval sword blade with central fuller ridge along +Y. */
  blade(finish: Finish, fullerFinish: Finish, startY: number, length: number, baseHalfW: number, tipHalfW: number, thickness: number) {
    const steps = 6
    const ring = (t: number) => {
      const y = startY + t * length
      const taper = t < 0.72 ? 1 - (t / 0.72) * (1 - tipHalfW / baseHalfW) : (tipHalfW / baseHalfW) * (1 - (t - 0.72) / 0.28)
      const w = Math.max(0.0005, baseHalfW * taper)
      const th = Math.max(0.0004, thickness * (1 - 0.55 * t))
      return { y, w, th, t }
    }
    // Four sharp-edged faces for crisp sword specular glints.
    for (let s = 0; s < steps; s++) {
      const r0 = ring(s / steps)
      const r1 = ring((s + 1) / steps)
      const f = (s < 3 && fullerFinish) ? fullerFinish : finish
      const corners = [
        [[-r0.w, r0.y, 0], [0, r0.y, r0.th], [0, r1.y, r1.th], [-r1.w, r1.y, 0]],
        [[0, r0.y, r0.th], [r0.w, r0.y, 0], [r1.w, r1.y, 0], [0, r1.y, r1.th]],
        [[r0.w, r0.y, 0], [0, r0.y, -r0.th], [0, r1.y, -r1.th], [r1.w, r1.y, 0]],
        [[0, r0.y, -r0.th], [-r0.w, r0.y, 0], [-r1.w, r1.y, 0], [0, r1.y, -r1.th]],
      ] as [Point, Point, Point, Point][]
      for (const [a, b, c, d] of corners) {
        this.quad(s < 3 && Math.abs(a[2] + b[2]) > r0.th * 0.6 ? f : finish, a, b, c, d, 0.2, r0.t, 0.8, r1.t)
      }
    }
  }

  finish(name: string, neutral = false) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(neutral ? new Float32Array(this.colours.length).fill(1) : this.colours, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute(this.skin, 4))
    geometry.setAttribute('skinWeight', new Float32BufferAttribute(this.weights, 4))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    const material = new MeshStandardMaterial({ vertexColors: true, metalness: 0.65, roughness: 0.35 })
    const mesh = new SkinnedMesh(geometry, material)
    mesh.name = name
    mesh.add(this.joints[0])
    mesh.bind(new Skeleton(this.joints))
    return mesh
  }
}
