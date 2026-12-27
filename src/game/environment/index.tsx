import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { BackSide, RepeatWrapping, SRGBColorSpace, TextureLoader, type PointLight } from 'three'
import { Board } from './Board'
import { Fire } from './Fire'
import { Fortress } from './Fortress'
import { Heraldry } from './Heraldry'

const maps = [
  import.meta.env.BASE_URL + 'assets/textures/marble_rock_01_diff_1k.jpg',
  import.meta.env.BASE_URL + 'assets/textures/marble_rock_01_nor_gl_1k.jpg',
  import.meta.env.BASE_URL + 'assets/textures/castle_wall_slates_diff_1k.jpg',
  import.meta.env.BASE_URL + 'assets/textures/castle_wall_slates_nor_gl_1k.jpg',
  import.meta.env.BASE_URL + 'assets/textures/castle_wall_slates_rough_1k.jpg',
  import.meta.env.BASE_URL + 'assets/textures/monastery_stone_floor_diff_1k.jpg',
  import.meta.env.BASE_URL + 'assets/textures/monastery_stone_floor_nor_gl_1k.jpg',
  import.meta.env.BASE_URL + 'assets/textures/monastery_stone_floor_rough_1k.jpg',
]

const skyVertex = `
  varying vec3 direction;
  void main() {
    direction = position;
    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
    gl_Position = clip.xyww;
  }`

const skyFragment = `
  varying vec3 direction;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(17.243, 111.399))) * 594.243); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = smoothstep(vec2(0.), vec2(1.), fract(p));
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
               mix(hash(i + vec2(0,1)), hash(i + 1.), f.x), f.y);
  }
  void main() {
    vec3 d = normalize(direction);
    float sun = max(0., dot(d, normalize(vec3(-1., .26, -.65))));
    vec3 sky = mix(vec3(.59, .66, .72), vec3(.085, .15, .26), smoothstep(-.1, .95, d.y));
    vec2 p = d.xz * 3.9 / max(.18, d.y + .2);
    float cloud = noise(p) * .5 + noise(p * 2.3) * .27 + noise(p * 5.1) * .16 + noise(p * 11.) * .07;
    sky += (cloud - .5) * .37;
    float s2 = sun * sun;
    float s4 = s2 * s2;
    float s8 = s4 * s4;
    sky += vec3(1., .43, .12) * (s8 * .47 + pow(max(sun, 0.0001), 110.) * .55);
    gl_FragColor = vec4(sky, 1.);
  }`

export interface ArenaProps {
  quality: 'low' | 'medium' | 'high'
  shadowQuality: 'low' | 'medium' | 'high'
  coordinates: boolean
  reducedMotion: boolean
  flipped?: boolean
}

function TorchLights({ reducedMotion }: { reducedMotion: boolean }) {
  const lightA = useRef<PointLight>(null)
  const lightB = useRef<PointLight>(null)
  useFrame(({ clock }) => {
    const t = reducedMotion ? 0 : clock.elapsedTime
    if (lightA.current) lightA.current.intensity = 5.4 + Math.sin(t * 7.3) * 1.1 + Math.sin(t * 13.1) * 0.5
    if (lightB.current) lightB.current.intensity = 5.4 + Math.sin(t * 6.7 + 1.8) * 1.1 + Math.cos(t * 11.4) * 0.5
  })
  return <>
    <pointLight ref={lightA} position={[-5.4, 1.8, 3.6]} color="#ff9338" distance={13} decay={2} intensity={5.4} />
    <pointLight ref={lightB} position={[5.4, 1.8, -3.6]} color="#ff9338" distance={13} decay={2} intensity={5.4} />
  </>
}

export function Arena({ quality, shadowQuality, coordinates, reducedMotion, flipped = false }: ArenaProps) {
  const { size } = useThree()
  const isNarrow = size.width / Math.max(1, size.height) < 1
  const originals = useLoader(TextureLoader, maps)
  const textures = useMemo(() => originals.map((source, index) => {
    const texture = source.clone()
    texture.wrapS = texture.wrapT = RepeatWrapping
    const isColor = index === 0 || index === 2 || index === 5
    texture.anisotropy = index === 0 ? 4 : 2
    if (isColor) texture.colorSpace = SRGBColorSpace
    texture.needsUpdate = true
    return texture
  }), [originals])
  useEffect(() => () => textures.forEach(map => map.dispose()), [textures])
  const [marble, marbleNor, wall, wallNor, wallRough, floor, floorNor, floorRough] = textures
  const low = quality === 'low'
  const resolution = shadowQuality === 'high' ? 2048 : 768
  return <>
    <fog attach="fog" args={['#18202f', isNarrow ? 30 : 14, isNarrow ? 64 : 34]} />
    <mesh frustumCulled={false} renderOrder={-1}>
      <sphereGeometry args={[1, 24, 12]} />
      <shaderMaterial side={BackSide} depthWrite={false} vertexShader={skyVertex} fragmentShader={skyFragment} />
    </mesh>
    <hemisphereLight color="#8bb1de" groundColor="#573d2d" intensity={0.65} />
    <directionalLight key={shadowQuality} position={[-6, 9, -3]} color="#ffcc85" intensity={1.66}
      castShadow={shadowQuality !== 'low'} shadow-mapSize-width={resolution} shadow-mapSize-height={resolution}
      shadow-camera-left={-6.3} shadow-camera-right={6.3} shadow-camera-top={6.3} shadow-camera-bottom={-6.3}
      shadow-camera-near={2} shadow-camera-far={21} shadow-normalBias={0.015} shadow-bias={-0.00018} />
    <directionalLight position={[5, 4, 6]} color="#7ba4db" intensity={0.57} />
    {quality === 'high' && <TorchLights reducedMotion={reducedMotion} />}
    <Fortress floor={floor} floorNormal={floorNor} floorRough={floorRough} wall={wall} wallNormal={wallNor} wallRough={wallRough} low={low} />
    <Board marble={marble} marbleNormal={marbleNor} coordinates={coordinates} flipped={flipped} low={low} />
    <Heraldry reducedMotion={reducedMotion} />
    <Fire reducedMotion={reducedMotion} low={quality !== 'high'} />
  </>
}
