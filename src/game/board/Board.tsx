import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Square } from 'chess.js'
import { useShallow } from 'zustand/react/shallow'
import { DoubleSide, type Mesh } from 'three'
import { useMatch, canPlay, select } from '../../store/match'
import { useOptions } from '../../store/settings'
import { center, squareAt } from './coordinates'

type MarkKind = 'tile' | 'selected' | 'ring' | 'dot' | 'edge' | 'check'

function Mark({ square, color, kind }: { square: Square, color: string, kind: MarkKind }) {
  const [x, z] = center(square)
  const pulseRef = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (!pulseRef.current) return
    if (kind === 'ring' || kind === 'selected' || kind === 'check') {
      const s = 1 + Math.sin(clock.elapsedTime * (kind === 'check' ? 5.5 : 3.4)) * 0.045
      pulseRef.current.scale.set(s, s, 1)
    }
  })

  if (kind === 'dot') {
    // High-contrast dark-rimmed gold disc readable on both light marble and dark slate tiles.
    return <group position={[x, 0.021, z]} rotation-x={-Math.PI / 2} renderOrder={4}>
      <mesh>
        <circleGeometry args={[0.17, 28]} />
        <meshBasicMaterial color="#121821" transparent opacity={0.72} depthWrite={false} toneMapped={false} side={DoubleSide} />
      </mesh>
      <mesh position-z={0.002}>
        <circleGeometry args={[0.125, 28]} />
        <meshBasicMaterial color={color} transparent opacity={0.98} depthWrite={false} toneMapped={false} side={DoubleSide} />
      </mesh>
    </group>
  }

  if (kind === 'selected') {
    return <group position={[x, 0.014, z]} rotation-x={-Math.PI / 2} renderOrder={3}>
      <mesh>
        <planeGeometry args={[0.97, 0.97]} />
        <meshBasicMaterial color="#ffca4d" transparent opacity={0.38} depthWrite={false} toneMapped={false} side={DoubleSide} />
      </mesh>
      <mesh ref={pulseRef} position-z={0.007}>
        <ringGeometry args={[0.585, 0.675, 4, 1, Math.PI / 4]} />
        <meshBasicMaterial color="#ffe282" transparent opacity={0.96} depthWrite={false} toneMapped={false} side={DoubleSide} />
      </mesh>
    </group>
  }

  if (kind === 'check') {
    return <group position={[x, 0.016, z]} rotation-x={-Math.PI / 2} renderOrder={4}>
      <mesh>
        <planeGeometry args={[0.97, 0.97]} />
        <meshBasicMaterial color="#d82020" transparent opacity={0.48} depthWrite={false} toneMapped={false} side={DoubleSide} />
      </mesh>
      <mesh ref={pulseRef} position-z={0.007}>
        <ringGeometry args={[0.42, 0.5, 40]} />
        <meshBasicMaterial color="#ff4a3a" transparent opacity={0.96} depthWrite={false} toneMapped={false} side={DoubleSide} />
      </mesh>
    </group>
  }

  if (kind === 'ring') {
    return <group position={[x, 0.022, z]} rotation-x={-Math.PI / 2} renderOrder={5}>
      <mesh>
        <ringGeometry args={[0.37, 0.48, 40]} />
        <meshBasicMaterial color="#1a0909" transparent opacity={0.6} depthWrite={false} toneMapped={false} side={DoubleSide} />
      </mesh>
      <mesh ref={pulseRef} position-z={0.002}>
        <ringGeometry args={[0.385, 0.465, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.98} depthWrite={false} toneMapped={false} side={DoubleSide} />
      </mesh>
    </group>
  }

  return <mesh position={[x, kind === 'tile' ? 0.01 : 0.02, z]} rotation-x={-Math.PI / 2} renderOrder={2}>
    {kind === 'tile'
      ? <planeGeometry args={[0.96, 0.96]} />
      : <ringGeometry args={[0.64, 0.688, 4, 1, Math.PI / 4]} />}
    <meshBasicMaterial color={color} transparent opacity={kind === 'tile' ? 0.32 : 0.94} depthWrite={false} toneMapped={false} side={DoubleSide} />
  </mesh>
}

export function Board() {
  const { game, history, selected, hovered, sequence, playable } = useMatch(useShallow(state => ({
    game: state.game,
    history: state.history,
    selected: state.selected,
    hovered: state.hovered,
    sequence: state.sequence,
    playable: canPlay(state),
  })))
  const hints = useOptions(s => s.hints)
  const last = history.at(-1)
  const king = game.inCheck() && game.findPiece({ type: 'k', color: game.turn() })[0]
  // Chess.js mutates the same game object on moves and undo. History marks those changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const targets = useMemo(() => selected && hints ? game.moves({ square: selected, verbose: true }) : [], [game, history, selected, hints])
  return <>
    <mesh rotation-x={-Math.PI / 2} position-y={0.006}
      onPointerMove={e => {
        const sq = squareAt(e.point.x, e.point.z)
        if (useMatch.getState().hovered !== sq) useMatch.setState({ hovered: sq })
      }}
      onPointerOut={() => useMatch.setState({ hovered: null })}
      onClick={e => {
        const square = squareAt(e.point.x, e.point.z)
        if (square && e.delta < 6) select(square)
      }}>
      <planeGeometry args={[8, 8]} /><meshBasicMaterial visible={false} />
    </mesh>
    {!sequence && <>
      {last && [last.from, last.to].map(s => <Mark key={s} kind="tile" square={s} color="#eab954" />)}
      {hovered && playable && <Mark square={hovered} color="#fff0c6" kind="edge" />}
      {selected && <Mark square={selected} color="#ffce58" kind="selected" />}
      {king && <Mark square={king} color="#ff3124" kind="check" />}
      {targets.filter(m => !m.promotion || m.promotion === 'q').map(m =>
        <Mark key={m.to} square={m.to} kind={m.captured ? 'ring' : 'dot'} color={m.captured ? '#ff4a32' : '#ffdf78'} />)}
    </>}
  </>
}
