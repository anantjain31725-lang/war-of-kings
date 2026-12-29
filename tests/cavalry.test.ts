import { readFileSync } from 'node:fs'
import { AnimationMixer, Box3, Euler, Mesh, SkinnedMesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, test } from 'vitest'
import { grip } from '../src/game/pieces/armory'
import { height } from '../src/game/pieces/models'
import { motion } from '../src/game/pieces/motion'

async function loadKnight(path: string) {
  const asset = new URL('../public/assets/models/' + path, import.meta.url)
  const bytes = Uint8Array.from(readFileSync(asset))
  return new GLTFLoader().parseAsync(bytes.buffer, '')
}

test('the tactical knight is an indexed unskinned mesh resting on the board', async () => {
  const { scene } = await loadKnight('board/n.glb')
  const meshes: Mesh[] = []
  scene.traverse(object => { if (object instanceof Mesh) meshes.push(object) })
  expect(meshes).toHaveLength(1)
  const [mesh] = meshes
  expect(mesh).not.toBeInstanceOf(SkinnedMesh)
  expect(mesh.geometry.index!.count / 3).toBeLessThanOrEqual(7436)
  expect(new Box3().setFromObject(scene).min.y).toBeCloseTo(0, 5)
})

test('the knight lowers the lance to defender height while keeping the hind leg planted', async () => {
  const { scene } = await loadKnight('n.glb')
  const meshes: SkinnedMesh[] = []
  scene.traverse(object => { if (object instanceof SkinnedMesh) meshes.push(object) })
  expect(meshes).toHaveLength(1)
  const [mesh] = meshes
  expect(mesh.geometry.index!.count / 3).toBeLessThanOrEqual(14496)
  expect(mesh.skeleton.bones).toHaveLength(26)

  const hand = mesh.skeleton.getBoneByName('HandR')!
  const hindKnee = mesh.skeleton.getBoneByName('HindRKnee')!
  const mixer = new AnimationMixer(mesh)
  mixer.clipAction(motion('n', 'attack', mesh.skeleton)).play()
  const kneeHeight = hindKnee.getWorldPosition(new Vector3()).y
  mixer.setTime(.55)
  scene.updateMatrixWorld(true)
  const tip = hand.localToWorld(new Vector3(0, 1.05, 0)
    .applyEuler(new Euler(...grip.n)).multiplyScalar(height.n))
  expect(Math.abs(tip.x)).toBeLessThan(.15)
  expect(tip.y).toBeGreaterThan(.6)
  expect(tip.y).toBeLessThan(.85)
  expect(tip.z).toBeGreaterThan(1.2)
  expect(hindKnee.getWorldPosition(new Vector3()).y).toBeCloseTo(kneeHeight, 4)
})
