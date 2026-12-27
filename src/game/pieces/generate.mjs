// Rebuild with node --import tsx src/game/pieces/generate.mjs from the project root.
import { mkdir, writeFile } from 'node:fs/promises'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { bakeOcclusion } from './occlusion.mjs'
import { buildModel } from './models.ts'

// GLTFExporter reads its binary blobs with the browser's FileReader API.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}

const target = new URL('../../../public/assets/models/', import.meta.url)
await mkdir(target, { recursive: true })
for (const type of ['p', 'n', 'b', 'r', 'q', 'k']) {
  const mesh = buildModel(type)
  bakeOcclusion(mesh.geometry)
  const exporter = new GLTFExporter()
  const output = await exporter.parseAsync(mesh, { binary: true })
  await writeFile(new URL(type + '.glb', target), new Uint8Array(output))
  console.log(type, mesh.skeleton.bones.length, 'bones,', mesh.geometry.index.count / 3, 'triangles,', output.byteLength, 'bytes')
}
