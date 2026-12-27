import type { Color, PieceSymbol } from 'chess.js'

/** Crisp geometric Staunton chess silhouette paths on a 64x64 viewBox. */
export const chessGlyphPaths: Record<PieceSymbol, string> = {
  p: 'M32 10c-5 0-9 4-9 9 0 3.3 1.8 6.2 4.5 7.7C24 29 22 33 22 37h20c0-4-2-8-5.5-10.3C39.2 25.2 41 22.3 41 19c0-5-4-9-9-9zm-11 29c-2 0-3 1.5-3 3.5V45h28v-2.5c0-2-1-3.5-3-3.5H21zm-6 8c-2 0-3 1.8-3 4v4h40v-4c0-2.2-1-4-3-4H15z',
  r: 'M14 10v11h6v4h24v-4h6V10h-7v6h-7v-6h-8v6h-7v-6h-7zm6 17l-2 15h28l-2-15H20zm-5 17c-2 0-3 1.8-3 4v7h40v-7c0-2.2-1-4-3-4H15z',
  n: 'M24 9l-2 7c-5 2-9 6-10 12 2.5 0.5 5 0 7-1.5 1 2 2.5 3.5 5 4-4 3-7 7.5-7.5 11.5h29c0-7-2.5-14-7-19.5C36 16 32 12 24 9zm-2.5 11a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm-6.5 24c-2 0-3 1.8-3 4v7h40v-7c0-2.2-1-4-3-4H15z',
  b: 'M32 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 9c-7.5 4.5-11 11-11 17 0 4.5 2.5 7.5 5.5 9h11c3-1.5 5.5-4.5 5.5-9 0-6-3.5-12.5-11-17zm-2 8h4v5h5v4h-5v5h-4v-5h-5v-4h5v-5zm-15 20c-2 0-3 1.8-3 4v7h40v-7c0-2.2-1-4-3-4H15z',
  q: 'M10 17l7 19h30l7-19-12 10-10-15-10 15-12-10zm22-10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM8 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm48 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM17 38v4h30v-4H17zm-2 6c-2 0-3 1.8-3 4v7h40v-7c0-2.2-1-4-3-4H15z',
  k: 'M29 6v7h-7v6h7v6h6v-6h7v-6h-7V6h-6zm-9 21c-6 0-10 5-9 11l3 8h36l3-8c1-6-3-11-9-11-4.5 0-8.5 2-12 5.5C28.5 29 24.5 27 20 27zm-5 21c-2 0-3 1.8-3 4v5h40v-5c0-2.2-1-4-3-4H15z',
}

export const pieceTitles: Record<PieceSymbol, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
}

export function ChessGlyph({
  type,
  color,
  size = 22,
}: {
  type: PieceSymbol
  color: Color
  size?: number
}) {
  const fill = color === 'w' ? '#f5f8ff' : '#1b2029'
  const stroke = color === 'w' ? '#16468c' : '#e0a957'
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path d={chessGlyphPaths[type]} fill={fill} stroke={stroke} strokeWidth="2.8" strokeLinejoin="round" />
    </svg>
  )
}
