import type { BufferGeometry } from 'three'
import { grip, sides } from './armory.ts'
import { Forge, type Finish, type Point } from './forge.ts'
import { tileBounds } from './materials.ts'

const pawnWidth = .94

function armorRivet(f: Forge, x: number, y: number, z: number, size = .005) {
  f.rod('bronze', [x, y, z - .002], [x, y, z + .003], size, size * .72, 5)
}

function cuirass(f: Forge, close: boolean) {
  // The split arming coat is visible around the plate and below the belt.
  f.shell('silk', [
    [.332, .125, .088], [.405, .125, .091], [.505, .106, .077],
  ], 14, { subdiv: 1 })
  f.shell('velvet', [[.322, .119, .085], [.344, .126, .089]], 14, { subdiv: 1 })
  for (const side of sides) {
    f.relief('steel', [[side * .04, .472], [side * .126, .486], [side * .132, .418], [side * .08, .402], [side * .041, .415]], .081, .006, .011, 1.15)
    if (close) armorRivet(f, side * .111, .467, .086)
  }

  f.joint('Chest', 'Hip', [0, .525, 0])
  f.shell('mail', [
    [.513, .105, .078], [.642, .125, .094], [.752, .136, .083], [.797, .078, .066],
  ], 16)
  // Rounded breastplate, rolled neck, and overlapping articulated waist lames.
  f.shell('plate', [
    [.54, .103, .085], [.594, .113, .096, .005], [.697, .132, .109, .009],
    [.752, .122, .094, .002], [.79, .073, .067, -.006],
  ], 22, { keel: .013 })
  f.shell('steel', [[.774, .084, .076], [.789, .08, .072], [.805, .067, .062]], 15, { subdiv: 1 })
  for (let i = 0; i < 3; i++) {
    const y = .486 + i * .024
    const width = .122 - i * .007
    f.shell(i === 1 ? 'steel' : 'plate', [
      [y, width, .081 + .004 * i], [y + .012, width - .001, .083 + .003 * i],
      [y + .029, width - .007, .077 + .004 * i],
    ], 16, { subdiv: 1 })
  }
  // A small buckle and breast strap carry ornament only where it has a function.
  f.shell('leather', [[.504, .12, .087], [.525, .116, .091]], 14, { subdiv: 1 })
  f.relief('bronze', [[-.018, .505], [.018, .505], [.018, .528], [-.018, .528]], .093, .005)
  f.relief('leather', [[-.010, .509], [.011, .509], [.011, .523], [-.010, .523]], .1, .002)
  f.tube('leather', [[-.074, .778, .053], [-.087, .733, .09], [-.09, .650, .106]], [.01, .011, .009], 6, 6)
  if (close) {
    for (const side of sides) {
      armorRivet(f, side * .07, .769, .067, .004)
      armorRivet(f, side * .103, .553, .059, .004)
    }
  }
}

const faceRows = [
  // height, half-width, cheek depth, central relief, fall-off toward the temples
  [.838, .034, .040, .008, .022],
  [.848, .047, .059, .019, .030],
  [.86, .053, .066, .012, .031],
  [.871, .055, .066, .015, .034],
  [.878, .057, .069, .017, .036],
  [.888, .06, .070, .030, .036],
  [.896, .062, .071, .037, .037],
  [.91, .063, .064, .031, .030],
  [.926, .063, .069, .016, .031],
  [.941, .059, .067, .012, .030],
  [.956, .052, .056, .007, .027],
] as const

function footSallet(f: Forge, close: boolean) {
  f.joint('Helm', 'Chest', [0, .835, 0])
  f.shell('mail', [
    [.795, .069, .061], [.827, .06, .056], [.878, .056, .056, -.012],
  ], 14, { subdiv: 1 })
  f.shell('recess', [[.841, .04, .053, -.017], [.89, .059, .063, -.015], [.961, .061, .058, -.016]], 12)
  f.patch('ivory', 12, faceRows.length - 1, (u, row) => {
    const [y, width, depth, relief, falloff] = faceRows[Math.round(row * (faceRows.length - 1))]
    const x = (u * 2 - 1)
    const nose = Math.exp(-x * x * (y > .882 && y < .922 ? 23 : 6))
    return [x * width, y, depth + relief * nose - falloff * Math.pow(Math.abs(x), 1.65)]
  })
  // Thin facial details are recessed within the brow and lower lip planes.
  if (close) {
    for (const side of sides) {
      f.relief('leather', [[side * .014, .911], [side * .026, .915], [side * .046, .910], [side * .032, .906]], .069, .002, .001, 2)
      f.relief('ivory', [[side * .019, .911], [side * .028, .913], [side * .039, .910], [side * .028, .908]], .073, .0007, .0005, 2)
      f.rod('recess', [side * .029, .910, .074], [side * .029, .910, .076], .0025, .0021, 5)
      f.tube('hair', [[side * .013, .922, .083], [side * .033, .923, .071], [side * .047, .918, .061]], [.002, .0027, .0015], 5, 5)
      f.rod('leather', [side * .008, .887, .088], [side * .008, .887, .094], .0027, .0023, 5)
    }
    f.tube('leather', [[-.021, .876, .078], [0, .874, .086], [.021, .876, .078]], [.0012, .0018, .0012], 6, 5)
  }

  // Open-faced sallet, with a forged skull, narrow brow and articulated neck guard.
  f.shell('plate', [
    [.929, .076, .098, -.004], [.941, .077, .098, -.008], [.96, .072, .086, -.011],
    [.983, .057, .07, -.014], [.998, .028, .032, -.013], [1.003, .008, .013, -.014],
  ], 22, { caps: false, keel: .009 })
  f.shell('steel', [[.923, .077, .097, -.006], [.931, .08, .1, -.007], [.936, .076, .098, -.007]], 20, { subdiv: 1 })
  for (let i = 0; i < 3; i++) {
    const y = .893 + .013 * i
    f.frame([0, y, -.039 - i * .007], [0, Math.PI, -.03], () => {
      f.relief(i === 1 ? 'steel' : 'plate', [[-.069, -.004], [-.058, -.013], [.057, -.013], [.068, -.004], [.062, .011], [-.063, .011]], .03, .005, .004, 2.3)
    })
  }
  for (const side of sides) {
    f.frame([side * .066, .919, .035], [0, side * .91, 0], () => {
      f.relief('steel', [[-.022, .01], [.019, .009], [.02, -.012], [.007, -.035], [-.02, -.025]], 0, .004, .006)
      if (close) armorRivet(f, .004, .002, .011, .005)
    })
  }
}

function mantle(f: Forge) {
  const upper = f.joint('Cape', 'Chest', [0, .79, -.048])
  const lower = f.joint('CapeLow', 'Cape', [0, .45, -.095])
  f.drape('silk', 'velvet', 'silk', 9, 6, upper, lower, (u, v) => {
    const side = u * 2 - 1
    return [
      side * (.121 + .049 * v),
      .784 - v * .36 - side * side * .034 + Math.sin(u * 9) * .009 * v,
      -.096 - v * .059 - Math.sin(u * 17) * (.005 + .012 * v) + .034 * side * side,
    ]
  })
}

function infantrySword(f: Forge, close: boolean) {
  f.rod('leather', [0, -.090, 0], [0, .053, 0], .0125, .0105, 8)
  f.rod('steel', [0, -.105, -.012], [0, -.105, .011], .019, .018, 10)
  f.tube('steel', [[-.071, .051, 0], [-.033, .061, .001], [.033, .061, .001], [.071, .051, 0]], [.007, .01, .01, .007], 7, 7)
  if (close) f.rod('bronze', [0, -.104, .012], [0, -.104, .016], .006, .004, 6)
  f.blade('edge', 'steel', .069, .371, .018, .013, .0065)
}

function infantryShield(f: Forge, close: boolean) {
  const outline: [number, number][] = [
    [-.137, .165], [0, .177], [.137, .165], [.133, .056], [.107, -.071],
    [.06, -.158], [0, -.213], [-.06, -.158], [-.107, -.071], [-.133, .056],
  ]
  f.relief('leather', outline, .003, .011, .006, 1.6)
  f.frame([0, 0, .013], [0, 0, 0], () => f.relief('silk', outline, 0, .003, .006, 1.6), .925)
  // A painted field stripe stays visible when the shield is tilted in the tactical view.
  f.relief('hem', [[-.078, .113], [.074, .113], [.09, .085], [-.086, .085]], .0205, .0009, .0016, 1.6)
  if (close) {
    for (const [x, y] of [[-.11, .141], [.11, .141], [-.103, .02], [.103, .02], [-.058, -.131], [.058, -.131]]) {
      armorRivet(f, x, y, .02 - 1.6 * x * x, .0044)
    }
    for (const y of [.073, -.032]) {
      f.tube('leather', [[-.079, y, -.019], [-.03, y + .015, -.045], [.036, y, -.035]], .011, 5, 5)
    }
  }
}

function infantryArm(f: Forge, side: number, close: boolean) {
  const name = side < 0 ? 'R' : 'L'
  const x = side * .148 * pawnWidth
  const shoulder: Point = [x, .762, 0]
  const elbow: Point = [x * 1.16, .585, .018]
  const fist: Point = [x * 1.1, side > 0 ? .585 : .525, .155]
  f.joint('Upper' + name, 'Chest', shoulder)
  f.rod('mail', shoulder, elbow, .045, .034, 12)
  f.frame(shoulder, [0, 0, -side * .25], () => {
    f.shell('plate', [
      [-.043, .060, .069], [-.008, .069, .073], [.027, .057, .065], [.042, .033, .045],
    ], 16)
    f.shell('steel', [[-.061, .053, .059], [-.038, .061, .07]], 13, { subdiv: 1 })
    if (close) armorRivet(f, 0, -.039, .071, .004)
  })
  f.joint('Elbow' + name, 'Upper' + name, elbow)
  f.rod('mail', elbow, fist, .038, .024, 10)
  f.rod('plate', [elbow[0], elbow[1], elbow[2] + .019], [fist[0], fist[1] + .012, fist[2] - .029], .039, .027, 12)
  f.rod('steel', [fist[0], fist[1] + .012, fist[2] - .043], [fist[0], fist[1] + .008, fist[2] - .03], .03, .029, 10)
  f.joint('Hand' + name, 'Elbow' + name, fist)
  const [px, py, pz] = fist
  f.shell('leather', [
    [py - .026, .022, .018, pz, px], [py + .004, .029, .025, pz, px], [py + .025, .022, .017, pz, px],
  ], 12, { subdiv: 1 })
  f.rod('plate', [px + side * .02, py - .022, pz - .011], [px + side * .02, py + .024, pz - .008], .013, .014, 8)
  if (close) {
    for (let finger = 0; finger < 4; finger++) {
      const y = py - .018 + finger * .011
      f.tube('steel', [[px + side * .021, y, pz + .009], [px + side * .005, y, pz + .024], [px - side * .012, y - .003, pz + .018]], [.0048, .0052, .004], 5, 5)
    }
    f.rod('leather', [px - side * .018, py + .019, pz - .007], [px - side * .023, py + .005, pz + .013], .009, .007, 7)
  }
  if (side < 0) f.frame(fist, grip.p, () => infantrySword(f, close))
  else f.frame([px, py + .042, pz + .042], [-.08, .34, -.06], () => infantryShield(f, close), 1.04)
}

function infantryLeg(f: Forge, side: number, close: boolean) {
  const name = side < 0 ? 'R' : 'L'
  const x = side * .072
  const z = side * .018
  const footX = x * 1.32
  const knee: Point = [x * 1.12, .275, z + .022]
  f.joint('Thigh' + name, 'Hip', [x, .48, 0])
  f.rod('velvet', [x, .47, 0], knee, .06, .043, 13)
  f.rod('steel', [x, .404, .018], [knee[0], .296, knee[2] + .012], .052, .039, 11)
  f.joint('Shin' + name, 'Thigh' + name, knee)
  f.shell('plate', [
    [.073, .028, .032, z, footX], [.15, .033, .039, z + .003, footX],
    [.225, .041, .044, z + .014, knee[0]], [.259, .041, .044, z + .021, knee[0]],
  ], 14, { keel: .008 })
  f.shell('steel', [[.245, .044, .048, knee[2], knee[0]], [.276, .05, .052, knee[2], knee[0]], [.304, .04, .04, knee[2], knee[0]]], 14)
  // Flat-soled leather boot, bound ankle and segmented toe plates.
  f.shell('leather', [
    [0, .033, .074, z + .029, footX], [.018, .035, .079, z + .031, footX],
    [.052, .035, .064, z + .024, footX], [.087, .029, .042, z + .003, footX],
  ], 13, { subdiv: 1 })
  f.shell('steel', [[.02, .033, .053, z + .054, footX], [.036, .031, .047, z + .054, footX], [.055, .03, .035, z + .036, footX]], 12, { subdiv: 1 })
  if (close) {
    for (let i = 0; i < 3; i++) {
      const toe = z + .049 + i * .015
      f.tube('plate', [[footX - .027, .028, toe], [footX, .049 - i * .005, toe], [footX + .027, .028, toe]], .003, 5, 5)
    }
  }
}

export function buildPawn(detail: number, height: number) {
  const forge = new Forge(detail)
  const close = detail > .8
  forge.frame([0, 0, 0], [0, 0, 0], () => {
    forge.joint('Hip', null, [0, .48, 0])
    cuirass(forge, close)
    footSallet(forge, close)
    mantle(forge)
    for (const side of sides) {
      infantryArm(forge, side, close)
      infantryLeg(forge, side, close)
    }
  }, height)
  return forge.finish('p', true)
}

/** Paints skin and dyes in the existing atlas. The same vertex data serves both factions. */
export function tintPawnColors(geometry: BufferGeometry) {
  const { uv, color } = geometry.attributes
  const finishes: [Finish, [number, number, number]][] = [
    ['ivory', [1, .69, .51]],
    ['silk', [.74, .79, .87]],
    ['hem', [.79, .74, .69]],
  ]
  const regions = finishes.map(([finish, gain]) => ({ bounds: tileBounds(finish), gain }))
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i)
    for (const { bounds: [x, y, width, height], gain } of regions) {
      if (u >= x - .0001 && u <= x + width + .0001 && v >= y - .0001 && v <= y + height + .0001) {
        color.setXYZ(i, color.getX(i) * gain[0], color.getY(i) * gain[1], color.getZ(i) * gain[2])
        break
      }
    }
  }
}
