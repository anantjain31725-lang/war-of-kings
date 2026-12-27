import {
  AnimationMixer, Group, LoopOnce, SkinnedMesh,
  Sphere, Vector3, type AnimationAction,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { Color, PieceSymbol } from 'chess.js'
import { armyMaterial, preloadArmyMaterials } from './materials.ts'
import { buildModel } from './models.ts'
import { motion, type Action } from './motion.ts'

export type { Action }

const models = new Map<PieceSymbol, SkinnedMesh>()
let loading: Promise<{ fallbacks: PieceSymbol[] }> | undefined
const fallbacks: PieceSymbol[] = []
const classes: PieceSymbol[] = ['p', 'n', 'r', 'b', 'k', 'q']

function register(type: PieceSymbol, mesh: SkinnedMesh) {
  // Baked vertex occlusion is stored directly in grayscale vertex colors
  // so UV coordinates stay clean for the 1024x1024 PBR atlas.
  models.set(type, mesh)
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
    register(type, buildModel(type))
  }
}

export function preloadWarriors() {
  if (!loading) {
    const loader = new GLTFLoader()
    loading = Promise.all([...classes.map(type => loadModel(type, loader)), preloadArmyMaterials()]).then(() => ({ fallbacks: [...fallbacks] }))
  }
  return loading
}

export function createWarrior(type: PieceSymbol, color: Color) {
  if (!models.has(type)) register(type, buildModel(type))
  const model = clone(models.get(type)!) as SkinnedMesh
  model.material = armyMaterial(color)
  model.castShadow = model.receiveShadow = true
  // The board uses a low-poly hit area instead of skinning triangles for every pointer event.
  model.raycast = () => {}
  // Conservative per-instance bounds also enclose the outstretched sword, lance and the fall.
  model.boundingSphere = new Sphere(new Vector3(0, 0.72, 0), 1.55)
  const root = new Group()
  root.add(model)
  const mixer = new AnimationMixer(model)
  let active: AnimationAction | undefined
  let previous: AnimationAction | undefined
  let current: Action | undefined
  let started = 0
  let lastTime = -Infinity
  const offset = Math.random()

  function pose(action: Action, progress: number, elapsedSeconds: number) {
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
    mixer.stopAllAction()
    mixer.uncacheRoot(model)
    active = previous = undefined
    model.skeleton.dispose()
  }
  return { root, mesh: model, pose, dispose }
}
