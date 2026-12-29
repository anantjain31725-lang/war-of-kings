import type { PieceSymbol } from 'chess.js'
import { Forge, type Point } from './forge.ts'
import { horse } from './horse.ts'
import { buildPawn } from './pawn.ts'
import { sides, star, weapon } from './armory.ts'

// Distinct readability-tuned scale per class (compact pawns keep back rank unobstructed; tall king with bold cross).
export const height = { p: 0.84, r: 1.08, n: 0.86, b: 1.05, q: 1.04, k: 1.18 }
const width = { p: 0.94, r: 1.16, n: 0.96, b: 0.94, q: 0.84, k: 1.06 }

function cavalryArmet(f: Forge) {
  f.joint('Helm', 'Chest', [0, .835, 0])
  f.shell('mail', [[.794, .068, .062], [.844, .056, .056], [.895, .062, .063]], 14)
  f.shell('recess', [[.844, .052, .061, .002], [.915, .069, .079, .005], [.951, .062, .073]], 15)
  f.shell('plate', [
    [.923, .077, .088, -.01], [.95, .081, .086, -.012],
    [.979, .061, .070, -.009], [1.002, .02, .033, -.011],
  ], 20, { keel: .007 })
  f.shell('steel', [
    [.836, .053, .059, .016], [.867, .066, .082, .025],
    [.899, .072, .092, .02], [.907, .071, .087, .014],
  ], 18, { keel: .024 })
  // Cheek hinges frame a narrow continuous sight slit.
  for (const side of sides) {
    f.rod('bronze', [side * .073, .909, .014], [side * .082, .909, .014], .010, .009, 7)
    f.frame([side * .053, .859, .048], [0, side * .74, 0], () =>
      f.relief('plate', [[-.023,.042],[.023,.043],[.027,-.007],[.004,-.025],[-.02,-.011]], .008, .003, .008))
  }
  // A discrete field-color tie marks the rear crest without a tournament plume.
  f.tube('silk', [[0,.973,-.053],[0,1.007,-.091],[0,.976,-.145],[0,.936,-.163]], [.014,.02,.014,.004], 8, 5)
}

function helmet(f: Forge, type: PieceSymbol) {
  f.joint('Helm', 'Chest', [0, 0.835, 0])
  const royal = type === 'k' || type === 'q'
  const heavy = type === 'r'

  // Mail aventail protecting neck & throat
  f.shell('mail', [
    [0.79, 0.068, 0.064],
    [0.84, 0.058, 0.056],
    [0.89, 0.062, 0.064],
  ], 16, { subdiv: 1 })
  // Dark interior head shadow so eye-slit reads deep & menacing
  f.shell('recess', [
    [0.855, 0.066, 0.072, 0.006],
    [0.95, 0.068, 0.076, 0.004],
  ], 16, { subdiv: 1 })

  // Sculpted anatomically sized skull dome (proportional ~7.3 heads tall!)
  f.shell('plate', [
    [0.905, 0.078, 0.086, -0.004],
    [0.942, 0.078, 0.088, -0.002],
    [0.978, 0.058, 0.068, -0.004],
    [0.996, 0.028, 0.036, -0.008],
  ], 20, { subdiv: 2, keel: type === 'p' || type === 'n' ? 0.012 : 0.006 })

  // Visored bevor/chin plate with crisp central medial ridge
  f.shell('plate', [
    [0.838, 0.052, 0.062, 0.02],
    [0.872, 0.072, 0.088, 0.016],
    [0.898, 0.074, 0.089, 0.012],
  ], 18, { subdiv: 2, keel: 0.018 })

  // Central nasal/brow bar
  f.rod(royal ? 'gold' : 'edge', [0, 0.928, 0.083], [0, 0.858, 0.114], 0.011, 0.006, 8)
  // Visor hinge pivots and vertical breather vents
  for (const s of sides) {
    f.rod('steel', [s * 0.072, 0.925, -0.005], [s * 0.064, 0.842, 0.02], 0.013, 0.012, 10)
    f.rod('gold', [s * 0.075, 0.905, 0.01], [s * 0.089, 0.905, 0.01], 0.009, 0.009, 8)
    for (let i = 1; i <= 3; i++) {
      const vx = i * s * 0.0135
      const vz = 0.107 - Math.abs(vx) * 0.48
      f.rod('recess', [vx, 0.856, vz], [vx, 0.883, vz], 0.003, 0.0028, 6)
    }
  }

  if (type === 'p') {
    // Sleek contoured medieval sallet / kettle-helm brim with dorsal comb
    f.shell('plate', [
      [0.902, 0.104, 0.118, -0.012],
      [0.916, 0.108, 0.122, -0.014],
      [0.946, 0.079, 0.088, -0.006],
    ], 22, { subdiv: 2 })
    f.shell('steel', [[0.928, 0.086, 0.095, -0.006], [0.946, 0.08, 0.089, -0.006]], 20, { subdiv: 1 })
    f.tube('edge', [[0, 0.935, 0.092], [0, 1.005, 0.02], [0, 0.955, -0.082]], [0.007, 0.011, 0.007], 12, 8)
  } else if (type === 'b') {
    // Ornate Gothic warrior-priest mitre-helm with gilded cross & arched sides
    f.shell('silk', [
      [0.922, 0.088, 0.078],
      [1.01, 0.092, 0.064],
      [1.11, 0.056, 0.036],
      [1.2, 0.006, 0.014],
    ], 18, { subdiv: 2 })
    f.shell('gold', [[0.916, 0.09, 0.086], [0.938, 0.093, 0.082]], 18, { subdiv: 1 })
    for (const s of sides) {
      f.tube('gold', [[0, 0.93, 0.085 * s], [0, 1.03, 0.065 * s], [0, 1.19, 0.02 * s]], [0.011, 0.01, 0.006], 10, 8)
      f.rod('gold', [-0.048, 1.01, 0.07 * s], [0.048, 1.01, 0.07 * s], 0.009, 0.009, 8)
      f.tube('heraldry', [[0.086 * s, 0.98, 0], [0.058 * s, 1.09, 0], [0, 1.2, 0]], [0.009, 0.008, 0.005], 10, 8)
    }
  } else if (heavy) {
    // Heavy Guardian greathelm crowned with unmistakable wide fortress crenellations
    f.shell('steel', [
      [0.84, 0.09, 0.095],
      [0.92, 0.098, 0.102],
      [0.992, 0.104, 0.106],
    ], 20, { subdiv: 1 })
    f.shell('bronze', [[0.905, 0.102, 0.106], [0.926, 0.102, 0.106]], 20, { subdiv: 1 })
    for (let i = 0; i < 6; i++) {
      f.frame([0, 0, 0], [0, i * Math.PI / 3, 0], () => {
        f.shell('edge', [
          [0.982, 0.036, 0.028, 0.082],
          [1.09, 0.034, 0.026, 0.082],
        ], 4, { subdiv: 1 })
      })
    }
  } else {
    // Royal crown band (Queen: open tall Gothic coronet; King: closed imperial arched crown inspired by menu.png)
    f.shell('gold', [
      [0.912, 0.086, 0.092],
      [0.946, 0.083, 0.088],
      [0.972, 0.088, 0.094],
    ], 22, { subdiv: 1 })
    f.shell('silk', [[0.928, 0.089, 0.095], [0.946, 0.088, 0.094]], 20, { subdiv: 1 })
    if (type === 'k') {
      // Bold domed velvet imperial cap + 4 swept golden arches + prominent royal orb & cross finial
      f.shell('velvet', [
        [0.965, 0.088, 0.092],
        [1.022, 0.082, 0.086],
        [1.064, 0.056, 0.058],
        [1.078, 0.022, 0.022],
      ], 18, { subdiv: 2 })
      for (let i = 0; i < 4; i++) {
        f.frame([0, 0, 0], [0, i * Math.PI / 2, 0], () => {
          f.tube('gold', [
            [0, 0.974, 0.094],
            [0, 1.055, 0.076],
            [0, 1.088, 0.036],
            [0, 1.082, 0],
          ], 0.0125, 10, 8)
        })
      }
      f.shell('gold', [[1.072, 0.016, 0.016], [1.096, 0.027, 0.027], [1.115, 0.012, 0.012]], 14, { subdiv: 1 })
      f.rod('gold', [0, 1.106, 0], [0, 1.235, 0], 0.016, 0.014, 8)
      f.rod('gold', [-0.065, 1.178, 0], [0.065, 1.178, 0], 0.014, 0.014, 8)
    }
    const spires = type === 'k' ? 8 : 6
    for (let i = 0; i < spires; i++) {
      f.frame([0, 0, 0], [0, i * Math.PI * 2 / spires, 0], () => {
        const tall = (i % 2 === 0 ? 1.12 : 1.065) + (type === 'q' ? 0.045 : -0.055)
        f.shell(type === 'q' ? 'heraldry' : 'gold', [
          [0.955, 0.032, 0.009, 0.084],
          [1.005, 0.028, 0.01, 0.096],
          [tall, 0.004, 0.004, type === 'q' ? 0.158 : 0.1],
        ], 8, { subdiv: 1 })
        if (type === 'q') {
          f.shell('ivory', [[tall - 0.012, 0.011, 0.011, 0.158], [tall + 0.012, 0.011, 0.011, 0.158]], 10, { subdiv: 1 })
        }
        f.relief('heraldry', [[-0.013, 0.96], [0, 0.985], [0.013, 0.96], [0, 0.938]], 0.098, 0.003)
      })
    }
  }
}

/** Graceful multi-bone draped cloak weighted smoothly between Cape and CapeLow. */
function cloak(f: Forge, type: PieceSymbol) {
  const upperBone = f.joint('Cape', 'Chest', [0, 0.79, -0.048])
  const lowerBone = f.joint('CapeLow', 'Cape', [0, 0.45, -0.095])
  const long = type === 'b' || type === 'q' || type === 'k'
  const drop = long ? 0.67 : type === 'n' ? 0.36 : 0.48
  const sweep = type === 'n' ? 0.28 : long ? 0.18 : 0.13
  const topW = type === 'q' ? 0.125 : 0.145
  const botW = type === 'p' ? 0.185 : long ? 0.265 : 0.23

  const point = (u: number, v: number): Point => {
    const s = u * 2 - 1 // -1..1
    const halfW = topW + v * (botW - topW)
    const fold = Math.sin(u * Math.PI * 5) * 0.016 * (0.25 + v * 0.95)
    const curveBack = 0.068 * s * s
    const dropArc = drop * v
    const hemWave = Math.sin(u * Math.PI * 5) * 0.014 * v * v
    return [
      s * halfW,
      0.8 - dropArc + hemWave - s * s * 0.024,
      -0.098 - v * sweep + curveBack + fold,
    ]
  }
  f.drape('silk', 'velvet', long ? 'gold' : 'hem', 14, 8, upperBone, lowerBone, point)

  // Heraldic shoulder clasp chain
  f.tube('gold', [[-0.095, 0.78, 0.082], [0, 0.768, 0.098], [0.095, 0.78, 0.082]], 0.0065, 10, 8)
  // Subtle embroidered emblem on upper mantle
  const emY = 0.57
  const vMid = (0.8 - emY) / drop
  const [, ey, ez] = point(0.5, vMid)
  f.frame([0, ey, ez - 0.018], [0.22, Math.PI, 0], () => star(f, 'heraldry'), long ? 0.068 : 0.052)
}

function torso(f: Forge, type: PieceSymbol) {
  const royal = type === 'k' || type === 'q'
  const wide = width[type]
  const female = type === 'q'

  // Mail haubergeon under-skirt
  f.shell('mail', [
    [0.33, 0.128 * wide, 0.094],
    [0.425, 0.114 * wide, 0.088],
    [0.525, 0.104 * wide, 0.08],
  ], 18, { subdiv: 2 })

  // Sweeping battle-skirt / ecclesiastical vestments for Queen & Bishop (ivory collar trim distinguishes Queen!)
  if (type === 'q' || type === 'b') {
    f.shell(type === 'q' ? 'silk' : 'velvet', [
      [0.055, type === 'q' ? 0.205 : 0.17, type === 'q' ? 0.15 : 0.128],
      [0.24, 0.15, 0.112],
      [0.41, 0.112, 0.086],
      [0.52, 0.098, 0.076],
    ], 22, { subdiv: 2, flute: type === 'q' ? 0.008 : 0.003 })
    f.shell(type === 'q' ? 'ivory' : 'gold', [
      [0.053, type === 'q' ? 0.208 : 0.173, type === 'q' ? 0.153 : 0.131],
      [0.078, type === 'q' ? 0.2 : 0.168, type === 'q' ? 0.146 : 0.127],
    ], 22, { subdiv: 1 })
  }

  // Front heraldic tabard panel with gold piping
  const bottom = type === 'b' || royal ? 0.145 : 0.295
  f.relief('silk', [
    [-0.056, 0.508], [0.056, 0.508],
    [0.064, bottom + 0.045], [0, bottom], [-0.064, bottom + 0.045],
  ], 0.096, 0.005, 0.008)
  for (const s of sides) {
    f.rod('gold', [s * 0.054, 0.505, 0.106], [s * 0.06, bottom + 0.043, 0.106], 0.0045, 0.004, 8)
    // Articulated hanging armored thigh tassets
    for (let i = 0; i < 3; i++) {
      const y = 0.365 + i * 0.042
      f.shell('plate', [
        [y, 0.058 * wide, 0.086, 0.004, s * 0.086 * wide],
        [y + 0.048, 0.052 * wide, 0.079, 0.004, s * 0.078 * wide],
      ], 14, { subdiv: 1 })
    }
  }

  f.joint('Chest', 'Hip', [0, 0.525, 0])
  // Riveted leather war belt with brass buckle
  f.shell('leather', [
    [0.492, 0.114 * wide, 0.094],
    [0.532, 0.108 * wide, 0.088],
  ], 20, { subdiv: 1 })
  f.relief('gold', [[-0.028, 0.49], [0.028, 0.49], [0.028, 0.534], [-0.028, 0.534]], 0.1, 0.009, 0.004)

  // Sculpted Gothic cuirass with slender waist, broad chest and medial keel
  f.shell('steel', [
    [0.525, 0.104 * wide, 0.082],
    [0.62, 0.115 * wide, 0.092],
  ], 20, { subdiv: 1 })
  f.shell('plate', [
    [0.55, 0.102 * wide, 0.084],
    [0.645, (female ? 0.122 : 0.132) * wide, female ? 0.112 : 0.106, 0.008],
    [0.745, (female ? 0.134 : 0.152) * wide, 0.104, 0.004],
    [0.808, 0.092 * wide, 0.072, 0.0],
  ], 22, { subdiv: 2, keel: 0.024, flute: type === 'r' ? 0.003 : 0 })

  // Contoured gorget collar protecting throat & collarbone
  f.shell(royal ? 'gold' : 'steel', [
    [0.785, 0.108 * wide, 0.084],
    [0.822, 0.076, 0.068],
  ], 20, { subdiv: 1 })

  // Heraldic chest emblem
  f.frame([0, 0.706, 0.125], [0, 0, 0], () => star(f, royal ? 'gold' : 'silk'), 0.058)

  // The cavalry cuirass retains the full chest profile under silver or blackened trim.
  const trim = type === 'n' ? 'steel' : 'gold'
  for (const s of sides) {
    f.tube(trim, [
      [0, 0.568, 0.102],
      [s * 0.065 * wide, 0.675, 0.112],
      [s * 0.102 * wide, 0.76, 0.078],
    ], 0.0045, 10, 6)
    // Protective rondels / besagews at armpit gap
    f.rod('gold', [s * 0.11 * wide, 0.768, 0.058], [s * 0.11 * wide, 0.768, 0.088], 0.021, 0.019, 12)
    f.rod('silk', [s * 0.11 * wide, 0.768, 0.086], [s * 0.11 * wide, 0.768, 0.091], 0.011, 0.011, 10)
    if (type === 'b') {
      f.tube('heraldry', [
        [s * 0.068, 0.808, 0.076],
        [s * 0.055, 0.675, 0.116],
        [s * 0.052, 0.45, 0.108],
      ], 0.015, 12, 8)
    }
  }
}

function arm(f: Forge, type: PieceSymbol, side: number) {
  const name = side < 0 ? 'R' : 'L'
  const heavy = type === 'r'
  const x = side * 0.148 * width[type]
  const shoulder: Point = [x, 0.762, 0]
  const elbow: Point = [x * 1.16, 0.585, 0.018]
  const fist: Point = heavy
    ? [side < 0 ? -0.028 : 0.018, side < 0 ? 0.59 : 0.425, side < 0 ? 0.165 : 0.185]
    : [x * 1.1, type === 'p' && side === 1 ? 0.585 : 0.525, 0.155]

  f.joint('Upper' + name, 'Chest', shoulder)
  f.rod('mail', shoulder, elbow, 0.044, 0.036, 12)
  f.rod('plate', [x * 1.07, 0.695, 0.008], [x * 1.148, 0.602, 0.018], 0.048, 0.042, 14)

  // Multi-lame contoured pauldrons hugging the shoulder curve
  f.frame(shoulder, [0, 0, -side * 0.28], () => {
    f.shell('plate', [
      [-0.055, 0.078, 0.086],
      [0.012, 0.074, 0.08],
      [0.052, 0.052, 0.062],
      [0.068, 0.02, 0.036],
    ], 18, { subdiv: 2 })
    f.shell(heavy || type === 'p' ? 'steel' : 'gold', [
      [-0.062, 0.08, 0.088],
      [-0.045, 0.079, 0.087],
    ], 18, { subdiv: 1 })
    if (heavy || type === 'k' || type === 'n') {
      // Secondary hautepiece neck-guard ridge
      f.shell('steel', [
        [0.008, 0.076, 0.083],
        [0.052, 0.068, 0.072],
        [0.08, 0.048, 0.052],
      ], 16, { subdiv: 1 })
      f.shell(type === 'n' ? 'steel' : 'gold', [[0.016, 0.077, 0.084], [0.026, 0.075, 0.082]], 16, { subdiv: 1 })
    }
  }, heavy ? 1.18 : type === 'q' ? 0.86 : 0.98)

  f.joint('Elbow' + name, 'Upper' + name, elbow)
  // Winged couter (elbow cop)
  f.shell('steel', [
    [elbow[1] - 0.024, 0.042, 0.046, elbow[2], elbow[0]],
    [elbow[1] + 0.006, 0.051, 0.052, elbow[2], elbow[0]],
    [elbow[1] + 0.028, 0.04, 0.042, elbow[2], elbow[0]],
  ], 14, { subdiv: 1 })
  f.rod('mail', elbow, fist, 0.038, 0.028, 10)
  const wrist: Point = [fist[0], fist[1] + 0.008, fist[2] - 0.032]
  f.rod('plate', elbow, wrist, 0.046, 0.032, 14)
  f.rod(type === 'n' ? 'steel' : 'gold', wrist, fist, 0.033, 0.029, 12)

  f.joint('Hand' + name, 'Elbow' + name, fist)
  const [px, py, pz] = fist
  // Articulated hourglass steel gauntlet
  f.shell('mail', [
    [py - 0.03, 0.027, 0.025, pz, px],
    [py + 0.018, 0.034, 0.036, pz, px],
    [py + 0.034, 0.025, 0.024, pz, px],
  ], 12, { subdiv: 1 })
  f.rod('plate', [px + side * 0.02, py - 0.022, pz - 0.012], [px + side * 0.022, py + 0.024, pz - 0.014], 0.018, 0.022, 10)
  for (let finger = 0; finger < 4; finger++) {
    const fy = py - 0.02 + finger * 0.013
    f.rod('steel', [px + side * 0.018, fy, pz + 0.02], [px - side * 0.016, fy, pz + 0.031], 0.0072, 0.0065, 8)
  }
  weapon(f, type, side, fist)
}

function leg(f: Forge, type: PieceSymbol, side: number) {
  const name = side < 0 ? 'R' : 'L'
  const riding = type === 'n'
  const x = side * 0.072 * (type === 'r' ? 1.08 : 1)
  const z = side * 0.018
  const hip: Point = [x, 0.48, 0]
  const knee: Point = riding ? [side * 0.195, 0.34, 0.11] : [x * 1.12, 0.275, z + 0.022]
  const footX = riding ? side * 0.205 : x * 1.32
  const footZ = riding ? 0.045 : z
  const ankle: Point = [footX, 0.072, footZ]

  f.joint('Thigh' + name, 'Hip', hip)
  f.rod('mail', hip, knee, 0.062, 0.046, 14)
  f.rod('plate', [hip[0], hip[1] - 0.025, hip[2] + 0.006], [knee[0], knee[1] + 0.028, knee[2] + 0.004], 0.064, 0.048, 16)

  f.joint('Shin' + name, 'Thigh' + name, knee)
  // Anatomical calf-shaped steel greaves
  f.shell('plate', [
    [ankle[1], 0.033, 0.035, footZ, footX],
    [0.18, 0.046, 0.052, (footZ + knee[2]) * 0.5 - 0.006, (footX + knee[0]) * 0.5],
    [knee[1] - 0.015, 0.048, 0.05, knee[2], knee[0]],
  ], 16, { subdiv: 2 })
  // Fluted knee poleyn with gilded trim ring
  f.shell('steel', [
    [knee[1] - 0.034, 0.05, 0.054, knee[2] + 0.008, knee[0]],
    [knee[1], 0.055, 0.062, knee[2] + 0.014, knee[0]],
    [knee[1] + 0.028, 0.048, 0.052, knee[2] + 0.006, knee[0]],
  ], 14, { subdiv: 1 })
  f.rod('gold', [knee[0], knee[1] - 0.035, knee[2] + 0.004], [knee[0], knee[1] - 0.027, knee[2] + 0.004], 0.052, 0.052, 14)

  // Pointed Gothic steel sabaton over leather boot
  f.shell('leather', [
    [0, 0.041, 0.09, footZ + 0.024, footX],
    [0.028, 0.043, 0.09, footZ + 0.024, footX],
    [0.088, 0.038, 0.049, footZ, footX],
  ], 16, { subdiv: 1 })
  f.shell('plate', [
    [0.018, 0.042, 0.068, footZ + 0.058, footX],
    [0.056, 0.04, 0.045, footZ + 0.04, footX],
  ], 14, { subdiv: 1 })
}

export function buildModel(type: PieceSymbol, detail = 1) {
  if (type === 'p') return buildPawn(detail, height.p)
  const f = new Forge(detail)
  const riding = type === 'n'
  if (riding) horse(f, detail > .8)
  f.frame(riding ? [0, 0.25, -0.03] : [0, 0, 0], [0, 0, 0], () => {
    f.joint('Hip', riding ? 'Mount' : null, [0, 0.48, 0])
    torso(f, type)
    if (riding) cavalryArmet(f)
    else helmet(f, type)
    cloak(f, type)
    for (const side of sides) {
      arm(f, type, side)
      leg(f, type, side)
    }
  }, height[type])
  return f.finish(type)
}
