import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, CylinderGeometry, PlaneGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Blocks, useGeometry } from './blocks'

const fires = [
  [-5.49, 3.64], [5.49, 3.64], [-5.49, -3.64], [5.49, -3.64],
  [-3.54, -9.5], [3.54, -9.5], [-3.54, 9.5], [3.54, 9.5],
]

function plinths() {
  const metal = new Blocks()
  const iron = '#34353a'
  const steel = '#646673'
  const bronze = '#c18b44'
  for (const [x, z] of fires) {
    metal.column(x, -0.43, z, 0.39, 0.46, 0.16, iron, 8)
    metal.column(x, -0.3, z, 0.28, 0.38, 0.12, steel, 8)
    metal.column(x, -0.23, z, 0.29, 0.3, 0.06, bronze, 8)
    metal.column(x, 0, z, 0.16, 0.25, 0.4, iron, 8)
    metal.column(x, 0.19, z, 0.2, 0.19, 0.07, bronze, 8)
    metal.column(x, 0.27, z, 0.34, 0.15, 0.15, steel)
    metal.column(x, 0.36, z, 0.36, 0.34, 0.065, bronze)
    metal.column(x, 0.41, z, 0.32, 0.32, 0.04, '#ff7213')
    metal.add(new CylinderGeometry(0.37, 0.365, 0.028, 12, 1, true).translate(x, 0.51, z), iron)
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6
      metal.column(x + 0.348 * Math.sin(angle), 0.485, z + 0.348 * Math.cos(angle), 0, 0.039, 0.28, iron, 5)
    }
  }
  return metal.finish()
}

function torchFaces() {
  const planes = fires.map(([x, z]) => {
    const plane = new PlaneGeometry()
    const vertices = plane.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) vertices.setXYZ(i, x, 0.72, z)
    return plane
  })
  return mergeGeometries(planes)
}

const flameVertex = `
  varying vec2 local;
  varying float phase;
  void main() {
    vec4 center = modelViewMatrix * vec4(position, 1.);
    local = uv - 0.5;
    phase = position.x + position.z * 3.;
    float len = length(center.xyz);
    if (len > 0.0001) center.xyz -= (center.xyz / len) * .48;
    center.xy += 2.05 * local;
    gl_Position = projectionMatrix * center;
  }`

const flameFragment = `
  uniform float time;
  varying vec2 local;
  varying float phase;
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3. - 2. * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1., 0.));
    float c = hash21(i + vec2(0., 1.));
    float d = hash21(i + vec2(1., 1.));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  void main() {
    float t = time * 3.6 + phase;
    vec2 p = local;
    float glow = max(0., 1. - length(p) * 2.15);
    float flicker = 1. + .08 * sin(4.7 * t) + .11 * sin(2.4 * t);
    float h = clamp((p.y + .22) * 1.9, 0., 1.);
    float n1 = noise(vec2(p.x * 7.5 + sin(t * .9) * .3, h * 4.5 - t * 2.4));
    float n2 = noise(vec2(p.x * 14., h * 8. - t * 3.8));
    float turb = n1 * .65 + n2 * .35;
    float taper = max(.06, (1. - h * .92) * .28);
    float sway = sin(h * 5.2 - t * 2.2) * .045 * h;
    float body = smoothstep(taper + .09, taper * .25, abs(p.x - sway) + (turb - .5) * .16 * (1. - h * .4));
    float mask = body * smoothstep(0., .16, h) * smoothstep(1., .32, h);
    vec3 core = vec3(2.4, 1.45, .52) * smoothstep(.45, .95, mask * (1.15 - h * .6));
    vec3 bodyCol = vec3(1.25, .42, .05) * mask * flicker;
    vec3 halo = vec3(.85, .24, .03) * glow * glow * glow * flicker * .42;
    gl_FragColor = vec4((halo + bodyCol + core) * .68, 1.);
  }`

function sparks() {
  const positions = []
  const seeds = []
  for (const [x, z] of fires) {
    for (let i = 0; i < 17; i++) {
      positions.push(x, 0.5, z)
      seeds.push(Math.cos(i * 37 + x), Math.sin(i * 11 + z), i / 17)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('seed', new BufferAttribute(new Float32Array(seeds), 3))
  return geometry
}

const sparkVertex = `
  uniform float time;
  attribute vec3 seed;
  varying float light;
  void main() {
    float life = fract(seed.z + time * (.6 + seed.x * .21));
    vec3 p = position + vec3(.14 * seed.x + life * (.23 + seed.y * .16), life * 1.45, seed.y * .195);
    p.x += .07 * sin(13. * life + seed.x * 10.);
    vec4 view = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp((18. + seed.y * 6.) / -view.z, 1., 5.);
    light = 1. - life;
  }`

const sparkFragment = `
  varying float light;
  void main() {
    gl_FragColor = vec4(1., .47, .08, light * (1. - 2. * distance(gl_PointCoord, vec2(.5))));
  }`

export function Fire({ reducedMotion, low }: { reducedMotion: boolean, low: boolean }) {
  const braziers = useGeometry(plinths)
  const billboards = useGeometry(torchFaces)
  const particles = useGeometry(sparks)
  const uniforms = useMemo(() => ({ time: { value: 0 } }), [])
  useFrame(({ clock }) => {
    if (!reducedMotion) uniforms.time.value = clock.elapsedTime
  })
  return <>
    <mesh geometry={braziers}>
      <meshStandardMaterial vertexColors roughness={0.46} metalness={0.6} />
    </mesh>
    <mesh geometry={billboards} renderOrder={6}>
      <shaderMaterial transparent depthWrite={false} uniforms={uniforms}
        blending={AdditiveBlending} vertexShader={flameVertex} fragmentShader={flameFragment} />
    </mesh>
    {!low && !reducedMotion && <points geometry={particles}>
      <shaderMaterial transparent depthWrite={false} uniforms={uniforms}
        blending={AdditiveBlending} vertexShader={sparkVertex} fragmentShader={sparkFragment} />
    </points>}
  </>
}
