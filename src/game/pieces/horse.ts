import { sides, star } from './armory.ts'
import type { Forge, Point } from './forge.ts'

/**
 * Anatomically proportioned medieval barded destrier warhorse.
 * High-tessellation smooth lofts for barrel chest, croup, arched neck,
 * sculpted skull/muzzle/ears, jointed legs with hooves, steel chamfron/crinet/peytral,
 * flowing draped caparison, war saddle, stirrups and curved reins.
 */
export function horse(f: Forge) {
  f.joint('Mount', null, [0, 0.45, 0])

  // Muscular barrel torso: deep chest, narrow flank, rounded croup
  f.shell('hide', [
    [0.31, 0.055, 0.14, -0.01],
    [0.35, 0.118, 0.255, -0.01],
    [0.44, 0.145, 0.335, 0.005],
    [0.545, 0.132, 0.325, -0.005],
    [0.605, 0.072, 0.23, -0.035],
  ], 20, { subdiv: 2 })

  // Draped heraldic caparison (barding skirt) — clears upper legs cleanly with zero clipping
  f.shell('silk', [
    [0.37, 0.168, 0.362, -0.005],
    [0.44, 0.172, 0.366, -0.002],
    [0.525, 0.158, 0.348, 0.004],
    [0.585, 0.128, 0.295, -0.012],
    [0.612, 0.088, 0.215, -0.03],
  ], 20, { subdiv: 2 })
  f.shell('gold', [
    [0.365, 0.171, 0.365, -0.005],
    [0.386, 0.172, 0.366, -0.004],
  ], 20, { subdiv: 1 })
  // Steel peytral (chest armor plate) hugging the muscular chest smoothly
  f.shell('plate', [
    [0.385, 0.15, 0.12, 0.258],
    [0.47, 0.158, 0.125, 0.254],
    [0.535, 0.132, 0.1, 0.232],
  ], 18, { subdiv: 2, keel: 0.022 })
  f.shell('gold', [
    [0.382, 0.152, 0.122, 0.26],
    [0.398, 0.154, 0.123, 0.258],
  ], 18, { subdiv: 1 })
  // Front boss on peytral
  f.frame([0, 0.46, 0.388], [0, 0, 0], () => star(f, 'gold'), 0.056)

  // High-cantle medieval war saddle
  f.shell('leather', [
    [0.535, 0.142, 0.155, -0.035],
    [0.59, 0.118, 0.148, -0.035],
    [0.625, 0.098, 0.132, -0.035],
  ], 16, { subdiv: 2 })
  // Pommel (front arch) & cantle (rear backrest)
  f.shell('gold', [
    [0.59, 0.095, 0.022, 0.085],
    [0.665, 0.082, 0.018, 0.075],
    [0.695, 0.042, 0.014, 0.07],
  ], 12, { subdiv: 2 })
  f.shell('gold', [
    [0.59, 0.105, 0.025, -0.145],
    [0.68, 0.095, 0.022, -0.16],
    [0.71, 0.055, 0.016, -0.165],
  ], 12, { subdiv: 2 })

  // Side caparison heraldic star emblem
  for (const side of sides) {
    f.frame([side * 0.172, 0.455, -0.145], [0, side * Math.PI * 0.52, 0], () => star(f, 'heraldry'), 0.068)
    // Saddle strap & bronze stirrup
    f.rod('leather', [side * 0.142, 0.565, 0.03], [side * 0.155, 0.32, 0.038], 0.013, 0.013, 8)
    f.tube('gold', [
      [side * 0.145, 0.32, 0.015],
      [side * 0.17, 0.29, 0.038],
      [side * 0.145, 0.32, 0.062],
    ], 0.0085, 8, 8)
  }

  // Flowing sculpted horse tail
  f.joint('Tail', 'Mount', [0, 0.525, -0.295])
  f.shell('hair', [
    [0.545, 0.032, 0.036, -0.305],
    [0.46, 0.048, 0.056, -0.365],
    [0.31, 0.058, 0.062, -0.405],
    [0.145, 0.038, 0.042, -0.43],
    [0.07, 0.012, 0.016, -0.45],
  ], 14, { subdiv: 2 })

  // Four jointed equine legs with thigh/shoulder muscle, knee/hock, fetlock & hooves
  for (const front of sides) {
    for (const side of sides) {
      const x = side * 0.088
      const z = 0.228 * front - side * 0.012
      const midZ = front === 1 ? z - 0.012 : z - 0.058
      const hoofZ = front === 1 ? z + 0.012 : z - 0.015
      const name = (front === 1 ? 'Fore' : 'Hind') + (side === 1 ? 'L' : 'R')
      f.joint(name, 'Mount', [x, 0.445, z])
      f.shell('hide', [
        [0.24, 0.034, 0.038, midZ, x],
        [0.35, 0.056, 0.068, (z + midZ) * 0.5, x],
        [0.44, 0.072, 0.082, z, x],
      ], 14, { subdiv: 2 })
      f.joint(name + 'Knee', name, [x, 0.24, midZ])
      // Joint knob & lower cannon bone
      f.shell('plate', [
        [0.155, 0.033, 0.038, (midZ + hoofZ) * 0.5, x],
        [0.24, 0.039, 0.045, midZ, x],
      ], 14, { subdiv: 1 })
      f.rod('hide', [x, 0.24, midZ], [x, 0.068, hoofZ], 0.03, 0.024, 12)
      // Fetlock hair tuft & dark sculpted hoof
      f.rod('hair', [x, 0.115, hoofZ - 0.014], [x, 0.052, hoofZ - 0.022], 0.028, 0.02, 10)
      f.shell('recess', [
        [0.0, 0.038, 0.049, hoofZ + 0.018, x],
        [0.032, 0.036, 0.044, hoofZ + 0.012, x],
        [0.068, 0.026, 0.031, hoofZ, x],
      ], 14, { subdiv: 1 })
    }
  }

  // Arched muscular warhorse neck with articulated steel crinet plates
  f.joint('Neck', 'Mount', [0, 0.48, 0.215])
  f.shell('hide', [
    [0.42, 0.105, 0.125, 0.225],
    [0.57, 0.098, 0.128, 0.215],
    [0.73, 0.068, 0.094, 0.265],
    [0.855, 0.052, 0.072, 0.312],
  ], 18, { subdiv: 2 })
  // Articulated crinet plates smoothly hugging the upper crest of the arched neck
  for (let i = 0; i < 5; i++) {
    const y = 0.52 + i * 0.064
    const z = 0.215 + 0.02 * i
    const rx = 0.106 - i * 0.011
    const rz = 0.124 - i * 0.012
    f.shell(i % 2 ? 'plate' : 'steel', [
      [y, rx, rz, z],
      [y + 0.058, rx - 0.011, rz - 0.012, z + 0.015],
    ], 18, { subdiv: 1 })
  }
  // Flowing crest mane along back of neck
  f.tube('hair', [
    [0, 0.56, 0.1],
    [0, 0.69, 0.125],
    [0, 0.81, 0.195],
    [0, 0.875, 0.285],
  ], [0.03, 0.036, 0.032, 0.022], 12, 8)

  // Sculpted equine head & nose bridge
  f.shell('hide', [
    [0.60, 0.044, 0.042, 0.455],
    [0.648, 0.053, 0.058, 0.44],
    [0.755, 0.068, 0.096, 0.36],
    [0.848, 0.068, 0.095, 0.326],
    [0.885, 0.034, 0.06, 0.32],
  ], 18, { subdiv: 2 })
  // Muzzle & brass bit band
  f.shell('hair', [
    [0.585, 0.04, 0.038, 0.464],
    [0.618, 0.048, 0.046, 0.45],
  ], 12, { subdiv: 1 })
  f.rod('gold', [0, 0.655, 0.442], [0, 0.64, 0.45], 0.056, 0.056, 12)
  // Steel chamfron (armored horse face plate with brow spike)
  f.shell('plate', [
    [0.64, 0.032, 0.022, 0.478],
    [0.74, 0.064, 0.038, 0.43],
    [0.845, 0.072, 0.042, 0.39],
    [0.88, 0.046, 0.034, 0.362],
  ], 16, { subdiv: 2, keel: 0.016 })
  f.rod('gold', [0, 0.805, 0.422], [0, 0.845, 0.472], 0.012, 0.002, 8)
  f.frame([0, 0.785, 0.442], [-0.35, 0, 0], () => star(f, 'gold'), 0.036)

  for (const side of sides) {
    const s = side * 0.062
    const cheek: Point = [s, 0.655, 0.432]
    // Pointed alert horse ears
    f.rod('hide', [s * 0.65, 0.848, 0.312], [s * 0.92, 0.955, 0.335], 0.022, 0.003, 10)
    // Dark expressive eye recessed under chamfron
    f.shell('recess', [
      [0.76, 0.012, 0.014, 0.415, s * 1.02],
      [0.78, 0.013, 0.015, 0.412, s * 1.02],
    ], 10, { subdiv: 1 })
    // Bridle cheek strap, curved leather reins & brass bit boss
    f.rod('leather', [s * 0.95, 0.815, 0.31], cheek, 0.009, 0.009, 8)
    f.tube('leather', [
      cheek,
      [side * 0.135, 0.635, 0.255],
      [side * 0.125, 0.74, 0.115],
    ], 0.0065, 10, 8)
    f.rod('gold', cheek, [s * 1.18, 0.655, 0.432], 0.016, 0.016, 10)
  }
}
