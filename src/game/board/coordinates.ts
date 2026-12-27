import type { Square } from 'chess.js'
export const center = (square: Square): [number, number] => [square.charCodeAt(0) - 100.5, 4.5 - Number(square[1])]
export function squareAt(x: number, z: number): Square | null {
  if (x < -4 || z < -4 || x >= 4 || z >= 4) return null
  return (String.fromCharCode(97 + Math.floor(x + 4)) + (8 - Math.floor(z + 4))) as Square
}
