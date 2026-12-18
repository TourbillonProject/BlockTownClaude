import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import type { SetName, TimeOfDay, Weather } from '../lib/types';
import { Awning, Box, PropView } from './Props';
import { brick, cobble, dirt, paving, plaster, puddles, roofTiles, wood } from './textures';
import { rng, textTexture } from './util3d';

// ---------- light + sky presets ----------
// sun: direction the key light comes FROM (also where the visible sun/moon sits in the sky)
export const TIME = {
  day: { top: '#3F8EE6', mid: '#9CCBF5', bottom: '#E8F4FF', hemiSky: '#CFE8FF', hemiGround: '#B89A70', hemi: 0.9, sun: '#FFF1D6', sunI: 3.2, fog: '#CFE3F5', amb: 0.15, sunPos: [-14, 26, -30] as const, disc: '#FFF6DA', discI: 2.2 },
  sunset: { top: '#2E3A78', mid: '#F08A5D', bottom: '#FFD08A', hemiSky: '#F7A77A', hemiGround: '#5A3A30', hemi: 0.7, sun: '#FFB46B', sunI: 3.6, fog: '#E9A07A', amb: 0.12, sunPos: [-6, 4.5, -40] as const, disc: '#FFC27A', discI: 4 },
  dusk: { top: '#2A2260', mid: '#8F5FA8', bottom: '#F29C6B', hemiSky: '#9C84D8', hemiGround: '#5E4038', hemi: 0.75, sun: '#FFB07A', sunI: 1.6, fog: '#B98AA8', amb: 0.14, sunPos: [16, 9, -45] as const, disc: '#FFC98A', discI: 3 },
  night: { top: '#070B22', mid: '#141E48', bottom: '#2B3A70', hemiSky: '#3A4C8F', hemiGround: '#14131F', hemi: 0.45, sun: '#9DB4FF', sunI: 0.7, fog: '#141C3C', amb: 0.08, sunPos: [14, 14, -50] as const, disc: '#F4F1E0', discI: 3 },
};
const STORM = { top: '#1B2030', mid: '#363D52', bottom: '#59617A', fog: '#3D4458' };

export function lightFor(time: TimeOfDay, weather: Weather) {
  const t = TIME[time] ?? TIME.day;
  const dark = weather === 'storm' || weather === 'rain';
  return {
    ...t,
    ...(dark ? STORM : {}),
    sunI: dark ? t.sunI * 0.35 : t.sunI,
    hemi: dark ? t.hemi * 0.8 : t.hemi,
    discI: dark ? 0 : t.discI,
    fogNear: weather === 'fog' ? 4 : dark ? 10 : 18,
    fogFar: weather === 'fog' ? 30 : dark ? 55 : 80,
  };
}

const Sky: React.FC<{ time: TimeOfDay; weather: Weather }> = ({ time, weather }) => {
  const L = lightFor(time, weather);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color(L.top) }, mid: { value: new THREE.Color(L.mid) }, bottom: { value: new THREE.Color(L.bottom) },
          sunDir: { value: new THREE.Vector3(...L.sunPos).normalize() }, glow: { value: new THREE.Color(L.disc).multiplyScalar(L.discI > 0 ? 0.6 : 0) },
        },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 glow; varying vec3 vP;
          void main(){ float h = vP.y; vec3 c = h < 0.12 ? mix(bottom, mid, smoothstep(-0.05, 0.12, h)) : mix(mid, top, smoothstep(0.12, 0.6, h));
          float s = max(dot(normalize(vP), sunDir), 0.0); c += glow * (pow(s, 8.0) * 0.6 + pow(s, 64.0) * 1.5);
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    [L.top, L.mid, L.bottom, L.disc, L.discI, L.sunPos],
  );
  return <mesh material={mat}><sphereGeometry args={[90, 48, 24]} /></mesh>;
};

const Clouds: React.FC<{ seed: number; time: TimeOfDay; weather: Weather; y?: number; count?: number; spread?: number }> = ({ seed, time, weather, y = 13, count = 8, spread = 34 }) => {
  const frame = useCurrentFrame();
  const r = rng(seed);
  const storm = weather === 'storm' || weather === 'rain';
  const col = storm ? '#5C6378' : time === 'day' ? '#FFFFFF' : time === 'sunset' ? '#FFC9A8' : time === 'dusk' ? '#E9B4C0' : '#4A5585';
  const n = storm ? count * 2 : count;
  return (
    <group>
      {Array.from({ length: n }).map((_, i) => {
        const x = (r() - 0.5) * spread + frame * (storm ? 0.012 : 0.004);
        const z = -18 - r() * 28;
        const yy = y + r() * 6 - (storm ? 2 : 0);
        const s = 1.6 + r() * 2.2;
        return (
          <group key={i} position={[x, yy, z]} scale={[s * 1.3, s * 0.75, s]}>
            {[[-1.1, 0, 0, 1], [0, 0.45, 0.1, 1.35], [1.15, 0.1, 0, 1.05], [0.35, -0.25, 0.5, 0.95], [-0.5, 0.35, -0.4, 0.9]].map(([cx, cy, cz, cs], j) => (
              <mesh key={j} position={[cx, cy, cz]}>
                <sphereGeometry args={[cs, 20, 14]} />
                <meshStandardMaterial color={col} roughness={1} emissive={col} emissiveIntensity={storm ? 0.05 : 0.3} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};

const Ground: React.FC<{ map?: THREE.Texture; color?: string; size?: number; wet?: boolean }> = ({ map, color = '#ffffff', size = 140, wet }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
    <planeGeometry args={[size, size]} />
    <meshStandardMaterial map={map} color={color} roughness={wet ? 0.35 : 0.95} roughnessMap={wet ? puddles([size / 6, size / 6]) : undefined} metalness={wet ? 0.25 : 0} />
  </mesh>
);

// ---------- detailed buildings ----------
const PALETTE = ['#E9B872', '#E07A5F', '#81B29A', '#F2CC8F', '#9DB4C0', '#C9ADA7', '#F4A261', '#8AB6D6', '#E5989B', '#D9C3A0'];

const Window: React.FC<{ x: number; y: number; w: number; h: number; night: boolean; lit: boolean; shutters?: string; balcony?: boolean }> = ({ x, y, w, h, night, lit, shutters, balcony }) => {
  const glass = night ? (lit ? '#FFD9A0' : '#1D2433') : '#9FC3DD';
  return (
    <group position={[x, y, 1.0]}>
      <mesh position={[0, 0, 0.012]}><boxGeometry args={[w, h, 0.01]} /><meshPhysicalMaterial color={glass} roughness={0.08} metalness={0.1} clearcoat={1} emissive={lit && night ? '#FFB347' : '#000'} emissiveIntensity={lit && night ? 2.4 : 0} /></mesh>
      {/* frame + mullions */}
      <Box p={[0, h / 2 + 0.03, 0.01]} s={[w + 0.12, 0.06, 0.08]} c="#F4F1EA" />
      <Box p={[0, -h / 2 - 0.03, 0.01]} s={[w + 0.12, 0.06, 0.08]} c="#F4F1EA" />
      <Box p={[-w / 2 - 0.03, 0, 0.01]} s={[0.06, h + 0.1, 0.08]} c="#F4F1EA" />
      <Box p={[w / 2 + 0.03, 0, 0.01]} s={[0.06, h + 0.1, 0.08]} c="#F4F1EA" />
      <Box p={[0, 0, 0.03]} s={[0.035, h, 0.03]} c="#F4F1EA" />
      <Box p={[0, h * 0.15, 0.03]} s={[w, 0.035, 0.03]} c="#F4F1EA" />
      {/* sill + lintel */}
      <Box p={[0, -h / 2 - 0.1, 0.08]} s={[w + 0.3, 0.07, 0.2]} c="#E6DED0" />
      <Box p={[0, h / 2 + 0.13, 0.04]} s={[w + 0.24, 0.12, 0.12]} c="#E6DED0" />
      {shutters && [-1, 1].map((sd) => (
        <group key={sd} position={[sd * (w / 2 + 0.2), 0, 0.03]}>
          <Box p={[0, 0, 0]} s={[0.3, h + 0.05, 0.04]} c={shutters} />
          {Array.from({ length: 6 }).map((_, k) => <Box key={k} p={[0, -h / 2 + 0.1 + k * (h / 6), 0.025]} s={[0.26, 0.025, 0.02]} c={new THREE.Color(shutters).offsetHSL(0, 0, -0.08).getStyle()} />)}
        </group>
      ))}
      {balcony && (
        <group position={[0, -h / 2 - 0.12, 0.3]}>
          <Box p={[0, 0, 0]} s={[w + 0.6, 0.08, 0.6]} c="#D8D0C2" />
          <Box p={[0, 0.5, 0.28]} s={[w + 0.6, 0.04, 0.04]} c="#2B2B30" />
          {Array.from({ length: 9 }).map((_, k) => <Box key={k} p={[-(w + 0.6) / 2 + 0.04 + k * ((w + 0.52) / 8), 0.25, 0.28]} s={[0.025, 0.5, 0.025]} c="#2B2B30" />)}
        </group>
      )}
    </group>
  );
};

const Building: React.FC<{ x: number; z: number; w: number; h: number; color: string; night: boolean; seed: number; sign?: string; awning?: [string, string]; brickWall?: boolean }> = ({ x, z, w, h, color, night, seed, sign, awning, brickWall }) => {
  const r = rng(seed);
  const floors = Math.max(1, Math.floor((h - 1.8) / 1.25));
  const cols = Math.max(1, Math.floor(w / 1.15));
  const wallMap = brickWall ? brick(color, [w / 2, h / 2]) : plaster(color, [w / 3, h / 3]);
  const shutters = r() > 0.45 ? ['#2F6B4F', '#2E5E8C', '#8C3B2E', '#5B4A7A'][Math.floor(r() * 4)] : undefined;
  const pitched = r() > 0.4;
  const roofCol = ['#9C4A32', '#7A3B2C', '#5E5A66'][Math.floor(r() * 3)];
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow><boxGeometry args={[w, h, 2]} /><meshStandardMaterial map={wallMap} roughness={0.9} /></mesh>
      {/* stone plinth, string courses, cornice with dentils */}
      <mesh position={[0, 0.35, 1.02]} receiveShadow><boxGeometry args={[w + 0.04, 0.7, 0.08]} /><meshStandardMaterial map={paving('#B8AE9E', [w / 2, 0.4])} roughness={0.95} /></mesh>
      {Array.from({ length: floors - 1 }).map((_, f) => <Box key={f} p={[0, 1.9 + (f + 1) * 1.25 - 0.18, 1.02]} s={[w + 0.02, 0.08, 0.1]} c="#EDE6DA" />)}
      <Box p={[0, h - 0.12, 1.05]} s={[w + 0.2, 0.18, 0.2]} c="#EDE6DA" />
      <Box p={[0, h + 0.02, 1.12]} s={[w + 0.34, 0.12, 0.34]} c="#E2D9CB" />
      {Array.from({ length: Math.floor(w / 0.22) }).map((_, k) => <Box key={k} p={[-w / 2 + 0.11 + k * 0.22, h - 0.28, 1.08]} s={[0.1, 0.1, 0.08]} c="#E2D9CB" />)}
      {/* upper floors */}
      {Array.from({ length: floors }).map((_, f) =>
        Array.from({ length: cols }).map((__, c) => (
          <Window key={`${f}-${c}`} x={-w / 2 + (c + 0.5) * (w / cols)} y={2.45 + f * 1.25} w={0.52} h={0.72} night={night}
            lit={(f * 3 + c + seed) % 3 !== 0} shutters={shutters} balcony={f === 0 && cols >= 2 && (c + seed) % 3 === 1} />
        )),
      )}
      {/* shopfront: door with frame + steps, display window */}
      <group position={[w * 0.18, 0, 1.0]}>
        <Box p={[0, 0.72, 0.02]} s={[0.78, 1.44, 0.06]} c="#5A3A2A" />
        <Box p={[0, 0.72, 0.06]} s={[0.66, 1.3, 0.02]} c="#6E4A34" />
        <mesh position={[0.22, 0.72, 0.09]}><sphereGeometry args={[0.035, 10, 10]} /><meshStandardMaterial color="#D9B44A" metalness={0.9} roughness={0.25} /></mesh>
        <Box p={[0, 1.5, 0.04]} s={[0.96, 0.1, 0.12]} c="#EDE6DA" />
        <Box p={[0, 0.05, 0.25]} s={[1.0, 0.1, 0.4]} c="#B8AE9E" />
      </group>
      <group position={[-w * 0.18, 0.95, 1.0]}>
        <mesh position={[0, 0, 0.012]}><boxGeometry args={[Math.min(1.5, w * 0.45), 1.0, 0.01]} /><meshPhysicalMaterial color={night ? '#FFD9A0' : '#A9CCE3'} roughness={0.06} clearcoat={1} emissive={night ? '#FFB347' : '#000'} emissiveIntensity={night ? 2 : 0} /></mesh>
        <Box p={[0, 0.54, 0.02]} s={[Math.min(1.5, w * 0.45) + 0.1, 0.08, 0.08]} c="#3B2A20" />
        <Box p={[0, -0.54, 0.02]} s={[Math.min(1.5, w * 0.45) + 0.1, 0.08, 0.1]} c="#3B2A20" />
      </group>
      {awning && <Awning p={[-w * 0.18, 1.72, 1.4]} w={Math.min(1.9, w * 0.55)} a={awning[0]} b={awning[1]} />}
      {sign && (
        <mesh position={[0, 2.0, 1.07]}>
          <planeGeometry args={[Math.min(w * 0.8, 2.4), 0.36]} />
          <meshStandardMaterial map={textTexture(sign, { bg: '#1F4E3D', fg: '#F6E7B0', w: 512, h: 80, border: '#C9A14A' })} emissive={night ? '#F6E7B0' : '#000'} emissiveIntensity={night ? 0.25 : 0} />
        </mesh>
      )}
      {/* drainpipe */}
      <mesh position={[w / 2 - 0.12, h / 2, 1.08]}><cylinderGeometry args={[0.04, 0.04, h, 10]} /><meshStandardMaterial color="#5A5A62" metalness={0.6} roughness={0.4} /></mesh>
      {/* roof: tiled pitch with chimney, or flat with parapet */}
      {pitched ? (
        <group position={[0, h + 0.08, 0]}>
          <mesh position={[0, 0.55, 0.45]} rotation={[0.85, 0, 0]} castShadow><boxGeometry args={[w + 0.3, 0.08, 1.6]} /><meshStandardMaterial map={roofTiles(roofCol, [w / 1.2, 1.4])} roughness={0.8} /></mesh>
          <mesh position={[0, 0.55, -0.45]} rotation={[-0.85, 0, 0]} castShadow><boxGeometry args={[w + 0.3, 0.08, 1.6]} /><meshStandardMaterial map={roofTiles(roofCol, [w / 1.2, 1.4])} roughness={0.8} /></mesh>
          <mesh position={[w * 0.25, 1.0, -0.2]} castShadow><boxGeometry args={[0.38, 0.9, 0.38]} /><meshStandardMaterial map={brick('#9A5A44', [0.6, 1])} /></mesh>
          <Box p={[w * 0.25, 1.48, -0.2]} s={[0.46, 0.08, 0.46]} c="#6A6A70" />
        </group>
      ) : (
        <Box p={[0, h + 0.3, 0.95]} s={[w + 0.1, 0.4, 0.12]} c="#E2D9CB" />
      )}
    </group>
  );
};

const LampPost: React.FC<{ x: number; z: number; night: boolean }> = ({ x, z, night }) => (
  <group position={[x, 0, z]}>
    <mesh position={[0, 0.15, 0]} castShadow><cylinderGeometry args={[0.16, 0.2, 0.3, 16]} /><meshStandardMaterial color="#26262C" metalness={0.6} roughness={0.4} /></mesh>
    <mesh position={[0, 1.6, 0]} castShadow><cylinderGeometry args={[0.05, 0.08, 2.8, 14]} /><meshStandardMaterial color="#26262C" metalness={0.6} roughness={0.4} /></mesh>
    <mesh position={[0, 3.0, 0]}><torusGeometry args={[0.1, 0.025, 8, 16]} /><meshStandardMaterial color="#26262C" metalness={0.6} roughness={0.4} /></mesh>
    <group position={[0, 3.25, 0]}>
      <mesh position={[0, -0.18, 0]}><cylinderGeometry args={[0.16, 0.1, 0.06, 6]} /><meshStandardMaterial color="#26262C" metalness={0.6} /></mesh>
      <mesh><cylinderGeometry args={[0.17, 0.12, 0.34, 6]} /><meshPhysicalMaterial color="#FFF2C8" roughness={0.1} transmission={0} emissive="#FFC766" emissiveIntensity={night ? 5 : 0.4} /></mesh>
      <mesh position={[0, 0.24, 0]}><coneGeometry args={[0.24, 0.18, 6]} /><meshStandardMaterial color="#26262C" metalness={0.6} /></mesh>
      {night && <pointLight position={[0, -0.1, 0.2]} color="#FFB85C" intensity={18} distance={8} decay={1.8} castShadow={false} />}
    </group>
  </group>
);

export const Tree: React.FC<{ x: number; z: number; s?: number; color?: string; seed?: number }> = ({ x, z, s = 1, color = '#4F8D43', seed = 1 }) => {
  const r = rng(seed);
  const leaf = new THREE.Color(color);
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position={[0, 0.9, 0]} castShadow><cylinderGeometry args={[0.09, 0.16, 1.8, 12]} /><meshStandardMaterial color="#6B4A2B" roughness={1} /></mesh>
      {[[0.3, 1.5, 0.5], [-0.32, 1.6, -0.45]].map(([bx, by, rz], k) => (
        <mesh key={k} position={[bx * 0.5, by, 0]} rotation={[0, 0, rz]}><cylinderGeometry args={[0.03, 0.05, 0.7, 8]} /><meshStandardMaterial color="#6B4A2B" /></mesh>
      ))}
      {Array.from({ length: 9 }).map((_, k) => {
        const a = (k / 9) * Math.PI * 2;
        const rad = k === 0 ? 0 : 0.45 + r() * 0.2;
        return (
          <mesh key={k} position={[Math.cos(a) * rad, 2.2 + (k === 0 ? 0.35 : r() * 0.5), Math.sin(a) * rad]} castShadow>
            <icosahedronGeometry args={[0.5 + r() * 0.2, 3]} />
            <meshStandardMaterial color={leaf.clone().offsetHSL(0, 0, (r() - 0.5) * 0.08)} roughness={0.9} />
          </mesh>
        );
      })}
    </group>
  );
};

const Street: React.FC<{ seed: number; night: boolean; wet: boolean; market?: boolean }> = ({ seed, night, wet, market }) => {
  const r = rng(seed);
  const shops = ['BAKERY', 'MARKET', 'BANK', 'TAILOR', 'CAFE', 'BOOKS', 'FRUIT', 'HOTEL'];
  const row = (zRow: number, xFrom: number, xTo: number, back: boolean) => {
    const out: React.ReactNode[] = [];
    let x = xFrom;
    let i = 0;
    while (x < xTo) {
      const w = 2.6 + r() * 1.6;
      const h = (back ? 7 : 3.9) + r() * 3.8;
      out.push(
        <Building key={`${zRow}-${i}`} x={x + w / 2} z={zRow} w={w} h={h} seed={seed + i * 17 + (back ? 999 : 0)} color={PALETTE[Math.floor(r() * PALETTE.length)]} night={night}
          brickWall={r() > 0.65} sign={!back && r() > 0.35 ? shops[Math.floor(r() * shops.length)] : undefined}
          awning={!back && r() > 0.3 ? (r() > 0.5 ? ['#D7263D', '#F6F1E7'] : ['#2A9D8F', '#F6F1E7']) : undefined} />,
      );
      x += w + 0.04;
      i++;
    }
    return out;
  };
  return (
    <group>
      <Ground map={paving(night ? '#6B6A78' : '#D6CBB8', [30, 30])} wet={wet} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 6.2]} receiveShadow>
        <planeGeometry args={[140, 7]} />
        <meshStandardMaterial map={cobble(night ? '#4A4B5C' : '#8A8494', [60, 3])} roughness={wet ? 0.3 : 0.85} roughnessMap={wet ? puddles([20, 1]) : undefined} metalness={wet ? 0.3 : 0} />
      </mesh>
      <mesh position={[0, 0.08, 2.62]} receiveShadow castShadow><boxGeometry args={[140, 0.16, 0.26]} /><meshStandardMaterial map={paving('#BDB3A3', [70, 0.2])} /></mesh>
      {row(-6, -12, 12, false)}
      {row(-13, -16, 16, true)}
      <LampPost x={-3.6} z={-3.5} night={night} />
      <LampPost x={3.8} z={-3.5} night={night} />
      <LampPost x={-8} z={2.2} night={night} />
      <Tree x={-6.2} z={-3.9} s={0.9} seed={seed + 3} />
      <Tree x={6.6} z={-4.1} s={1} seed={seed + 5} />
      {/* bench */}
      <group position={[1.5, 0, -4.2]}>
        <mesh position={[0, 0.45, 0]} castShadow><boxGeometry args={[1.4, 0.06, 0.4]} /><meshStandardMaterial map={wood('#8B5A2B', [1, 0.5])} /></mesh>
        <mesh position={[0, 0.75, -0.18]} castShadow><boxGeometry args={[1.4, 0.4, 0.05]} /><meshStandardMaterial map={wood('#8B5A2B', [1, 0.5])} /></mesh>
        {[-0.6, 0.6].map((bx) => <Box key={bx} p={[bx, 0.22, 0]} s={[0.06, 0.44, 0.36]} c="#26262C" />)}
      </group>
      {market && (
        <group>
          {[-3.2, 0, 3.2].map((sx, k) => (
            <group key={k} position={[sx, 0, -2.6]}>
              <mesh position={[0, 0.5, 0]} castShadow receiveShadow><boxGeometry args={[2.4, 1, 1]} /><meshStandardMaterial map={wood(k === 1 ? '#3F7F75' : '#A0523A', [1.5, 1])} /></mesh>
              {[-1.1, 1.1].map((px) => <mesh key={px} position={[px, 1.5, -0.35]} castShadow><cylinderGeometry args={[0.04, 0.04, 2, 10]} /><meshStandardMaterial color="#6B4A2B" /></mesh>)}
              <Awning p={[0, 2.5, 0]} w={2.7} a={k === 1 ? '#F4A261' : '#D7263D'} b="#F6F1E7" />
              {Array.from({ length: 12 }).map((_, f) => (
                <mesh key={f} position={[-0.95 + (f % 6) * 0.38, 1.12 + Math.floor(f / 6) * 0.14, 0.1 - Math.floor(f / 6) * 0.2]} castShadow>
                  <sphereGeometry args={[0.15, 18, 14]} />
                  <meshStandardMaterial color={['#E63946', '#F4A261', '#90BE6D', '#F9C74F'][(f + k) % 4]} roughness={0.45} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}
    </group>
  );
};

const Interior: React.FC<{ night: boolean; vault?: boolean }> = ({ night, vault }) => {
  const frame = useCurrentFrame();
  const wall = vault ? '#E9E4D8' : '#B7835A';
  return (
    <group>
      <Ground map={vault ? paving('#DAD4C6', [20, 20]) : wood('#9A6A42', [12, 12])} size={30} />
      <mesh position={[0, 3, -3.2]} receiveShadow><boxGeometry args={[16, 6, 0.2]} /><meshStandardMaterial map={plaster(wall, [5, 2])} /></mesh>
      <mesh position={[-6, 3, 0]} receiveShadow><boxGeometry args={[0.2, 6, 10]} /><meshStandardMaterial map={plaster(wall, [3, 2])} /></mesh>
      <mesh position={[6, 3, 0]} receiveShadow><boxGeometry args={[0.2, 6, 10]} /><meshStandardMaterial map={plaster(wall, [3, 2])} /></mesh>
      <mesh position={[0, 6, 0]}><boxGeometry args={[16, 0.2, 10]} /><meshStandardMaterial map={wood(vault ? '#CFC8B8' : '#7A5236', [6, 4])} /></mesh>
      {[-4, -1.3, 1.3, 4].map((bx) => <mesh key={bx} position={[bx, 5.8, 0]} castShadow><boxGeometry args={[0.35, 0.35, 10]} /><meshStandardMaterial map={wood('#5E3D26', [0.2, 4])} /></mesh>)}
      {/* wainscot + chair rail */}
      <mesh position={[0, 0.55, -3.06]}><boxGeometry args={[16, 1.1, 0.06]} /><meshStandardMaterial map={wood(vault ? '#BDB6A6' : '#6E4A30', [6, 1])} /></mesh>
      <Box p={[0, 1.12, -3.0]} s={[16, 0.06, 0.1]} c={vault ? '#AFA796' : '#5A3A22'} />
      {!vault && (
        <group>
          {/* window with frame, sky + curtains */}
          <group position={[2.4, 3.2, -3.05]}>
            <mesh><planeGeometry args={[2.4, 1.8]} /><meshBasicMaterial color={new THREE.Color(night ? '#2B3A70' : '#BFE3FF').multiplyScalar(night ? 1 : 1.25)} toneMapped={false} /></mesh>
            <Box p={[0, 0, 0.03]} s={[0.07, 1.8, 0.06]} c="#5A3A2A" />
            <Box p={[0, 0, 0.03]} s={[2.4, 0.07, 0.06]} c="#5A3A2A" />
            <Box p={[0, 0.93, 0.05]} s={[2.6, 0.1, 0.12]} c="#5A3A2A" />
            <Box p={[0, -0.95, 0.08]} s={[2.7, 0.08, 0.22]} c="#5A3A2A" />
            {[-1.45, 1.45].map((cx) => <Box key={cx} p={[cx, 0, 0.12]} s={[0.5, 2.1, 0.06]} c="#8C2F39" />)}
          </group>
          {/* bookshelf */}
          <group position={[-3.2, 0, -2.85]}>
            {[0.6, 1.6, 2.6].map((sy) => <mesh key={sy} position={[0, sy, 0]} castShadow><boxGeometry args={[2.2, 0.08, 0.5]} /><meshStandardMaterial map={wood('#6B4A2B', [1, 0.3])} /></mesh>)}
            {[-1.08, 1.08].map((sx) => <Box key={sx} p={[sx, 1.6, 0]} s={[0.06, 2.1, 0.5]} c="#5A3A22" />)}
            {Array.from({ length: 18 }).map((_, k) => (
              <Box key={k} p={[-0.95 + (k % 9) * 0.22, (k < 9 ? 0.9 : 1.9), 0.02]} s={[0.16, 0.5 + (k % 3) * 0.08, 0.36]} c={['#8C2F39', '#2E5E8C', '#C98F2A', '#3F7F55', '#5B4A7A'][k % 5]} />
            ))}
          </group>
          {/* wall clock */}
          <group position={[-0.4, 4, -3.05]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.45, 0.45, 0.08, 40]} /><meshStandardMaterial color="#F4F1EA" /></mesh>
            <mesh position={[0, 0, 0.04]}><torusGeometry args={[0.45, 0.04, 10, 40]} /><meshStandardMaterial color="#B58B3A" metalness={0.7} roughness={0.3} /></mesh>
            <Box p={[0, 0.1, 0.06]} s={[0.03, 0.26, 0.02]} c="#222" r={[0, 0, -frame / 30]} />
            <Box p={[0, 0.06, 0.07]} s={[0.04, 0.18, 0.02]} c="#222" r={[0, 0, -frame / 360]} />
          </group>
          {/* rug */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0.3]} receiveShadow><planeGeometry args={[5, 3]} /><meshStandardMaterial color="#7A2E2E" roughness={1} /></mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0.3]}><ringGeometry args={[1.2, 1.3, 48]} /><meshStandardMaterial color="#D9B44A" /></mesh>
        </group>
      )}
      {vault && (
        <group position={[0, 2.6, -3.05]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[2.2, 2.2, 0.3, 64]} /><meshStandardMaterial color="#B8BCC4" metalness={0.85} roughness={0.25} /></mesh>
          <mesh position={[0, 0, 0.2]}><torusGeometry args={[2.2, 0.15, 16, 64]} /><meshStandardMaterial color="#E0B23A" metalness={0.85} roughness={0.2} /></mesh>
          <mesh position={[0, 0, 0.25]}><torusGeometry args={[0.7, 0.08, 12, 48]} /><meshStandardMaterial color="#E0B23A" metalness={0.85} roughness={0.2} /></mesh>
          {Array.from({ length: 6 }).map((_, k) => <Box key={k} p={[0, 0, 0.27]} s={[1.4, 0.06, 0.06]} c="#E0B23A" r={[0, 0, (k * Math.PI) / 6]} />)}
        </group>
      )}
      {/* hanging lamp: warm practical that casts shadows */}
      <group position={[0, 5.2, 0]}>
        <Box p={[0, 0.4, 0]} s={[0.03, 0.8, 0.03]} c="#222" />
        <mesh><coneGeometry args={[0.6, 0.5, 32, 1, true]} /><meshStandardMaterial color="#2F6B4F" side={THREE.DoubleSide} metalness={0.3} roughness={0.5} /></mesh>
        <mesh position={[0, -0.2, 0]}><sphereGeometry args={[0.16, 16, 16]} /><meshBasicMaterial color={new THREE.Color('#FFE6A8').multiplyScalar(4)} toneMapped={false} /></mesh>
        <pointLight position={[0, -0.4, 0]} color="#FFC071" intensity={night ? 34 : 30} distance={night ? 11 : 16} decay={1.6} castShadow shadow-mapSize={[1024, 1024]} />
        <pointLight position={[0, -2, 4]} color="#FFD9A8" intensity={night ? 5 : 10} distance={14} decay={1.5} />
      </group>
    </group>
  );
};

const Field: React.FC<{ seed: number; night: boolean; wet: boolean }> = ({ seed, night, wet }) => {
  const frame = useCurrentFrame();
  const r = rng(seed);
  return (
    <group>
      <Ground map={dirt(night ? '#4A3B2C' : '#B98B5E', [24, 24])} wet={wet} />
      {Array.from({ length: 7 }).map((_, row) => (
        <group key={row} position={[0, 0, -3 - row * 1.3]}>
          <mesh position={[0, 0.08, 0]} receiveShadow><boxGeometry args={[22, 0.16, 0.6]} /><meshStandardMaterial map={dirt(night ? '#3E3022' : '#8A5A35', [10, 0.3])} /></mesh>
          {Array.from({ length: 22 }).map((__, k) => (
            <group key={k} position={[-10.5 + k + r() * 0.2, 0.3, 0]}>
              {[[0, 0.06, 0, 0.26], [0.14, 0.0, 0.08, 0.18], [-0.13, 0.0, -0.06, 0.18]].map(([lx, ly, lz, ls], j) => (
                <mesh key={j} position={[lx, ly, lz]} castShadow><sphereGeometry args={[ls, 14, 10]} /><meshStandardMaterial color={night ? '#2F5A35' : ['#5E9F4A', '#6BAA55', '#558F42'][(k + j) % 3]} roughness={0.85} /></mesh>
              ))}
            </group>
          ))}
        </group>
      ))}
      <PropView prop={{ type: 'fence', x: 0, z: -2.2 }} night={night} />
      <group position={[-7, 0, -18]}>
        <mesh position={[0, 3, 0]} castShadow><cylinderGeometry args={[0.9, 1.2, 6, 24]} /><meshStandardMaterial map={plaster('#E6D3B3', [2, 2])} /></mesh>
        <mesh position={[0, 6.5, 0]} castShadow><coneGeometry args={[1.2, 1.4, 24]} /><meshStandardMaterial map={roofTiles('#8C4A32', [3, 1])} /></mesh>
        <group position={[0, 5, 1.05]} rotation={[0, 0, frame / 40]}>
          {[0, 1, 2, 3].map((k) => (
            <group key={k} rotation={[0, 0, (k * Math.PI) / 2]}>
              <Box p={[0, 1.6, 0]} s={[0.08, 3.2, 0.06]} c="#5A3A22" />
              <mesh position={[0.22, 1.9, 0]}><boxGeometry args={[0.36, 2.4, 0.03]} /><meshStandardMaterial map={wood('#F4EBDD', [0.3, 2])} /></mesh>
            </group>
          ))}
        </group>
      </group>
      {Array.from({ length: 6 }).map((_, k) => (
        <mesh key={k} position={[4 + k * 1.8, 2.2, -16 - (k % 2) * 3]} castShadow><coneGeometry args={[0.6, 4.4, 20]} /><meshStandardMaterial color="#2F5D3A" roughness={0.9} /></mesh>
      ))}
      <Tree x={-4} z={-14} s={1.4} seed={seed + 11} />
      <PropView prop={{ type: 'house', x: 10, z: -22, scale: 1.3, color: '#E9D8B8' }} night={night} />
    </group>
  );
};

const Sea: React.FC<{ night: boolean; stormy: boolean }> = ({ night, stormy }) => {
  const frame = useCurrentFrame();
  const geo = useMemo(() => new THREE.PlaneGeometry(140, 140, 140, 140), []);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const amp = stormy ? 2.2 : 1;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, (Math.sin(x * 0.35 + frame * 0.08) * 0.16 + Math.cos(y * 0.4 + frame * 0.06) * 0.14 + Math.sin((x + y) * 1.3 + frame * 0.15) * 0.03) * amp);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return (
    <group>
      <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]} receiveShadow>
        <meshPhysicalMaterial color={night ? '#16325C' : stormy ? '#2E4A5E' : '#2A78AE'} roughness={0.12} metalness={0.15} clearcoat={1} clearcoatRoughness={0.1} />
      </mesh>
      <mesh position={[0, -0.15, 1]} receiveShadow castShadow><boxGeometry args={[14, 0.3, 4]} /><meshStandardMaterial map={wood('#8A5A35', [6, 2])} /></mesh>
      {[-6, -3, 0, 3, 6].map((px) => <mesh key={px} position={[px, -0.6, 3]} castShadow><cylinderGeometry args={[0.12, 0.14, 1.6, 12]} /><meshStandardMaterial map={wood('#5E3D26', [0.3, 1])} /></mesh>)}
    </group>
  );
};

const Trench: React.FC<{ seed: number; night: boolean; wet: boolean }> = ({ seed, night, wet }) => {
  const r = rng(seed);
  const mud = night ? '#3A2E24' : '#6B5238';
  const wall = dirt(night ? '#4A3A2C' : '#7A5E40', [6, 2]);
  return (
    <group>
      <Ground map={dirt(mud, [20, 20])} wet={wet} />
      <mesh position={[-3.2, 1.2, -1]} receiveShadow castShadow><boxGeometry args={[1.2, 2.4, 14]} /><meshStandardMaterial map={wall} roughness={1} /></mesh>
      <mesh position={[3.2, 1.2, -1]} receiveShadow castShadow><boxGeometry args={[1.2, 2.4, 14]} /><meshStandardMaterial map={wall} roughness={1} /></mesh>
      <mesh position={[0, 1.3, -4.2]} receiveShadow castShadow><boxGeometry args={[8, 2.6, 1]} /><meshStandardMaterial map={wall} roughness={1} /></mesh>
      {Array.from({ length: 22 }).map((_, k) => (
        <mesh key={k} position={[-3.6 + (k % 11) * 0.72, 2.75 + Math.floor(k / 11) * 0.3, -3.9]} rotation={[Math.PI / 2, 0, Math.PI / 2 + (r() - 0.5) * 0.2]} castShadow>
          <capsuleGeometry args={[0.15, 0.4, 6, 14]} /><meshStandardMaterial color={k % 3 ? '#B79E72' : '#A68C60'} roughness={1} />
        </mesh>
      ))}
      {Array.from({ length: 12 }).map((_, k) => <mesh key={k} position={[0, 0.05, 2 - k * 0.55]} receiveShadow castShadow><boxGeometry args={[2.4, 0.06, 0.4]} /><meshStandardMaterial map={wood('#8B6A45', [1, 0.2])} /></mesh>)}
      {Array.from({ length: 8 }).map((_, k) => [-2.55, 2.55].map((x) => <mesh key={`${k}${x}`} position={[x, 1.1, 2 - k * 1.6]} castShadow><cylinderGeometry args={[0.07, 0.08, 2.2, 10]} /><meshStandardMaterial map={wood('#5A4330', [0.2, 1])} /></mesh>))}
      {Array.from({ length: 6 }).map((_, k) => (
        <group key={k} position={[-3 + k * 1.2, 3.3, -4.4]}>
          <Box p={[0, 0.35, 0]} s={[0.06, 0.7, 0.06]} c="#3A3026" />
          {[0, 1, 2].map((j) => <mesh key={j} position={[0.2 + j * 0.25, 0.45, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.16, 0.012, 6, 16]} /><meshStandardMaterial color="#2A2A2A" metalness={0.6} roughness={0.5} /></mesh>)}
        </group>
      ))}
      {night && <pointLight position={[1.8, 2.2, 0]} color="#FFB060" intensity={12} distance={7} decay={1.6} castShadow />}
      {night && <mesh position={[1.8, 2, 0]}><sphereGeometry args={[0.1, 12, 12]} /><meshBasicMaterial color={new THREE.Color('#FFC070').multiplyScalar(4)} toneMapped={false} /></mesh>}
    </group>
  );
};

// Jagged lightning bolt, visible for a few frames at each strike (HDR so it blooms).
export const Lightning: React.FC<{ visible: boolean; seed: number }> = ({ visible, seed }) => {
  const geo = useMemo(() => {
    const r = rng(seed);
    const pts: THREE.Vector3[] = [];
    let x = (r() - 0.5) * 16; let y = 26;
    while (y > 2) { pts.push(new THREE.Vector3(x, y, -30)); x += (r() - 0.5) * 3; y -= 1.5 + r() * 2; }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [seed]);
  if (!visible) return null;
  return (
    <line>
      <primitive object={geo} attach="geometry" />
      <lineBasicMaterial color={new THREE.Color('#E8EEFF').multiplyScalar(8)} toneMapped={false} fog={false} />
    </line>
  );
};

export const SetView: React.FC<{ set: SetName; time: TimeOfDay; weather: Weather; seed: number; flash: number }> = ({ set: rawSet, time: rawTime, weather, seed, flash }) => {
  // unknown values fall back instead of crashing (validate.mjs reports them)
  const time: TimeOfDay = rawTime in TIME ? rawTime : 'day';
  const set: SetName = ['street', 'market', 'interior', 'field', 'sea', 'sky', 'vault', 'trench'].includes(rawSet) ? rawSet : 'street';
  const indoor = set === 'interior' || set === 'vault';
  const night = time === 'night';
  const wet = weather === 'rain' || weather === 'storm';
  const L = lightFor(time, weather);
  return (
    <group>
      <Sky time={time} weather={weather} />
      <fog attach="fog" args={[L.fog, L.fogNear, L.fogFar]} />
      <hemisphereLight args={[L.hemiSky, L.hemiGround, indoor && night ? 0.25 : L.hemi + flash * 2]} />
      <ambientLight intensity={indoor && night ? 0.05 : L.amb} />
      <directionalLight
        position={[L.sunPos[0] * 0.5, Math.max(4, L.sunPos[1] * 0.6), -L.sunPos[2] * 0.3 + 6]}
        color={L.sun}
        intensity={(indoor && night ? 0.15 : L.sunI) + flash * 6}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-far={80}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={4}
      />
      {/* low back light at sunset/dusk: rim light + long shadows toward camera */}
      {(time === 'sunset' || time === 'dusk') && !indoor && <directionalLight position={[L.sunPos[0] * 0.3, 3, -20]} color={L.sun} intensity={1.4} />}
      {set !== 'interior' && set !== 'vault' && <Clouds seed={seed} time={time} weather={weather} y={set === 'sky' ? 0 : 13} count={set === 'sky' ? 14 : 8} spread={set === 'sky' ? 40 : 34} />}
      {set === 'street' && <Street seed={seed} night={night} wet={wet} />}
      {set === 'market' && <Street seed={seed} night={night} wet={wet} market />}
      {set === 'interior' && <Interior night={night} />}
      {set === 'vault' && <Interior night={night} vault />}
      {set === 'field' && <Field seed={seed} night={night} wet={wet} />}
      {set === 'sea' && <Sea night={night} stormy={weather === 'storm'} />}
      {set === 'sky' && <Clouds seed={seed + 99} time={time} weather={weather} y={-6} count={18} spread={30} />}
      {set === 'trench' && <Trench seed={seed} night={night} wet={wet} />}
    </group>
  );
};
