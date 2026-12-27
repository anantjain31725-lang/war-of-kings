import type { PieceSymbol } from 'chess.js'
import type { Finish, Forge, Point } from './forge.ts'

export const sides = [-1, 1] as const
export const grip: Record<PieceSymbol, Point> = {
  r: [-0.08, 0, 0.25],
  b: [0.14, 0, 0.08],
  n: [0.68, 0.28, 0.12],
  p: [0.22, 0.16, 0.18],
  k: [0.24, 0.14, 0.18],
  q: [0.24, 0.38, 0.36],
}
export const secondGrip: Point = [0.28, -0.38, -0.36]

/** Authentic diamond-section medieval sword along +Y from the wielder's fist. */
function sword(f: Forge, royal: boolean, dual: boolean) {
  const length = royal ? 0.64 : dual ? 0.49 : 0.44
  const guardW = royal ? 0.118 : dual ? 0.088 : 0.086
  const baseW = royal ? 0.025 : dual ? 0.019 : 0.021
  // Cord-wrapped grip and risers
  f.rod('leather', [0, -0.115, 0], [0, 0.06, 0], 0.0115, 0.0105, 10)
  for (const ry of [-0.065, -0.02, 0.025]) {
    f.rod('gold', [0, ry, 0], [0, ry + 0.01, 0], 0.013, 0.013, 10)
  }
  // Faceted scent-stopper / wheel pommel
  f.shell('gold', [
    [-0.145, 0.008, 0.008],
    [-0.132, 0.022, 0.017],
    [-0.118, 0.025, 0.019],
    [-0.106, 0.013, 0.012],
  ], 14, { subdiv: 2 })
  if (royal) {
    f.shell('silk', [[-0.129, 0.011, 0.02], [-0.119, 0.011, 0.02]], 10, { subdiv: 1 })
  }
  // Swept curved crossguard quillons with flared finials
  const dip = royal ? 0.044 : dual ? 0.082 : 0.056
  f.tube('gold', [
    [-guardW, dip, 0],
    [-guardW * 0.55, 0.063, 0],
    [0, 0.058, 0],
    [guardW * 0.55, 0.063, 0],
    [guardW, dip, 0],
  ], [0.012, 0.009, 0.014, 0.009, 0.012], 16, 8)
  for (const s of sides) {
    f.shell('gold', [
      [dip - 0.012, 0.007, 0.007, 0, s * guardW],
      [dip, 0.015, 0.014, 0, s * guardW],
      [dip + 0.012, 0.007, 0.007, 0, s * guardW],
    ], 10, { subdiv: 1 })
  }
  // Diamond cross-section ecusson collar
  f.relief('gold', [[-0.024, 0.062], [0, 0.098], [0.024, 0.062], [0, 0.036]], 0, 0.014, 0.005)
  // Razor-beveled steel blade with central steel fuller
  f.blade('edge', 'steel', 0.072, length - 0.072, baseW, baseW * 0.62, 0.0095)
}

function pole(f: Forge, length: number, base: number, r = 0.0145) {
  f.rod('wood', [0, base, 0], [0, length, 0], r, r * 0.86, 12)
  // Iron reinforcing langets along upper shaft
  for (const s of sides) {
    f.rod('steel', [s * (r * 0.72), length - 0.24, 0], [s * (r * 0.72), length, 0], 0.004, 0.0038, 6)
  }
  // Leather grip wraps & brass ferrules
  for (const y of [base, -0.04, 0.06, length - 0.14]) {
    f.rod('bronze', [0, y, 0], [0, y + 0.02, 0], r * 1.16, r * 1.16, 12)
  }
  f.rod('leather', [0, -0.035, 0], [0, 0.062, 0], r * 1.07, r * 1.07, 12)
  f.shell('bronze', [[base - 0.028, 0.003, 0.003], [base - 0.004, r * 1.18, r * 1.18]], 10, { subdiv: 1 })
}

/** Heavy medieval bearded battle axe / pollaxe with crescent blade, top spike and back fluke. */
function axe(f: Forge) {
  pole(f, 0.66, -0.4, 0.0155)
  // Forged socket collar and top armor-piercing spike
  f.shell('steel', [
    [0.48, 0.022, 0.022],
    [0.53, 0.029, 0.027],
    [0.64, 0.026, 0.024],
    [0.67, 0.018, 0.018],
  ], 12, { subdiv: 1 })
  f.rod('gold', [0, 0.482, 0], [0, 0.502, 0], 0.026, 0.026, 12)
  f.rod('gold', [0, 0.648, 0], [0, 0.668, 0], 0.024, 0.024, 12)
  f.blade('edge', 'steel', 0.665, 0.17, 0.018, 0.007, 0.009)
  // Swept bearded crescent blades on both faces (battle-axe silhouette)
  for (const s of sides) {
    const scale = s === 1 ? 1 : 0.72
    f.relief('steel', [
      [s * 0.02, 0.525], [s * 0.078 * scale, 0.495], [s * 0.118 * scale, 0.435],
      [s * 0.142 * scale, 0.53], [s * 0.14 * scale, 0.615], [s * 0.112 * scale, 0.675],
      [s * 0.068 * scale, 0.625], [s * 0.02, 0.605],
    ], 0, 0.009, 0.006)
    f.relief('edge', [
      [s * 0.095 * scale, 0.455], [s * 0.138 * scale, 0.39],
      [s * 0.188 * scale, 0.47], [s * 0.194 * scale, 0.595],
      [s * 0.158 * scale, 0.69], [s * 0.105 * scale, 0.65],
      [s * 0.13 * scale, 0.56],
    ], 0, 0.0022, 0.0055)
    // Brass cheek rivets
    f.rod('gold', [s * 0.048 * scale, 0.565, -0.014], [s * 0.048 * scale, 0.565, 0.014], 0.0075, 0.0075, 8)
  }
}

/** 8-flanged Gothic war mace with rondel grip guard and riveted ash shaft. */
function mace(f: Forge) {
  pole(f, 0.54, -0.34, 0.014)
  // Rondel hand guard
  f.shell('gold', [
    [0.052, 0.016, 0.016],
    [0.062, 0.036, 0.036],
    [0.072, 0.016, 0.016],
  ], 14, { subdiv: 1 })
  f.shell('steel', [
    [0.395, 0.02, 0.02],
    [0.435, 0.034, 0.034],
    [0.545, 0.032, 0.032],
    [0.578, 0.021, 0.021],
    [0.64, 0.002, 0.002],
  ], 14, { subdiv: 2 })
  f.rod('gold', [0, 0.392, 0], [0, 0.412, 0], 0.028, 0.028, 12)
  f.rod('gold', [0, 0.556, 0], [0, 0.572, 0], 0.026, 0.026, 12)
  for (let i = 0; i < 8; i++) {
    f.frame([0, 0, 0], [0, i * Math.PI / 4, 0], () => {
      f.relief('edge', [
        [0.018, 0.41],
        [0.068, 0.438],
        [0.095, 0.492],
        [0.072, 0.548],
        [0.018, 0.574],
      ], 0, 0.0038, 0.004)
    })
  }
}

/** Heavy tournament cavalry lance with conical steel vamplate and swallowtail pennon. */
function lance(f: Forge) {
  pole(f, 0.84, -0.34, 0.0155)
  // Tapered grip waist and flared vamplate cone guard
  f.shell('plate', [
    [0.04, 0.018, 0.018],
    [0.062, 0.026, 0.026],
    [0.105, 0.062, 0.062],
    [0.125, 0.066, 0.066],
    [0.142, 0.024, 0.024],
    [0.21, 0.019, 0.019],
  ], 18, { subdiv: 2 })
  f.rod('gold', [0, 0.118, 0], [0, 0.132, 0], 0.068, 0.066, 18)
  // Steel fluted lance head
  f.blade('edge', 'steel', 0.81, 0.24, 0.024, 0.009, 0.011)
  // Fluttering heraldic swallowtail pennon
  f.quad('silk', [0.012, 0.62, 0], [0.25, 0.67, 0.02], [0.16, 0.72, -0.015], [0.012, 0.78, 0], 0, 0, 1, 1)
  f.quad('silk', [0.012, 0.78, 0], [0.16, 0.72, -0.015], [0.25, 0.67, 0.02], [0.012, 0.62, 0], 0, 0, 1, 1)
  f.quad('silk', [0.012, 0.62, 0], [0.24, 0.57, -0.025], [0.16, 0.72, -0.015], [0.012, 0.78, 0], 0, 0, 1, 1)
  f.quad('silk', [0.012, 0.78, 0], [0.16, 0.72, -0.015], [0.24, 0.57, -0.025], [0.012, 0.62, 0], 0, 0, 1, 1)
  f.relief('heraldry', [[0.04, 0.69], [0.075, 0.73], [0.11, 0.69], [0.075, 0.65]], 0.007, 0.003)
}

/** Original heraldic four-point compass star emblem. */
export function star(f: Forge, finish: Finish) {
  for (let i = 0; i < 4; i++) {
    f.frame([0, 0, 0], [0, 0, i * Math.PI / 2], () => {
      f.relief(finish, [[-0.17, 0.12], [0, i % 2 ? 0.74 : 1], [0.17, 0.12], [0, -0.14]], 0, 0.016, 0.04)
    })
  }
}

/** Compound-curved medieval heater shield with steel rim, rivets and embossed emblem. */
function shield(f: Forge) {
  const outline: [number, number][] = [
    [-0.142, 0.165], [0, 0.185], [0.142, 0.165],
    [0.132, 0.02], [0.104, -0.095], [0.056, -0.175],
    [0, -0.23],
    [-0.056, -0.175], [-0.104, -0.095], [-0.132, 0.02],
  ]
  const layers: [Finish, number, number][] = [
    ['steel', 1.0, 0],
    ['gold', 0.945, 0.01],
    ['silk', 0.875, 0.017],
  ]
  for (const [finish, sc, z] of layers) {
    f.frame([0, 0, z], [0, 0, 0], () => {
      f.relief(finish, outline, 0, 0.0085, 0.011, 2.2)
    }, sc)
  }
  f.frame([0, 0.005, 0.036], [0, 0, 0], () => star(f, 'heraldry'), 0.108)
  // Rim rivets
  for (const [rx, ry] of [[-0.11, 0.13], [0, 0.155], [0.11, 0.13], [-0.095, -0.04], [0.095, -0.04], [0, -0.185]]) {
    const rz = 0.022 - 2.2 * rx * rx
    f.rod('gold', [rx, ry, rz], [rx, ry, rz + 0.01], 0.006, 0.0045, 8)
  }
  // Leather arm straps on back
  f.rod('leather', [-0.06, 0.04, -0.025], [0.06, 0.04, -0.025], 0.01, 0.01, 8)
}

export function weapon(f: Forge, type: PieceSymbol, side: number, fist: Point) {
  if (side === 1) {
    if (type === 'p' || type === 'n') {
      const [x, y, z] = fist
      f.frame([x, y + 0.042, z + 0.042], [-0.08, 0.34, -0.06], () => shield(f), type === 'n' ? 0.84 : 1.04)
    } else if (type === 'q') {
      f.frame(fist, secondGrip, () => sword(f, false, true))
    }
    return
  }
  switch (type) {
    case 'r':
      f.frame(fist, grip.r, () => axe(f))
      break
    case 'b':
      f.frame(fist, grip.b, () => mace(f))
      break
    case 'n':
      f.frame(fist, grip.n, () => lance(f))
      break
    default:
      f.frame(fist, grip[type], () => sword(f, type === 'k', type === 'q'))
  }
}
