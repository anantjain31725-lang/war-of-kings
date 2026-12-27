import {
  AnimationMixer, Group, LoopOnce, Mesh, SkinnedMesh,
  Sphere, Vector3, type AnimationAction, type BufferGeometry,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { Color, PieceSymbol } from 'chess.js'
import { armyMaterial, preloadArmyMaterials } from './materials.ts'
import { buildModel } from './models.ts'
import { tintPawnColors } from './pawn.ts'
import { motion, type Action } from './motion.ts'

export type { Action }

const models = new Map<PieceSymbol, SkinnedMesh>()
const boardModels = new Map<PieceSymbol, BufferGeometry>()
let loading: Promise<{ fallbacks: PieceSymbol[] }> | undefined
const fallbacks: PieceSymbol[] = []
const classes: PieceSymbol[] = ['p', 'n', 'r', 'b', 'k', 'q']

function register(type: PieceSymbol, mesh: SkinnedMesh) {
  // Baked vertex occlusion is stored directly in grayscale vertex colors
  // so UV coordinates stay clean for the 1024x1024 PBR atlas.
  models.set(type, mesh)
}

function builtInModel(type: PieceSymbol) {
  const mesh = buildModel(type)
  if (type === 'p') tintPawnColors(mesh.geometry)
  return mesh
}

async function loadModel(type: PieceSymbol, loader: GLTFLoader) {
  if (models.has(type)) return
  try {
    const gltf = await loader.loadAsync(import.meta.env.BASE_URL + 'assets/models/' + type + '.glb')
    const mesh = gltf.scene.getObjectByName(type)
    if (!(mesh instanceof SkinnedMesh)) throw new Error('Missing skinned mesh')
    register(type, mesh)
  } catch {
    // Preserve play when a host strips binary assets or an interrupted request fails.
    fallbacks.push(type)
    register(type, builtInModel(type))
  }
}

async function loadBoardModel(type: PieceSymbol, loader: GLTFLoader) {
  try {
    const gltf = await loader.loadAsync(import.meta.env.BASE_URL + 'assets/models/board/' + type + '.glb')
    const mesh = gltf.scene.getObjectByName(type)
    if (mesh instanceof Mesh) boardModels.set(type, mesh.geometry)
  } catch {
    // A deployment missing an optional LOD can still draw the full-resolution sculpture.
  }
}

export function preloadWarriors() {
  if (!loading) {
    const loader = new GLTFLoader()
    loading = Promise.all([
      ...classes.map(type => loadModel(type, loader)),
      ...classes.map(type => loadBoardModel(type, loader)),
      preloadArmyMaterials(),
    ]).then(() => ({ fallbacks: [...fallbacks] }))
  }
  return loading
}

export function boardGeometry(type: PieceSymbol) {
  if (!models.has(type)) register(type, builtInModel(type))
  return boardModels.get(type) ?? models.get(type)!.geometry
}

export function createWarrior(type: PieceSymbol, color: Color) {
  const tacticalGeometry = boardGeometry(type)
  const template = models.get(type)!
  const material = armyMaterial(color)
  const rest = new Mesh(tacticalGeometry, material)
  rest.castShadow = rest.receiveShadow = true
  rest.raycast = () => {}
  const root = new Group()
  root.add(rest)
  let animated: { mesh: SkinnedMesh, mixer: AnimationMixer } | undefined

  function getAnimated() {
    if (!animated) {
      const mesh = clone(template) as SkinnedMesh
      mesh.material = material
      mesh.castShadow = mesh.receiveShadow = true
      mesh.raycast = () => {}
      mesh.boundingSphere = new Sphere(new Vector3(0, .72, 0), 1.55)
      animated = { mesh, mixer: new AnimationMixer(mesh) }
    }
    return animated
  }

  let active: AnimationAction | undefined
  let previous: AnimationAction | undefined
  let current: Action | undefined
  let started = 0
  let lastTime = -Infinity
  const offset = Math.random()

  function pose(action: Action, progress: number, elapsedSeconds: number, still?: 'board' | 'detail') {
    if (still && action === 'idle') {
      if (animated?.mesh.parent === root) root.remove(animated.mesh)
      if (rest.parent !== root) root.add(rest)
      const geometry = still === 'board' ? tacticalGeometry : template.geometry
      if (rest.geometry !== geometry) rest.geometry = geometry
      return
    }
    const { mesh: model, mixer } = getAnimated()
    if (model.parent !== root) {
      root.remove(rest)
      root.add(model)
    }
    const fraction = Math.min(1, Math.max(0, progress))
    if (action !== current || !active) {
      previous?.stop()
      previous = active
      started = elapsedSeconds
      current = action
      active = mixer.clipAction(motion(type, action, model.skeleton))
      active.reset().setLoop(LoopOnce, 1).play()
      active.paused = true
    }
    if (action === 'idle') {
      const phase = elapsedSeconds / 3.7 + offset
      active.time = phase - Math.floor(phase)
    } else if (action === 'walk' || action === 'run') {
      active.time = (fraction * (action === 'run' ? 3 : 2)) % 1
    } else active.time = fraction
    if (previous) {
      // Time-based blending during play, with a progress floor for fast-forward.
      const floor = action === 'idle' || action === 'defend' ? 0 : fraction * 3
      const fade = elapsedSeconds <= lastTime ? 1 : Math.min(1, Math.max((elapsedSeconds - started) / 0.09, floor))
      previous.setEffectiveWeight(1 - fade)
      active.setEffectiveWeight(fade)
      if (fade >= 1) {
        previous.stop()
        previous = undefined
      }
    } else active.setEffectiveWeight(1)
    mixer.update(0)
    lastTime = elapsedSeconds
  }

  function dispose() {
    if (animated) {
      animated.mixer.stopAllAction()
      animated.mixer.uncacheRoot(animated.mesh)
      animated.mesh.skeleton.dispose()
    }
    active = previous = undefined
  }
  return { root, sculpture: rest, get mesh() { return getAnimated().mesh }, pose, dispose }
}
