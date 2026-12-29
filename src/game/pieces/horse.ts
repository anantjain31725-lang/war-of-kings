import { sides } from './armory.ts'
import type { Forge, Point } from './forge.ts'

/**
 * Anatomically proportioned medieval barded destrier warhorse.
 * High-tessellation smooth lofts for barrel chest, croup, arched neck,
 * sculpted skull/muzzle/ears, jointed legs with hooves, steel chamfron/crinet/peytral,
 * flowing draped caparison, war saddle, stirrups and curved reins.
 */
export function horse(f: Forge, close: boolean) {
  f.joint('Mount', null, [0, 0.45, 0])

  // Muscular barrel torso: deep chest, narrow flank, rounded croup
  f.shell('hide', [
    [0.31, 0.055, 0.14, -0.01],
    [0.35, 0.118, 0.255, -0.01],
    [0.44, 0.145, 0.335, 0.005],
    [0.545, 0.132, 0.325, -0.005],
    [0.605, 0.072, 0.23, -0.035],
  ], 20, { subdiv: 2 })

  // Split saddle cloth follows the ribs and leaves the horse's legs visible.
  for (const side of sides) {
    f.patch('silk', close ? 14 : 9, 5, (raw, v) => {
      const u = side === 1 ? raw : 1 - raw
      const z = -.239 + .415 * u
      const taper = Math.sin(Math.PI * u)
      const y = .558 - v * (.086 + .091 * taper)
      const width = .129 + (.032 * v + .008 * Math.sin(u * 21) * v) * taper
      return [side * width, y, z]
    })
  }

  // A curved breastplate leaves the shoulder articulation and throat exposed.
  f.shell('plate', [
    [.393, .127, .091, .256], [.438, .151, .117, .248],
    [.498, .151, .111, .242], [.536, .129, .09, .237],
  ], 16, { keel: .022 })
  if (close) {
    for (const side of sides) {
      f.rod('bronze', [side * .071, .488, .339], [side * .071, .488, .346], .008, .007, 6)
    }
  }

  // High-cantle medieval war saddle
  f.shell('leather', [
    [0.535, 0.142, 0.155, -0.035],
    [0.59, 0.118, 0.148, -0.035],
    [0.625, 0.098, 0.132, -0.035],
  ], 16, { subdiv: 2 })
  // Pommel (front arch) & cantle (rear backrest)
  f.shell('steel', [
    [0.59, 0.095, 0.022, 0.085],
    [0.665, 0.082, 0.018, 0.075],
    [0.695, 0.042, 0.014, 0.07],
  ], 12, { subdiv: 2 })
  f.shell('steel', [
    [0.59, 0.105, 0.025, -0.145],
    [0.68, 0.095, 0.022, -0.16],
    [0.71, 0.055, 0.016, -0.165],
  ], 12, { subdiv: 2 })

  // Stirrup leathers and plain iron treads.
  for (const side of sides) {
    // Saddle strap & bronze stirrup
    f.rod('leather', [side * 0.142, 0.565, 0.03], [side * 0.155, 0.32, 0.038], 0.013, 0.013, 8)
    f.tube('steel', [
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
      // Tapered cannon, fetlock and hoof preserve the original gait pivots.
      f.shell('hide', [
        [.070, .022, .028, hoofZ, x], [.111, .026, .028, hoofZ - .007, x],
        [.175, .024, .028, (midZ + hoofZ) * .5, x], [.24, .035, .039, midZ, x],
      ], 12, { subdiv: 1 })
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
  for (let i = 0; i < 4; i++) {
    const y = 0.52 + i * 0.077
    const z = 0.215 + 0.025 * i
    const rx = 0.106 - i * 0.013
    const rz = 0.124 - i * 0.014
    f.shell(i % 2 ? 'plate' : 'steel', [
      [y, rx, rz, z],
      [y + 0.078, rx - 0.011, rz - 0.012, z + 0.019],
    ], 13, { subdiv: 1, caps: false })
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
  // Plain steel chamfron with a central ridge and a clear eye line.
  f.shell('plate', [
    [0.64, 0.032, 0.022, 0.478],
    [0.74, 0.064, 0.038, 0.43],
    [0.845, 0.072, 0.042, 0.39],
    [0.88, 0.046, 0.034, 0.362],
  ], 16, { subdiv: 2, keel: 0.016 })

  for (const side of sides) {
    const s = side * 0.062
    const cheek: Point = [s, 0.655, 0.432]
    // Ear pinna and nostril detail stay inside the head silhouette.
    f.shell('hide', [
      [.85, .019, .022, .316, s * .66], [.901, .015, .017, .323, s * .85],
      [.94, .003, .005, .334, s * .96],
    ], 9, { subdiv: 1 })
    if (close) {
      f.rod('recess', [side * .035, .618, .477], [side * .040, .621, .486], .009, .007, 6)
    }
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
