import { readFileSync } from 'node:fs'
import { AnimationMixer, Box3, Mesh, SkinnedMesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, test } from 'vitest'
import { motion } from '../src/game/pieces/motion'

async function loadPawn(path: string) {
  const asset = new URL('../public/assets/models/' + path, import.meta.url)
  const bytes = Uint8Array.from(readFileSync(asset))
  return new GLTFLoader().parseAsync(bytes.buffer, '')
}

test('tactical pawn is a grounded single-draw mesh within the Phase 1.1 geometry budget', async () => {
  const { scene } = await loadPawn('board/p.glb')
  const meshes: Mesh[] = []
  scene.traverse(object => { if (object instanceof Mesh) meshes.push(object) })
  expect(meshes).toHaveLength(1)
  const [mesh] = meshes
  expect(mesh).not.toBeInstanceOf(SkinnedMesh)
  expect(mesh.geometry.getAttribute('skinIndex')).toBeUndefined()
  expect(mesh.geometry.index!.count / 3).toBeLessThanOrEqual(4434)
  expect(new Box3().setFromObject(scene).min.y).toBeCloseTo(0, 4)
})

test('combat pawn retains the Phase 1.1 skeleton, grounding and a working attack clip', async () => {
  const { scene } = await loadPawn('p.glb')
  const meshes: SkinnedMesh[] = []
  scene.traverse(object => { if (object instanceof SkinnedMesh) meshes.push(object) })
  expect(meshes).toHaveLength(1)
  const [mesh] = meshes
  expect(mesh.geometry.index!.count / 3).toBeLessThanOrEqual(7960)
  expect(new Box3().setFromObject(scene).min.y).toBeCloseTo(0, 4)
  expect(mesh.skeleton.bones.map(bone => bone.name).sort()).toEqual([
    'Hip', 'Chest', 'Helm', 'Cape', 'CapeLow', 'UpperR', 'ElbowR', 'HandR', 'ThighR', 'ShinR',
    'UpperL', 'ElbowL', 'HandL', 'ThighL', 'ShinL',
  ].sort())
  const hand = mesh.skeleton.getBoneByName('HandR')!
  const before = hand.getWorldPosition(new Vector3())
  const mixer = new AnimationMixer(mesh)
  mixer.clipAction(motion('p', 'attack', mesh.skeleton)).play()
  mixer.update(.43)
  const after = hand.getWorldPosition(new Vector3())
  expect(after.distanceTo(before)).toBeGreaterThan(.05)
})
