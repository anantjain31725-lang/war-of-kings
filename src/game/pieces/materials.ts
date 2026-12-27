import { CanvasTexture, DataTexture, RepeatWrapping, SRGBColorSpace, MeshStandardMaterial, LinearFilter, LinearMipmapLinearFilter, TextureLoader, type Texture } from 'three'
import type { Color } from 'chess.js'

/**
 * 4x4 PBR atlas layout (16 slots, 256px each -> 1024x1024 total).
 * Coordinates inside each tile are padded to [0.06, 0.94] in Forge so
 * bilinear filtering and mipmaps never bleed across neighbouring finishes.
 */
export const finishes = [
  'plate', 'edge', 'steel', 'mail',
  'gold', 'bronze', 'silk', 'hem',
  'velvet', 'leather', 'recess', 'hair',
  'hide', 'heraldry', 'wood', 'ivory',
] as const
export type Finish = typeof finishes[number]

// [silverHex, crimsonHex, metalness, roughness]
// High-contrast army separation: bright silver steel + cobalt vs blackened gunmetal + vivid crimson.
export const palette: Record<Finish, readonly [string, string, number, number]> = {
  plate:    ['#bcc8d6', '#3d4452', 0.90, 0.27],
  edge:     ['#eaf0f8', '#8c99ad', 0.95, 0.17],
  steel:    ['#8494a8', '#2e3440', 0.86, 0.35],
  mail:     ['#687382', '#2d303a', 0.80, 0.44],
  gold:     ['#e5b659', '#d69742', 0.92, 0.25],
  bronze:   ['#946834', '#865229', 0.82, 0.38],
  silk:     ['#174db3', '#bd162f', 0.04, 0.78],
  hem:      ['#d6b365', '#c78b3e', 0.38, 0.50],
  velvet:   ['#0e275c', '#570a19', 0.02, 0.92],
  leather:  ['#422f25', '#211411', 0.02, 0.70],
  recess:   ['#0c1017', '#08090d', 0.10, 0.78],
  hair:     ['#2d241e', '#110f13', 0.04, 0.84],
  hide:     ['#6e625a', '#463a38', 0.02, 0.78],
  heraldry: ['#f2e8c4', '#ebb050', 0.65, 0.30],
  wood:     ['#5e402a', '#352218', 0.02, 0.76],
  ivory:    ['#e0d9cc', '#c9b79c', 0.06, 0.60],
}

export function tileBounds(finish: Finish): [number, number, number, number] {
  const idx = finishes.indexOf(finish)
  const col = idx & 3
  const row = 3 - (idx >> 2) // canvas Y is inverted relative to WebGL V
  const step = 0.25
  const pad = 0.015
  return [col * step + pad, row * step + pad, step - 2 * pad, step - 2 * pad]
}

// Deterministic pseudo-random noise for repeatable surface textures.
function hash(x: number, y: number, seed: number) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453
  return n - Math.floor(n)
}

function smoothNoise(x: number, y: number, period: number, seed: number) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const x0 = ((xi % period) + period) % period
  const x1 = (x0 + 1) % period
  const y0 = ((yi % period) + period) % period
  const y1 = (y0 + 1) % period
  const a = hash(x0, y0, seed)
  const b = hash(x1, y0, seed)
  const c = hash(x0, y1, seed)
  const d = hash(x1, y1, seed)
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
}

function fbm(u: number, v: number, baseFreq: number, seed: number) {
  return (
    smoothNoise(u * baseFreq, v * baseFreq, baseFreq, seed) * 0.55 +
    smoothNoise(u * baseFreq * 2, v * baseFreq * 2, baseFreq * 2, seed + 13) * 0.28 +
    smoothNoise(u * baseFreq * 4, v * baseFreq * 4, baseFreq * 4, seed + 29) * 0.17
  )
}

function parseHex(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)))

interface Sample {
  height: number
  shade: number
  roughDelta: number
  metalDelta: number
  tint?: [number, number, number]
}

function sampleFinish(finish: Finish, u: number, v: number): Sample {
  switch (finish) {
    case 'plate':
    case 'steel': {
      // Brushed + subtly hammered medieval plate armor with fine micro-scratches.
      const grain = fbm(u, v, 8, 1)
      const hammer = Math.sin(u * Math.PI * 10 + grain * 2) * Math.sin(v * Math.PI * 10 - grain * 2) * 0.12
      const brush = (smoothNoise(u * 6, v * 48, 48, 7) - 0.5) * 0.22
      const scratchA = Math.abs(Math.sin((u * 1.4 + v * 0.8 + grain * 0.18) * Math.PI * 6))
      const scratch = scratchA > 0.992 ? -0.35 : 0
      const wear = (fbm(u, v, 4, 21) - 0.5) * 0.18
      return {
        height: 0.5 + hammer * 0.4 + brush * 0.35 + scratch * 0.4,
        shade: 0.94 + hammer * 0.25 + wear + brush * 0.28 + (scratch < 0 ? 0.18 : 0),
        roughDelta: -wear * 0.25 + (scratch < 0 ? -0.1 : 0.04 * (grain - 0.5)),
        metalDelta: 0,
      }
    }
    case 'edge': {
      // Fine whetstone-honed sword steel with linear directional grain.
      const streak = (smoothNoise(u * 4, v * 64, 64, 3) - 0.5) * 0.18
      const polish = fbm(u, v, 6, 9) * 0.08
      return {
        height: 0.5 + streak * 0.25,
        shade: 0.97 + streak * 0.22 + polish,
        roughDelta: streak * 0.15,
        metalDelta: 0,
      }
    }
    case 'mail': {
      // 4-in-1 interlocking woven chainmail rings!
      const nx = u * 16
      const ny = v * 16
      const row = Math.floor(ny)
      const fx = ((nx + (row & 1 ? 0.5 : 0)) % 1 + 1) % 1 - 0.5
      const fy = ((ny % 1) + 1) % 1 - 0.5
      const r = Math.hypot(fx, fy * 1.12)
      const ring = Math.max(0, 1 - Math.abs(r - 0.36) / 0.14)
      const diag = Math.sin((fx + fy * (row & 1 ? 1 : -1)) * Math.PI * 2) * 0.1
      const h = ring * (0.78 + diag)
      const wear = (fbm(u, v, 6, 41) - 0.5) * 0.15
      return {
        height: h,
        shade: 0.26 + ring * 0.92 + wear,
        roughDelta: (1 - ring) * 0.45 - 0.08 * ring,
        metalDelta: ring > 0.2 ? 0.08 : -0.65,
      }
    }
    case 'gold':
    case 'bronze':
    case 'heraldry': {
      // Burnished hammered gold/bronze with warm antique patina in dimples.
      const dimple = fbm(u, v, 10, 17)
      const filigree = finish === 'gold'
        ? Math.max(0, Math.sin(u * Math.PI * 16) * Math.sin(v * Math.PI * 16)) * 0.25
        : 0
      const brush = (smoothNoise(u * 24, v * 8, 24, 5) - 0.5) * 0.12
      return {
        height: 0.45 + dimple * 0.35 + filigree + brush,
        shade: 0.85 + dimple * 0.24 + filigree * 0.3 + brush,
        roughDelta: (0.5 - dimple) * 0.22 - filigree * 0.1,
        metalDelta: 0,
      }
    }
    case 'silk':
    case 'velvet': {
      // Fine medieval diagonal twill weave + subtle woven damask diamonds.
      const warp = Math.sin(u * Math.PI * 96) * 0.5 + 0.5
      const weft = Math.sin(v * Math.PI * 96) * 0.5 + 0.5
      const twill = ((u * 48 + v * 48) % 1) < 0.5 ? warp : weft
      const fold = fbm(u, v, 5, 31)
      const damask = finish === 'silk'
        ? Math.pow(Math.max(0, Math.sin((u + v) * Math.PI * 8) * Math.sin((u - v) * Math.PI * 8)), 3) * 0.22
        : 0
      return {
        height: 0.35 + twill * 0.3 + fold * 0.15 + damask * 0.4,
        shade: 0.86 + (twill - 0.5) * 0.14 + (fold - 0.5) * 0.22 + damask * 0.45,
        roughDelta: -damask * 0.22 + (fold - 0.5) * 0.08,
        metalDelta: damask * 0.25,
      }
    }
    case 'hem': {
      // Woven gilt border trim with braided geometric diamonds.
      const braid = Math.abs(Math.sin((u * 12 + v * 12) * Math.PI)) * 0.5 +
                    Math.abs(Math.sin((u * 12 - v * 12) * Math.PI)) * 0.5
      const thread = (Math.sin(u * Math.PI * 64) + Math.sin(v * Math.PI * 64)) * 0.08
      return {
        height: 0.3 + braid * 0.55 + thread,
        shade: 0.78 + braid * 0.35 + thread,
        roughDelta: (0.5 - braid) * 0.25,
        metalDelta: (braid - 0.3) * 0.3,
      }
    }
    case 'leather': {
      // Pebbled full-grain saddle leather with worn creases.
      const pebble = fbm(u, v, 24, 53)
      const crease = fbm(u, v, 5, 61)
      return {
        height: pebble * 0.65 + crease * 0.35,
        shade: 0.78 + pebble * 0.28 + (crease - 0.5) * 0.28,
        roughDelta: (0.5 - crease) * 0.22,
        metalDelta: 0,
      }
    }
    case 'hair': {
      // Fine parallel equine mane/tail hair strands.
      const strand = fbm(u * 2, v * 0.4, 24, 73)
      const shine = Math.pow(Math.max(0, Math.sin(v * Math.PI * 2)), 4) * 0.14
      return {
        height: strand,
        shade: 0.76 + strand * 0.42 + shine,
        roughDelta: (0.5 - strand) * 0.2,
        metalDelta: 0,
      }
    }
    case 'hide': {
      // Short velvety horse coat with subtle organic dappling.
      const dapple = fbm(u, v, 6, 83)
      const fur = smoothNoise(u * 40, v * 12, 40, 89)
      return {
        height: 0.4 + fur * 0.35 + dapple * 0.2,
        shade: 0.8 + dapple * 0.28 + (fur - 0.5) * 0.14,
        roughDelta: (0.5 - dapple) * 0.18,
        metalDelta: 0,
      }
    }
    case 'wood': {
      // Ash/oak polearm grain running along V.
      const grain = Math.sin((u * 16 + fbm(u, v, 4, 97) * 3.5) * Math.PI) * 0.5 + 0.5
      const pore = smoothNoise(u * 40, v * 8, 40, 101)
      return {
        height: 0.35 + grain * 0.45 + pore * 0.2,
        shade: 0.78 + grain * 0.28 + (pore - 0.5) * 0.16,
        roughDelta: (0.5 - grain) * 0.16,
        metalDelta: 0,
      }
    }
    case 'ivory': {
      const vein = fbm(u, v, 6, 113)
      return {
        height: 0.5 + vein * 0.12,
        shade: 0.92 + (vein - 0.5) * 0.18,
        roughDelta: (vein - 0.5) * 0.12,
        metalDelta: 0,
      }
    }
    default: {
      // recess: dark visor slit / iron backing.
      const slot = Math.sin(u * Math.PI * 12) * 0.08
      return { height: 0.5 + slot, shade: 0.9 + slot, roughDelta: 0, metalDelta: 0 }
    }
  }
}

export interface ArmyMaps {
  material: MeshStandardMaterial
  textures: Texture[]
}

const cache = new Map<Color, ArmyMaps>()

function cacheMaterial(color: Color, map: Texture, normalMap: Texture, ormMap: Texture) {
  const material = new MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap: ormMap,
    metalnessMap: ormMap,
    metalness: 1,
    roughness: 1,
    envMapIntensity: color === 'w' ? 1.25 : 1.18,
    vertexColors: true,
  })
  material.normalScale.set(0.85, 0.85)
  cache.set(color, { material, textures: [map, normalMap, ormMap] })
  return material
}

let preloadingAtlases: Promise<void> | undefined

export function preloadArmyMaterials() {
  if (typeof document === 'undefined') return Promise.resolve()
  preloadingAtlases ??= (async () => {
    const loader = new TextureLoader()
    // Both armies share the same relief and metal/roughness data.
    const maps = await Promise.allSettled(['w-albedo', 'b-albedo', 'normal', 'orm'].map(
      name => loader.loadAsync(import.meta.env.BASE_URL + 'assets/models/materials/' + name + '.png'),
    ))
    if (maps.some(map => map.status === 'rejected')) {
      // The original procedural material remains available if a host omits an atlas.
      for (const map of maps) if (map.status === 'fulfilled') map.value.dispose()
      return
    }
    const [white, black, normal, orm] = maps.flatMap(map => map.status === 'fulfilled' ? [map.value] : [])
    for (const map of [white, black, normal, orm]) {
      map.wrapS = map.wrapT = RepeatWrapping
      map.anisotropy = 4
    }
    white.colorSpace = black.colorSpace = SRGBColorSpace
    cacheMaterial('w', white, normal, orm)
    cacheMaterial('b', black, normal, orm)
  })()
  return preloadingAtlases
}

function createCanvas(size: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  return canvas
}

/**
 * Generates or retrieves the cached 1024x1024 PBR material set (albedo, OpenGL normal,
 * and roughness/metalness map) for either the Silver Kingdom ('w') or Crimson Dominion ('b').
 */
export function armyMaterial(color: Color): MeshStandardMaterial {
  const existing = cache.get(color)
  if (existing) return existing.material

  if (typeof document === 'undefined') {
    const tex = new DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1)
    tex.needsUpdate = true
    const material = new MeshStandardMaterial({ map: tex, metalness: 0.7, roughness: 0.35, vertexColors: true })
    cache.set(color, { material, textures: [tex] })
    return material
  }

  const size = 1024
  const tile = 256
  const albedoCanvas = createCanvas(size)
  const normalCanvas = createCanvas(size)
  const ormCanvas = createCanvas(size)
  const albedoCtx = albedoCanvas.getContext('2d')!
  const normalCtx = normalCanvas.getContext('2d')!
  const ormCtx = ormCanvas.getContext('2d')!
  const albedoData = albedoCtx.createImageData(size, size)
  const normalData = normalCtx.createImageData(size, size)
  const ormData = ormCtx.createImageData(size, size)

  const heights = new Float32Array(tile * tile)
  const normalStrength: Record<Finish, number> = {
    plate: 1.9, edge: 1.2, steel: 2.1, mail: 4.8,
    gold: 1.7, bronze: 2.2, silk: 1.6, hem: 2.8,
    velvet: 1.3, leather: 3.1, recess: 1.2, hair: 2.3,
    hide: 1.5, heraldry: 2.1, wood: 2.5, ivory: 0.8,
  }

  for (let slot = 0; slot < finishes.length; slot++) {
    const finish = finishes[slot]
    const [silverHex, crimsonHex, baseMetal, baseRough] = palette[finish]
    const [br, bg, bb] = parseHex(color === 'w' ? silverHex : crimsonHex)
    const ox = (slot & 3) * tile
    const oy = (slot >> 2) * tile

    for (let y = 0; y < tile; y++) {
      const v = y / tile
      for (let x = 0; x < tile; x++) {
        const u = x / tile
        const s = sampleFinish(finish, u, v)
        heights[y * tile + x] = s.height
        const idx = ((oy + y) * size + (ox + x)) * 4
        const [tr, tg, tb] = s.tint ?? [br, bg, bb]
        albedoData.data[idx] = clamp255(tr * s.shade)
        albedoData.data[idx + 1] = clamp255(tg * s.shade)
        albedoData.data[idx + 2] = clamp255(tb * s.shade)
        albedoData.data[idx + 3] = 255

        const rough = Math.max(0.08, Math.min(0.98, baseRough + s.roughDelta))
        const metal = Math.max(0, Math.min(1, baseMetal + s.metalDelta))
        ormData.data[idx] = 255
        ormData.data[idx + 1] = clamp255(rough * 255)
        ormData.data[idx + 2] = clamp255(metal * 255)
        ormData.data[idx + 3] = 255
      }
    }

    const strength = normalStrength[finish]
    for (let y = 0; y < tile; y++) {
      const yUp = (y - 1 + tile) % tile
      const yDn = (y + 1) % tile
      for (let x = 0; x < tile; x++) {
        const xLt = (x - 1 + tile) % tile
        const xRt = (x + 1) % tile
        const dx = (heights[y * tile + xRt] - heights[y * tile + xLt]) * strength
        const dy = (heights[yDn * tile + x] - heights[yUp * tile + x]) * strength
        const inv = 1 / Math.hypot(dx, dy, 1)
        const idx = ((oy + y) * size + (ox + x)) * 4
        normalData.data[idx] = clamp255((-dx * inv * 0.5 + 0.5) * 255)
        normalData.data[idx + 1] = clamp255((dy * inv * 0.5 + 0.5) * 255)
        normalData.data[idx + 2] = clamp255((inv * 0.5 + 0.5) * 255)
        normalData.data[idx + 3] = 255
      }
    }
  }

  albedoCtx.putImageData(albedoData, 0, 0)
  normalCtx.putImageData(normalData, 0, 0)
  ormCtx.putImageData(ormData, 0, 0)

  const makeTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new CanvasTexture(canvas)
    tex.wrapS = tex.wrapT = RepeatWrapping
    tex.flipY = true
    tex.minFilter = LinearMipmapLinearFilter
    tex.magFilter = LinearFilter
    tex.anisotropy = 4
    if (isColor) tex.colorSpace = SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }

  const map = makeTex(albedoCanvas, true)
  const normalMap = makeTex(normalCanvas, false)
  const ormMap = makeTex(ormCanvas, false)

  return cacheMaterial(color, map, normalMap, ormMap)
}
