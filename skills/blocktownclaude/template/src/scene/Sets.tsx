import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import type { SetName, TimeOfDay } from '../lib/types';
import { Awning, Box, PropView } from './Props';
import { rng, textTexture } from './util3d';

// ---------- light + sky presets (palette measured from the reference reels) ----------
export const TIME = {
  day:   { top: '#5BA8F0', bottom: '#DCEFFF', hemiSky: '#CFE8FF', hemiGround: '#C9A77A', hemi: 1.15, sun: '#FFF1D6', sunI: 2.4, fog: '#CFE3F5', amb: 0.25 },
  dusk:  { top: '#3B2B6E', bottom: '#F29C6B', hemiSky: '#9C84D8', hemiGround: '#6E4A3A', hemi: 0.9, sun: '#FFB07A', sunI: 1.8, fog: '#B98AA8', amb: 0.2 },
  night: { top: '#0B1230', bottom: '#2B3A70', hemiSky: '#3A4C8F', hemiGround: '#1B1A2A', hemi: 0.55, sun: '#9DB4FF', sunI: 0.6, fog: '#1D2850', amb: 0.12 },
} as const;

const Sky: React.FC<{ time: TimeOfDay }> = ({ time }) => {
  const t = TIME[time];
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { top: { value: new THREE.Color(t.top) }, bottom: { value: new THREE.Color(t.bottom) } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.25,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, h),1.0); }',
      }),
    [t.top, t.bottom],
  );
  return (
    <group>
      <mesh material={mat}><sphereGeometry args={[80, 32, 16]} /></mesh>
      {/* sun / moon: HDR color (>1) so bloom turns it into a soft glow */}
      <mesh position={time === 'day' ? [-22, 30, -55] : [14, 14, -50]}>
        <sphereGeometry args={[time === 'day' ? 3 : 2.4, 24, 24]} />
        <meshBasicMaterial color={new THREE.Color(time === 'night' ? '#F4F1E0' : time === 'dusk' ? '#FFC98A' : '#FFF6DA').multiplyScalar(time === 'day' ? 2.2 : 3)} toneMapped={false} fog={false} />
      </mesh>
    </group>
  );
};

const Clouds: React.FC<{ seed: number; time: TimeOfDay; y?: number; count?: number; spread?: number }> = ({ seed, time, y = 12, count = 7, spread = 30 }) => {
  const frame = useCurrentFrame();
  const r = rng(seed);
  const col = time === 'day' ? '#FFFFFF' : time === 'dusk' ? '#F7C3B5' : '#55628F';
  return (
    <group>
      {Array.from({ length: count }).map((_, i) => {
        const x = (r() - 0.5) * spread + frame * 0.004;
        const z = -20 - r() * 25;
        const yy = y + r() * 6;
        const s = 1.5 + r() * 2;
        return (
          <group key={i} position={[x, yy, z]} scale={s}>
            {[[-1, 0, 0, 1], [0, 0.4, 0, 1.3], [1.1, 0.1, 0, 1], [0.3, -0.2, 0.4, 0.9]].map(([cx, cy, cz, cs], j) => (
              <mesh key={j} position={[cx, cy, cz]}><sphereGeometry args={[cs, 12, 10]} /><meshStandardMaterial color={col} roughness={1} emissive={col} emissiveIntensity={0.25} /></mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};

const Ground: React.FC<{ color: string; size?: number }> = ({ color, size = 120 }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
    <planeGeometry args={[size, size]} />
    <meshStandardMaterial color={color} roughness={0.95} />
  </mesh>
);

// ---------- block buildings ----------
const PALETTE = ['#E9B872', '#E07A5F', '#81B29A', '#F2CC8F', '#9DB4C0', '#C9ADA7', '#F4A261', '#8AB6D6', '#E5989B'];
const Building: React.FC<{ x: number; z: number; w: number; h: number; color: string; night: boolean; sign?: string; awning?: [string, string] }> = ({ x, z, w, h, color, night, sign, awning }) => {
  const rows = Math.max(1, Math.floor((h - 1.4) / 1.1));
  const cols = Math.max(1, Math.floor(w / 1.1));
  const win = night ? '#FFD27A' : '#BFD9EE';
  return (
    <group position={[x, 0, z]}>
      <Box p={[0, h / 2, 0]} s={[w, h, 2]} c={color} />
      <Box p={[0, h + 0.08, 0]} s={[w + 0.15, 0.16, 2.1]} c="#F4F1EA" />
      {Array.from({ length: rows }).map((_, r) =>
        Array.from({ length: cols }).map((__, c) => (
          <Box key={`${r}-${c}`} p={[-w / 2 + (c + 0.5) * (w / cols), 2.1 + r * 1.1, 1.01]} s={[0.5, 0.65, 0.04]} c={win} e={night ? '#FFB347' : undefined} ei={night ? ((r + c) % 3 === 0 ? 0.2 : 2.6) : 0} />
        )),
      )}
      <Box p={[0, 0.65, 1.01]} s={[Math.min(1.6, w * 0.5), 1.3, 0.05]} c="#5A3A2A" />
      {awning && <Awning p={[0, 1.65, 1.35]} w={w * 0.95} a={awning[0]} b={awning[1]} />}
      {sign && (
        <mesh position={[0, 2.35, 1.06]}>
          <planeGeometry args={[Math.min(w * 0.85, 2.6), 0.45]} />
          <meshStandardMaterial map={textTexture(sign, { bg: '#1F4E3D', fg: '#F6E7B0', w: 512, h: 96, border: '#C9A14A' })} />
        </mesh>
      )}
    </group>
  );
};

const Street: React.FC<{ seed: number; night: boolean; market?: boolean }> = ({ seed, night, market }) => {
  const r = rng(seed);
  const shops = ['BAKERY', 'MARKET', 'BANK', 'TOYS', 'CAFE', 'BOOKS', 'FRUIT'];
  let x = -11;
  const bs: React.ReactNode[] = [];
  let i = 0;
  while (x < 11) {
    const w = 2.6 + r() * 1.6;
    const h = 3.4 + r() * 3.8;
    bs.push(
      <Building key={i} x={x + w / 2} z={-6} w={w} h={h} color={PALETTE[Math.floor(r() * PALETTE.length)]} night={night}
        sign={r() > 0.4 ? shops[Math.floor(r() * shops.length)] : undefined}
        awning={r() > 0.35 ? (r() > 0.5 ? ['#D7263D', '#F6F1E7'] : ['#2A9D8F', '#F6F1E7']) : undefined} />,
    );
    x += w + 0.05;
    i++;
  }
  return (
    <group>
      <Ground color={night ? '#4A4F63' : '#D9CDBB'} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 6]} receiveShadow><planeGeometry args={[120, 7]} /><meshStandardMaterial color={night ? '#2E3142' : '#6F6A78'} /></mesh>
      <Box p={[0, 0.06, 2.6]} s={[120, 0.12, 0.3]} c="#BDB3A3" />
      {bs}
      <PropView prop={{ type: 'lamp', x: -3.6, z: -3.6 }} night={night} />
      <PropView prop={{ type: 'lamp', x: 3.8, z: -3.6 }} night={night} />
      <PropView prop={{ type: 'tree', x: -6, z: -4, scale: 0.8 }} night={night} />
      <PropView prop={{ type: 'tree', x: 6.4, z: -4.2, scale: 0.9 }} night={night} />
      {market && (
        <group>
          {[-3.2, 0, 3.2].map((sx, k) => (
            <group key={k} position={[sx, 0, -2.6]}>
              <Box p={[0, 0.5, 0]} s={[2.4, 1, 1]} c={k === 1 ? '#2A9D8F' : '#C0503A'} />
              {[-0.9, 0.9].map((px) => <Box key={px} p={[px, 1.5, -0.3]} s={[0.08, 2, 0.08]} c="#6B4A2B" />)}
              <Awning p={[0, 2.5, 0]} w={2.7} a={k === 1 ? '#F4A261' : '#D7263D'} b="#F6F1E7" />
              {Array.from({ length: 6 }).map((_, f) => (
                <mesh key={f} position={[-0.9 + f * 0.36, 1.12, 0.1]}><sphereGeometry args={[0.15, 10, 10]} /><meshStandardMaterial color={['#E63946', '#F4A261', '#90BE6D', '#F9C74F'][(f + k) % 4]} /></mesh>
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
  return (
    <group>
      <Ground color={vault ? '#D8D2C4' : '#9A6A42'} size={30} />
      <Box p={[0, 3, -3.2]} s={[16, 6, 0.2]} c={vault ? '#E9E4D8' : '#B7835A'} />
      <Box p={[-6, 3, 0]} s={[0.2, 6, 10]} c={vault ? '#E1DBCC' : '#A8754E'} />
      <Box p={[6, 3, 0]} s={[0.2, 6, 10]} c={vault ? '#E1DBCC' : '#A8754E'} />
      <Box p={[0, 6, 0]} s={[16, 0.2, 10]} c={vault ? '#CFC8B8' : '#7A5236'} />
      {[-4, -1.3, 1.3, 4].map((bx) => <Box key={bx} p={[bx, 5.8, 0]} s={[0.35, 0.35, 10]} c="#5E3D26" />)}
      <Box p={[0, 0.5, -3.05]} s={[16, 1, 0.1]} c={vault ? '#BDB6A6' : '#6E4A30'} />
      {!vault && (
        <group>
          <Box p={[2.4, 3.2, -3.05]} s={[2.4, 1.8, 0.06]} c={night ? '#2B3A70' : '#BFE3FF'} e={night ? '#2B3A70' : '#BFE3FF'} ei={0.8} />
          <Box p={[2.4, 3.2, -3.0]} s={[0.08, 1.8, 0.06]} c="#5A3A2A" />
          <Box p={[2.4, 3.2, -3.0]} s={[2.4, 0.08, 0.06]} c="#5A3A2A" />
          <Box p={[-3.2, 2.6, -2.9]} s={[2.2, 0.1, 0.5]} c="#6B4A2B" />
          <Box p={[-3.2, 1.6, -2.9]} s={[2.2, 0.1, 0.5]} c="#6B4A2B" />
          {[-4, -3.5, -3, -2.6].map((bx, k) => <Box key={k} p={[bx, 2.95, -2.9]} s={[0.25, 0.6, 0.35]} c={['#C0392B', '#2E86AB', '#F4A261', '#4F9D4A'][k]} />)}
          <mesh position={[-0.4, 4, -3.05]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.45, 0.45, 0.08, 24]} /><meshStandardMaterial color="#F4F1EA" /></mesh>
          <Box p={[-0.4, 4.1, -3.0]} s={[0.04, 0.3, 0.02]} c="#222" r={[0, 0, frame / 30]} />
        </group>
      )}
      {vault && (
        <group position={[0, 2.6, -3.05]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[2.2, 2.2, 0.3, 40]} /><meshStandardMaterial color="#B8BCC4" metalness={0.8} roughness={0.3} /></mesh>
          <mesh rotation={[0, 0, 0]} position={[0, 0, 0.2]}><torusGeometry args={[2.2, 0.15, 12, 48]} /><meshStandardMaterial color="#E0B23A" metalness={0.8} roughness={0.25} /></mesh>
          <mesh position={[0, 0, 0.25]}><torusGeometry args={[0.7, 0.08, 10, 32]} /><meshStandardMaterial color="#E0B23A" metalness={0.8} roughness={0.25} /></mesh>
        </group>
      )}
      <group position={[0, 5.2, 0]}>
        <Box p={[0, 0.4, 0]} s={[0.04, 0.8, 0.04]} c="#222" />
        <mesh><coneGeometry args={[0.6, 0.5, 20, 1, true]} /><meshStandardMaterial color="#2F6B4F" side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, -0.2, 0]}><sphereGeometry args={[0.18, 12, 12]} /><meshBasicMaterial color="#FFE6A8" /></mesh>
        <pointLight position={[0, -0.4, 0]} color="#FFC071" intensity={night ? 34 : 30} distance={night ? 11 : 16} decay={1.6} castShadow />
        <pointLight position={[0, -2, 4]} color="#FFD9A8" intensity={night ? 5 : 10} distance={14} decay={1.5} />
      </group>
    </group>
  );
};

const Field: React.FC<{ seed: number; night: boolean }> = ({ seed, night }) => {
  const frame = useCurrentFrame();
  const r = rng(seed);
  return (
    <group>
      <Ground color={night ? '#3B3226' : '#B98B5E'} />
      {Array.from({ length: 7 }).map((_, row) => (
        <group key={row} position={[0, 0, -3 - row * 1.3]}>
          <Box p={[0, 0.08, 0]} s={[22, 0.16, 0.6]} c={night ? '#4A3A2A' : '#8A5A35'} />
          {Array.from({ length: 22 }).map((__, k) => (
            <mesh key={k} position={[-10.5 + k + r() * 0.2, 0.35, 0]} castShadow><icosahedronGeometry args={[0.32, 0]} /><meshStandardMaterial color={night ? '#2F5A35' : '#5E9F4A'} flatShading /></mesh>
          ))}
        </group>
      ))}
      <PropView prop={{ type: 'fence', x: 0, z: -2.2 }} night={night} />
      <group position={[-7, 0, -18]}>
        <Box p={[0, 3, 0]} s={[2, 6, 2]} c="#E6D3B3" />
        <mesh position={[0, 6.6, 0]} castShadow><coneGeometry args={[1.6, 1.4, 4]} /><meshStandardMaterial color="#8C4A32" /></mesh>
        <group position={[0, 5, 1.1]} rotation={[0, 0, frame / 40]}>
          {[0, 1, 2, 3].map((k) => <Box key={k} p={[0, 0, 0]} s={[0.35, 6, 0.06]} c="#F4EBDD" r={[0, 0, (k * Math.PI) / 4]} />)}
        </group>
      </group>
      {Array.from({ length: 6 }).map((_, k) => (
        <mesh key={k} position={[4 + k * 1.8, 2.2, -16 - (k % 2) * 3]}><coneGeometry args={[0.6, 4.4, 8]} /><meshStandardMaterial color="#2F5D3A" /></mesh>
      ))}
      <PropView prop={{ type: 'house', x: 10, z: -22, scale: 1.3, color: '#E9D8B8' }} night={night} />
    </group>
  );
};

const Sea: React.FC<{ night: boolean }> = ({ night }) => {
  const frame = useCurrentFrame();
  const geo = useMemo(() => new THREE.PlaneGeometry(140, 140, 70, 70), []);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, Math.sin(x * 0.35 + frame * 0.08) * 0.18 + Math.cos(y * 0.4 + frame * 0.06) * 0.15);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return (
    <group>
      <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]} receiveShadow>
        <meshStandardMaterial color={night ? '#1C3A66' : '#2C7FB8'} roughness={0.25} metalness={0.1} flatShading />
      </mesh>
      {/* a dock to stand on */}
      <Box p={[0, -0.15, 1]} s={[14, 0.3, 4]} c="#8A5A35" />
    </group>
  );
};

const Trench: React.FC<{ seed: number; night: boolean }> = ({ seed, night }) => {
  const r = rng(seed);
  const mud = night ? '#3A2E24' : '#6B5238';
  return (
    <group>
      <Ground color={mud} />
      {/* dug walls left/right + back parapet with sandbags */}
      <Box p={[-3.2, 1.2, -1]} s={[1.2, 2.4, 14]} c={night ? '#4A3A2C' : '#7A5E40'} />
      <Box p={[3.2, 1.2, -1]} s={[1.2, 2.4, 14]} c={night ? '#4A3A2C' : '#7A5E40'} />
      <Box p={[0, 1.3, -4.2]} s={[8, 2.6, 1]} c={night ? '#443528' : '#715639'} />
      {Array.from({ length: 22 }).map((_, k) => (
        <mesh key={k} position={[-3.6 + (k % 11) * 0.72, 2.7 + Math.floor(k / 11) * 0.32, -3.9]} rotation={[0, 0, (r() - 0.5) * 0.2]} castShadow>
          <boxGeometry args={[0.7, 0.3, 0.45]} /><meshStandardMaterial color={k % 3 ? '#B79E72' : '#A68C60'} roughness={1} />
        </mesh>
      ))}
      {/* duckboards */}
      {Array.from({ length: 12 }).map((_, k) => <Box key={k} p={[0, 0.05, 2 - k * 0.55]} s={[2.4, 0.06, 0.4]} c="#8B6A45" />)}
      {/* wooden revetment posts */}
      {Array.from({ length: 8 }).map((_, k) => [-2.55, 2.55].map((x) => <Box key={`${k}${x}`} p={[x, 1.1, 2 - k * 1.6]} s={[0.14, 2.2, 0.14]} c="#5A4330" />))}
      {/* barbed wire posts on the parapet */}
      {Array.from({ length: 6 }).map((_, k) => (
        <group key={k} position={[-3 + k * 1.2, 3.3, -4.4]}>
          <Box p={[0, 0.35, 0]} s={[0.06, 0.7, 0.06]} c="#3A3026" />
          <mesh position={[0.6, 0.45, 0]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.18, 0.012, 4, 10]} /><meshStandardMaterial color="#2A2A2A" /></mesh>
        </group>
      ))}
      {night && <pointLight position={[1.8, 2.2, 0]} color="#FFB060" intensity={12} distance={7} decay={1.6} />}
      {night && <mesh position={[1.8, 2, 0]}><sphereGeometry args={[0.1, 10, 10]} /><meshBasicMaterial color={new THREE.Color('#FFC070').multiplyScalar(4)} toneMapped={false} /></mesh>}
    </group>
  );
};

export const SetView: React.FC<{ set: SetName; time: TimeOfDay; seed: number }> = ({ set: rawSet, time: rawTime, seed }) => {
  // unknown values fall back instead of crashing (validate.mjs reports them)
  const time: TimeOfDay = rawTime in TIME ? rawTime : 'day';
  const set: SetName = ['street', 'market', 'interior', 'field', 'sea', 'sky', 'vault', 'trench'].includes(rawSet) ? rawSet : 'street';
  const indoor = set === 'interior' || set === 'vault';
  const night = time === 'night';
  const t = TIME[time];
  return (
    <group>
      <Sky time={time} />
      <fog attach="fog" args={[t.fog, 18, 75]} />
      <hemisphereLight args={[t.hemiSky, t.hemiGround, indoor && night ? 0.25 : t.hemi]} />
      <ambientLight intensity={indoor && night ? 0.05 : t.amb} />
      <directionalLight
        position={time === 'dusk' ? [-10, 6, 4] : [6, 12, 8]}
        color={t.sun}
        intensity={indoor && night ? 0.15 : t.sunI}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-bias={-0.0005}
      />
      {set !== 'interior' && set !== 'vault' && <Clouds seed={seed} time={time} y={set === 'sky' ? 0 : 12} count={set === 'sky' ? 14 : 7} spread={set === 'sky' ? 40 : 30} />}
      {set === 'street' && <Street seed={seed} night={night} />}
      {set === 'market' && <Street seed={seed} night={night} market />}
      {set === 'interior' && <Interior night={night} />}
      {set === 'vault' && <Interior night={night} vault />}
      {set === 'field' && <Field seed={seed} night={night} />}
      {set === 'sea' && <Sea night={night} />}
      {set === 'sky' && <Clouds seed={seed + 99} time={time} y={-6} count={18} spread={30} />}
      {set === 'trench' && <Trench seed={seed} night={night} />}
    </group>
  );
};
