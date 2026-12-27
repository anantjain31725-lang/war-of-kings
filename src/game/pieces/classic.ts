import {
  CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial,
  SphereGeometry, TorusGeometry, Vector2, BoxGeometry, ExtrudeGeometry, Shape,
} from 'three'
import type { Color, PieceSymbol } from 'chess.js'
import type { Action } from './motion'

const materials = new Map<string, MeshStandardMaterial>()

function mat(key: string, params: ConstructorParameters<typeof MeshStandardMaterial>[0]) {
  let m = materials.get(key)
  if (!m) {
    m = new MeshStandardMaterial(params)
    materials.set(key, m)
  }
  return m
}

function stauntonBodyMaterial(color: Color) {
  return color === 'w'
    ? mat('classic-w', { color: '#d4cab6', roughness: 0.32, metalness: 0.06, envMapIntensity: 0.72 })
    : mat('classic-b', { color: '#1b1f27', roughness: 0.30, metalness: 0.25, envMapIntensity: 0.85 })
}

function stauntonTrimMaterial(color: Color) {
  return color === 'w'
    ? mat('classic-trim-w', { color: '#1c53b8', roughness: 0.55, metalness: 0.15 })
    : mat('classic-trim-b', { color: '#c41e35', roughness: 0.55, metalness: 0.15 })
}

function stauntonGoldMaterial() {
  return mat('classic-gold', { color: '#dcb058', roughness: 0.28, metalness: 0.86 })
}

const geoCache = new Map<string, LatheGeometry>()

function lathe(key: string, points: [number, number][]): LatheGeometry {
  let g = geoCache.get(key)
  if (!g) {
    g = new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), 28)
    g.computeVertexNormals()
    geoCache.set(key, g)
  }
  return g
}

function knightHead() {
  const shape = new Shape()
  shape.moveTo(-0.18, 0.24)
  shape.lineTo(-0.14, 0.44)
  shape.quadraticCurveTo(-0.11, 0.66, -0.02, 0.78)
  shape.lineTo(0.06, 0.86) // ear
  shape.lineTo(0.11, 0.76)
  shape.quadraticCurveTo(0.22, 0.72, 0.27, 0.58) // muzzle
  shape.quadraticCurveTo(0.24, 0.51, 0.15, 0.53) // jaw
  shape.quadraticCurveTo(0.09, 0.45, 0.15, 0.24)
  shape.closePath()
  const g = new ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3 })
  g.translate(0, 0, -0.08)
  g.rotateY(-Math.PI / 2) // face forward along +Z
  g.computeVertexNormals()
  return g
}

const profiles: Record<Exclude<PieceSymbol, 'n'>, [number, number][]> = {
  p: [
    [0.0, 0.0], [0.27, 0.0], [0.27, 0.06], [0.23, 0.11], [0.16, 0.18],
    [0.11, 0.34], [0.095, 0.44], [0.16, 0.47], [0.105, 0.5], [0.0, 0.5],
  ],
  r: [
    [0.0, 0.0], [0.31, 0.0], [0.31, 0.07], [0.26, 0.13], [0.2, 0.22],
    [0.17, 0.54], [0.24, 0.62], [0.24, 0.74], [0.18, 0.74], [0.18, 0.68], [0.0, 0.68],
  ],
  b: [
    [0.0, 0.0], [0.29, 0.0], [0.29, 0.065], [0.24, 0.12], [0.16, 0.22],
    [0.105, 0.46], [0.18, 0.5], [0.105, 0.54], [0.155, 0.66], [0.115, 0.78], [0.04, 0.87], [0.0, 0.87],
  ],
  q: [
    [0.0, 0.0], [0.32, 0.0], [0.32, 0.075], [0.26, 0.14], [0.17, 0.25],
    [0.12, 0.56], [0.21, 0.6], [0.13, 0.64], [0.22, 0.82], [0.17, 0.86], [0.08, 0.92], [0.0, 0.92],
  ],
  k: [
    [0.0, 0.0], [0.34, 0.0], [0.34, 0.08], [0.28, 0.15], [0.185, 0.27],
    [0.13, 0.6], [0.225, 0.65], [0.14, 0.7], [0.21, 0.89], [0.17, 0.95], [0.05, 0.98], [0.0, 0.98],
  ],
}

const knightBaseGeo = new LatheGeometry([
  [0, 0], [0.31, 0], [0.31, 0.07], [0.26, 0.13], [0.2, 0.24], [0, 0.24],
].map(([r, y]) => new Vector2(r, y)), 28)
knightBaseGeo.computeVertexNormals()
const knightHeadGeo = knightHead()
const pawnBallGeo = new SphereGeometry(0.115, 22, 18)
const bishopBallGeo = new SphereGeometry(0.046, 16, 12)
const queenBallGeo = new SphereGeometry(0.048, 16, 12)
const crownRingGeo = new TorusGeometry(0.19, 0.024, 10, 24)
const rookBandGeo = new TorusGeometry(0.185, 0.018, 8, 24)
const bishopBandGeo = new TorusGeometry(0.115, 0.016, 8, 24)
const feltRingGeo = new CylinderGeometry(0.32, 0.34, 0.026, 28)
const rookMerlonGeo = new BoxGeometry(0.085, 0.09, 0.065)
const crossVGeo = new BoxGeometry(0.055, 0.17, 0.05)
const crossHGeo = new BoxGeometry(0.13, 0.048, 0.05)
const crownSpikeGeo = new CylinderGeometry(0.008, 0.032, 0.11, 8)

/** Builds a traditional weighted Staunton chess piece for Classic display mode. */
export function createClassicPiece(type: PieceSymbol, color: Color) {
  const root = new Group()
  const model = new Group()
  root.add(model)

  const body = stauntonBodyMaterial(color)
  const trim = stauntonTrimMaterial(color)
  const gold = stauntonGoldMaterial()

  // Felt-rimmed team base ring for crisp board readability
  const baseRadius = type === 'p' ? 0.82 : type === 'k' ? 1.02 : 0.93
  const felt = new Mesh(feltRingGeo, trim)
  felt.position.y = 0.013
  felt.scale.set(baseRadius, 1, baseRadius)
  felt.castShadow = felt.receiveShadow = true
  model.add(felt)

  let primaryMesh: Mesh
  if (type === 'n') {
    primaryMesh = new Mesh(knightBaseGeo, body)
    const head = new Mesh(knightHeadGeo, body)
    head.castShadow = head.receiveShadow = true
    model.add(head)
  } else {
    primaryMesh = new Mesh(lathe(type, profiles[type]), body)
  }
  primaryMesh.castShadow = primaryMesh.receiveShadow = true
  model.add(primaryMesh)

  if (type === 'p') {
    const ball = new Mesh(pawnBallGeo, body)
    ball.position.y = 0.59
    ball.castShadow = ball.receiveShadow = true
    model.add(ball)
  } else if (type === 'r') {
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3
      const merlon = new Mesh(rookMerlonGeo, body)
      merlon.position.set(Math.sin(a) * 0.195, 0.785, Math.cos(a) * 0.195)
      merlon.rotation.y = a
      merlon.castShadow = merlon.receiveShadow = true
      model.add(merlon)
    }
    const band = new Mesh(rookBandGeo, gold)
    band.rotation.x = Math.PI / 2
    band.position.y = 0.62
    model.add(band)
  } else if (type === 'b') {
    const orb = new Mesh(bishopBallGeo, gold)
    orb.position.y = 0.91
    orb.castShadow = true
    model.add(orb)
    const band = new Mesh(bishopBandGeo, gold)
    band.rotation.x = Math.PI / 2
    band.position.y = 0.5
    model.add(band)
  } else if (type === 'q') {
    const ring = new Mesh(crownRingGeo, gold)
    ring.rotation.x = Math.PI / 2
    ring.position.y = 0.84
    model.add(ring)
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      const spike = new Mesh(crownSpikeGeo, gold)
      spike.position.set(Math.sin(a) * 0.19, 0.9, Math.cos(a) * 0.19)
      spike.rotation.z = -Math.sin(a) * 0.25
      spike.rotation.x = Math.cos(a) * 0.25
      model.add(spike)
    }
    const orb = new Mesh(queenBallGeo, gold)
    orb.position.y = 0.97
    model.add(orb)
  } else if (type === 'k') {
    const ring = new Mesh(crownRingGeo, gold)
    ring.rotation.x = Math.PI / 2
    ring.scale.setScalar(1.06)
    ring.position.y = 0.91
    model.add(ring)
    const cv = new Mesh(crossVGeo, gold)
    cv.position.y = 1.065
    cv.castShadow = true
    model.add(cv)
    const ch = new Mesh(crossHGeo, gold)
    ch.position.y = 1.09
    ch.castShadow = true
    model.add(ch)
  }

  function pose(action: Action, progress: number, elapsedSeconds: number) {
    model.position.set(0, 0, 0)
    model.rotation.set(0, 0, 0)
    const p = Math.min(1, Math.max(0, progress))
    switch (action) {
      case 'idle':
        model.position.y = 0
        break
      case 'walk':
      case 'run':
        model.position.y = Math.sin(p * Math.PI * (action === 'run' ? 2 : 1)) * 0.14
        model.rotation.x = Math.sin(p * Math.PI * 2) * 0.08
        break
      case 'bind':
        model.rotation.x = Math.sin(p * Math.PI) * 0.26
        model.position.z = Math.sin(p * Math.PI) * 0.16
        break
      case 'attack':
        model.rotation.x = p < 0.36 ? -0.32 * (p / 0.36) : Math.sin(((p - 0.36) / 0.64) * Math.PI) * 0.42
        model.position.z = p > 0.36 ? Math.sin(((p - 0.36) / 0.64) * Math.PI) * 0.24 : -0.1 * (p / 0.36)
        break
      case 'defend':
        model.position.y = 0.03 + Math.sin(elapsedSeconds * 3.5) * 0.015
        break
      case 'hit':
        model.rotation.x = -0.35 * Math.sin(p * Math.PI)
        break
      case 'stagger':
        model.rotation.z = Math.sin(p * Math.PI * 2) * 0.18
        break
      case 'defeat':
        model.rotation.x = -1.48 * p
        model.position.y = 0.14 * p
        break
      case 'surrender':
        model.rotation.z = 1.42 * p
        model.position.y = 0.16 * p
        break
      case 'victory':
        model.position.y = Math.sin(p * Math.PI) * 0.2
        break
    }
  }

  return {
    root,
    mesh: null,
    pose,
    dispose: () => {},
  }
}
