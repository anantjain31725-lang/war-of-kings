// Rebuild with node --import tsx src/game/pieces/generate.mjs from the project root.
import { mkdir, writeFile } from 'node:fs/promises'
import { Mesh } from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { bakeOcclusion } from './occlusion.mjs'
import { buildModel } from './models.ts'
import { tintPawnColors } from './pawn.ts'

// GLTFExporter reads its binary blobs with the browser's FileReader API.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}

const boardOnly = process.argv.includes('--board')
const classes = ['p', 'n', 'b', 'r', 'q', 'k']
const requested = process.argv.slice(2).filter(argument => argument !== '--board')
if (requested.some(type => !classes.includes(type))) throw new Error('Pass chess piece codes (p n b r q k) and optional --board.')
const target = new URL(boardOnly ? '../../../public/assets/models/board/' : '../../../public/assets/models/', import.meta.url)
await mkdir(target, { recursive: true })
for (const type of requested.length ? new Set(requested) : classes) {
  const figure = buildModel(type, boardOnly ? .58 : 1)
  const geometry = figure.geometry
  bakeOcclusion(geometry)
  if (type === 'p') tintPawnColors(geometry)
  const mesh = boardOnly ? new Mesh(geometry, figure.material) : figure
  if (boardOnly) {
    mesh.name = type
    geometry.deleteAttribute('skinIndex')
    geometry.deleteAttribute('skinWeight')
  }
  const exporter = new GLTFExporter()
  const output = await exporter.parseAsync(mesh, { binary: true })
  await writeFile(new URL(type + '.glb', target), new Uint8Array(output))
  console.log(type, mesh.geometry.index.count / 3, 'triangles,', output.byteLength, 'bytes')
}
