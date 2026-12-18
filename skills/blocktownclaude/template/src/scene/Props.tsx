import { useThree } from '@react-three/fiber';
import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import type { Prop } from '../lib/types';
import { drawItem } from './drawCharacter';
import { stripeTexture, textTexture } from './util3d';

const Std: React.FC<{ color: string; emissive?: string; ei?: number; rough?: number; metal?: number }> = ({ color, emissive, ei, rough = 0.75, metal = 0 }) => (
  <meshStandardMaterial color={color} emissive={emissive ?? '#000'} emissiveIntensity={ei ?? 0} roughness={rough} metalness={metal} />
);

export const Box: React.FC<{ p: [number, number, number]; s: [number, number, number]; c: string; r?: [number, number, number]; e?: string; ei?: number }> = ({ p, s, c, r, e, ei }) => (
  <mesh position={p} rotation={r ?? [0, 0, 0]} castShadow receiveShadow>
    <boxGeometry args={s} />
    <Std color={c} emissive={e} ei={ei} />
  </mesh>
);

const ItemBillboard: React.FC<{ item: Prop['item']; size: number; spin?: boolean }> = ({ item, size, spin }) => {
  const frame = useCurrentFrame();
  const { camera } = useThree();
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d')!;
    drawItem(ctx, item ?? 'coin', 128, 128, 1.7);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [item]);
  const ang = Math.atan2(camera.position.x, camera.position.z);
  return (
    <mesh rotation={[0, ang + (spin ? Math.sin(frame / 8) * 0.5 : 0), 0]} position={[0, Math.sin(frame / 10) * 0.05, 0]}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={tex} transparent alphaTest={0.05} toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
  );
};

export const PropView: React.FC<{ prop: Prop; night: boolean }> = ({ prop, night }) => {
  const frame = useCurrentFrame();
  const x = prop.x ?? 0;
  const y = prop.y ?? 0;
  const z = prop.z ?? -1;
  const s = prop.scale ?? 1;
  const col = prop.color;
  let body: React.ReactNode = null;
  switch (prop.type) {
    case 'sign': {
      const tex = textTexture(prop.text ?? 'SIGN', { bg: col ?? '#F6EBD0', fg: '#2B2118', border: '#6B4A2B' });
      body = (
        <group>
          <Box p={[-0.9, 0.6, 0]} s={[0.08, 1.2, 0.08]} c="#6B4A2B" />
          <Box p={[0.9, 0.6, 0]} s={[0.08, 1.2, 0.08]} c="#6B4A2B" />
          <mesh position={[0, 1.25, 0.05]}><planeGeometry args={[2, 1]} /><meshStandardMaterial map={tex} roughness={0.9} /></mesh>
          <Box p={[0, 1.25, 0]} s={[2.06, 1.06, 0.06]} c="#6B4A2B" />
        </group>
      );
      break;
    }
    case 'screen': {
      const tex = textTexture(prop.text ?? '$0.00', { bg: col ?? '#14532D', fg: '#FFFFFF', border: '#0B2E19' });
      body = (
        <group>
          <Box p={[0, 0.5, 0]} s={[0.15, 1, 0.15]} c="#333" />
          <Box p={[0, 1.4, -0.06]} s={[1.9, 1.05, 0.1]} c="#222" />
          <mesh position={[0, 1.4, 0.0]}><planeGeometry args={[1.75, 0.92]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
        </group>
      );
      break;
    }
    case 'calendar': {
      const tex = textTexture(prop.text ?? '1', { bg: '#FFFDF5', fg: '#B3261E', w: 256, h: 300, font: 'Georgia, serif' });
      body = (
        <group position={[0, 1.6, 0]}>
          <Box p={[0, 0.62, 0]} s={[1.1, 0.25, 0.08]} c="#B3261E" />
          <mesh><planeGeometry args={[1.0, 1.15]} /><meshStandardMaterial map={tex} /></mesh>
        </group>
      );
      break;
    }
    case 'crate':
      body = <Box p={[0, 0.4, 0]} s={[0.8, 0.8, 0.8]} c={col ?? '#B5834A'} />;
      break;
    case 'barrel':
      body = (<mesh position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.38, 0.38, 1, 16]} /><Std color={col ?? '#8B5A2B'} /></mesh>);
      break;
    case 'coinPile':
      body = (
        <group>
          <mesh position={[0, 0.35, 0]} castShadow><coneGeometry args={[1, 0.7, 24]} /><Std color="#F2C230" metal={0.6} rough={0.35} /></mesh>
          {Array.from({ length: 9 }).map((_, i) => (
            <mesh key={i} position={[Math.cos(i * 2.3) * 1.1, 0.04, Math.sin(i * 2.3) * 1.1]} rotation={[-Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.12, 0.12, 0.04, 12]} /><Std color="#F2C230" metal={0.6} rough={0.35} />
            </mesh>
          ))}
        </group>
      );
      break;
    case 'lamp':
      body = (
        <group>
          <Box p={[0, 1.4, 0]} s={[0.1, 2.8, 0.1]} c="#2D2D33" />
          <mesh position={[0, 2.9, 0]}><sphereGeometry args={[0.22, 16, 16]} /><meshStandardMaterial color="#FFE3A3" emissive="#FFC766" emissiveIntensity={night ? 6 : 1.2} /></mesh>
          {night && <pointLight position={[0, 2.7, 0.3]} color="#FFB85C" intensity={14} distance={7} decay={2} />}
        </group>
      );
      break;
    case 'tree':
      body = (
        <group>
          <mesh position={[0, 0.6, 0]} castShadow><cylinderGeometry args={[0.12, 0.16, 1.2, 8]} /><Std color="#6B4A2B" /></mesh>
          <mesh position={[0, 1.75, 0]} castShadow><icosahedronGeometry args={[0.85, 1]} /><Std color={col ?? '#4F9D4A'} /></mesh>
        </group>
      );
      break;
    case 'table':
      body = (
        <group>
          <Box p={[0, 0.85, 0]} s={[2.4, 0.12, 1.1]} c={col ?? '#8B5A2B'} />
          <Box p={[0, 0.42, 0.45]} s={[2.3, 0.84, 0.08]} c={col ?? '#7A4E25'} />
        </group>
      );
      break;
    case 'pedestal':
      body = (
        <group>
          <mesh position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.32, 0.45, 1, 20]} /><Std color="#E0B23A" metal={0.7} rough={0.3} /></mesh>
          <Box p={[0, 1.1, 0]} s={[0.9, 0.22, 0.9]} c="#B3202E" />
        </group>
      );
      break;
    case 'house':
      body = (
        <group>
          <Box p={[0, 1.2, 0]} s={[3, 2.4, 2.4]} c={col ?? '#7FA7CF'} />
          <mesh position={[0, 2.9, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[2.3, 1.2, 4]} /><Std color="#6B3A2E" /></mesh>
          <Box p={[0, 0.7, 1.22]} s={[0.7, 1.4, 0.05]} c="#B3261E" />
          <Box p={[-0.95, 1.5, 1.22]} s={[0.6, 0.6, 0.05]} c="#FFF4C4" e="#FFD27A" ei={night ? 2 : 0} />
          <Box p={[0.95, 1.5, 1.22]} s={[0.6, 0.6, 0.05]} c="#FFF4C4" e="#FFD27A" ei={night ? 2 : 0} />
        </group>
      );
      break;
    case 'fence':
      body = (
        <group>
          {Array.from({ length: 9 }).map((_, i) => <Box key={i} p={[-4 + i, 0.5, 0]} s={[0.12, 1, 0.12]} c="#6B4A2B" />)}
          <Box p={[0, 0.75, 0]} s={[8.2, 0.1, 0.06]} c="#7A5532" />
          <Box p={[0, 0.4, 0]} s={[8.2, 0.1, 0.06]} c="#7A5532" />
        </group>
      );
      break;
    case 'ship':
      body = (
        <group>
          <Box p={[0, 1, 0]} s={[8, 2, 2.2]} c={col ?? '#1E1E24'} />
          <Box p={[0, 0.1, 0]} s={[8.02, 0.4, 2.22]} c="#B3261E" />
          <Box p={[0.5, 2.6, 0]} s={[3.5, 1.2, 1.8]} c="#F4F1EA" />
          <mesh position={[1.2, 3.8, 0]}><cylinderGeometry args={[0.35, 0.35, 1.6, 16]} /><Std color="#E0A83A" /></mesh>
          <mesh position={[-4.3, 1.1, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[1.1, 1.2, 4]} /><Std color={col ?? '#1E1E24'} /></mesh>
        </group>
      );
      break;
    case 'plane':
      body = (
        <group rotation={[0, 0, Math.sin(frame / 14) * 0.06]}>
          <mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.35, 3, 12]} /><Std color={col ?? '#2B3140'} metal={0.4} rough={0.4} /></mesh>
          <Box p={[-0.2, 0, 0]} s={[1.1, 0.06, 3.4]} c={col ?? '#2B3140'} />
          <Box p={[-1.2, 0.35, 0]} s={[0.5, 0.6, 0.05]} c={col ?? '#2B3140'} />
          <mesh position={[-1.6, 0, 0]}><sphereGeometry args={[0.14, 8, 8]} /><meshBasicMaterial color="#FF8A3D" /></mesh>
        </group>
      );
      break;
    case 'truck':
      body = (
        <group>
          <Box p={[0.9, 0.9, 0]} s={[2.4, 1.4, 1.4]} c={col ?? '#4F5B34'} />
          <Box p={[-0.8, 0.75, 0]} s={[1, 1.1, 1.3]} c={col ?? '#4F5B34'} />
          <Box p={[-0.8, 0.95, 0.66]} s={[0.6, 0.4, 0.02]} c="#9CC3D5" e="#FFD27A" ei={night ? 1.5 : 0} />
          {[-0.8, 0.4, 1.5].map((wx) => [0.7, -0.7].map((wz) => (
            <mesh key={`${wx}${wz}`} position={[wx, 0.3, wz]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.3, 0.3, 0.2, 14]} /><Std color="#1A1A1A" /></mesh>
          )))}
        </group>
      );
      break;
    case 'tank':
      // big riveted industrial tank / silo
      body = (
        <group>
          <mesh position={[0, 2.5, 0]} castShadow receiveShadow><cylinderGeometry args={[2.1, 2.1, 5, 32]} /><Std color={col ?? '#7A5A3A'} rough={0.6} metal={0.2} /></mesh>
          <mesh position={[0, 5.2, 0]} castShadow><coneGeometry args={[2.15, 0.6, 32]} /><Std color={col ?? '#7A5A3A'} rough={0.6} metal={0.2} /></mesh>
          {[0.8, 1.8, 2.8, 3.8, 4.7].map((yy) => (
            <mesh key={yy} position={[0, yy, 0]}><torusGeometry args={[2.12, 0.05, 6, 40]} /><Std color="#4A3622" /></mesh>
          ))}
          {Array.from({ length: 8 }).map((_, k) => <Box key={k} p={[2.18, 0.4 + k * 0.6, 0.3]} s={[0.06, 0.06, 0.5]} c="#3A3A40" />)}
          <Box p={[2.18, 2.5, 0.05]} s={[0.05, 5, 0.05]} c="#3A3A40" />
          <Box p={[2.18, 2.5, 0.55]} s={[0.05, 5, 0.05]} c="#3A3A40" />
        </group>
      );
      break;
    case 'wave': {
      // a curling wall of liquid that surges forward (water by default; set color for molasses, mud, lava...)
      const c = new THREE.Color(col ?? '#2F7FC1');
      const light = c.clone().offsetHSL(0, -0.05, 0.16).getStyle();
      const dark = c.getStyle();
      const surge = Math.min(1, frame / 40);
      body = (
        <group position={[0, 0, surge * 0.8]}>
          <mesh position={[0, 1.3, -0.8]} castShadow><boxGeometry args={[7, 2.6, 2]} /><Std color={dark} rough={0.2} metal={0.15} /></mesh>
          <mesh position={[0, 0.7, 0.55]} rotation={[0.55, 0, 0]} castShadow><boxGeometry args={[7, 0.5, 2.2]} /><Std color={dark} rough={0.2} metal={0.15} /></mesh>
          <mesh position={[0, 2.55, -0.1]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[1, 1, 7, 28]} /><Std color={light} rough={0.2} metal={0.1} /></mesh>
          {Array.from({ length: 9 }).map((_, k) => (
            <mesh key={k} position={[-3.2 + k * 0.8, 3.45 + Math.sin(frame / 5 + k) * 0.1, 0.1]}>
              <sphereGeometry args={[0.32 + (k % 3) * 0.08, 10, 10]} /><Std color={light} rough={0.3} />
            </mesh>
          ))}
        </group>
      );
      break;
    }
    case 'fire': {
      const f = (k: number) => 1 + Math.sin(frame * 0.9 + k * 1.7) * 0.15;
      body = (
        <group>
          {[[0, 1, '#FF6A1A'], [0.35, 0.75, '#FFB020'], [-0.3, 0.7, '#FF8A1A'], [0.05, 0.5, '#FFE27A']].map(([fx, fs, fc], k) => (
            <mesh key={k} position={[fx as number, (fs as number) * f(k) * 0.9, 0.05 * k]} scale={[1, f(k), 1]}>
              <coneGeometry args={[(fs as number) * 0.55, (fs as number) * 1.8, 8]} /><meshBasicMaterial color={fc as string} toneMapped={false} transparent opacity={0.92} />
            </mesh>
          ))}
          <pointLight position={[0, 1.2, 0.6]} color="#FF8A2A" intensity={18 * f(9)} distance={8} decay={1.6} />
        </group>
      );
      break;
    }
    case 'crowd':
      // distant townsfolk: simple 3D peg people, deterministic colors
      body = (
        <group>
          {Array.from({ length: 12 }).map((_, k) => {
            const cx = -2.4 + (k % 6) * 0.95 + (k > 5 ? 0.45 : 0);
            const cz = k > 5 ? -0.9 : 0;
            const bob = Math.abs(Math.sin(frame / 6 + k)) * 0.06;
            return (
              <group key={k} position={[cx, bob, cz]}>
                <mesh position={[0, 0.55, 0]} castShadow><cylinderGeometry args={[0.2, 0.24, 0.8, 10]} /><Std color={['#C0503A', '#2A9D8F', '#E9C46A', '#3D5A80', '#8E6C8A', '#F4A261'][k % 6]} /></mesh>
                <mesh position={[0, 1.2, 0]} castShadow><sphereGeometry args={[0.3, 14, 12]} /><Std color="#F4F1EA" /></mesh>
              </group>
            );
          })}
        </group>
      );
      break;
    case 'car': {
      // 1910s open-top touring car, side-on along x. Give riders the same z as the car to seat them
      // (body hides their legs, seat backs sit behind them).
      const c = col ?? '#24324A';
      const roll = frame * 0.12;
      body = (
        <group>
          <Box p={[0.1, 0.72, 0]} s={[3.2, 0.55, 1.5]} c={c} />
          <Box p={[0.1, 0.3, 0]} s={[3.1, 0.5, 1.46]} c="#15151A" /> {/* chassis skirt: hides riders' legs */}
          <Box p={[1.95, 0.7, 0]} s={[0.9, 0.5, 1.1]} c={c} />
          <Box p={[2.42, 0.72, 0]} s={[0.06, 0.46, 0.9]} c="#C9A14A" />
          <Box p={[-0.7, 1.1, -0.5]} s={[0.9, 0.55, 0.3]} c="#8B2E2E" />
          <Box p={[0.6, 1.05, -0.5]} s={[0.6, 0.45, 0.3]} c="#8B2E2E" />
          <Box p={[1.15, 1.35, 0]} s={[0.04, 0.6, 1.3]} c="#BFD9EE" />
          <Box p={[0.1, 0.42, 0.78]} s={[4.2, 0.08, 0.12]} c="#15151A" />
          <Box p={[0.1, 0.42, -0.78]} s={[4.2, 0.08, 0.12]} c="#15151A" />
          {[-1.15, 1.65].map((wx) => [0.82, -0.82].map((wz) => (
            <group key={`${wx}${wz}`} position={[wx, 0.42, wz]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh castShadow><cylinderGeometry args={[0.42, 0.42, 0.14, 20]} /><Std color="#15151A" /></mesh>
              <mesh rotation={[0, roll, 0]} position={[0, wz > 0 ? 0.08 : -0.08, 0]}><boxGeometry args={[0.7, 0.02, 0.06]} /><Std color="#D9C9A3" /></mesh>
              <mesh rotation={[0, roll + Math.PI / 2, 0]} position={[0, wz > 0 ? 0.08 : -0.08, 0]}><boxGeometry args={[0.7, 0.02, 0.06]} /><Std color="#D9C9A3" /></mesh>
            </group>
          )))}
          <mesh position={[2.5, 0.85, 0.45]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.12, 0.1, 12]} /><meshStandardMaterial color="#FFF2C4" emissive="#FFE08A" emissiveIntensity={night ? 2 : 0.3} /></mesh>
          {prop.text && (
            <mesh position={[-1.52, 0.72, 0.4]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.7, 0.2]} /><meshBasicMaterial map={textTexture(prop.text, { bg: '#F4F1EA', fg: '#111', w: 384, h: 110, border: '#111' })} /></mesh>
          )}
        </group>
      );
      break;
    }
    case 'cannon':
      // WWI field gun: wheels, shield, barrel (recoils + muzzle flash when spin is true)
      {
        const kick = prop.spin ? Math.max(0, 1 - (frame % 45) / 8) : 0;
        body = (
          <group>
            {[0.7, -0.7].map((wz) => (
              <mesh key={wz} position={[0, 0.6, wz]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.6, 0.6, 0.12, 18]} /><Std color="#4B3A28" /></mesh>
            ))}
            <Box p={[0.1, 1.0, 0]} s={[0.12, 1.1, 1.5]} c={col ?? '#4F5B34'} />
            <mesh position={[0.9 - kick * 0.25, 1.05, 0]} rotation={[0, 0, Math.PI / 2 - 0.12]} castShadow><cylinderGeometry args={[0.11, 0.14, 2.2, 14]} /><Std color={col ?? '#4F5B34'} metal={0.4} rough={0.5} /></mesh>
            <Box p={[-1, 0.45, 0]} s={[1.8, 0.14, 0.18]} c="#3E3122" r={[0, 0, 0.25]} />
            {kick > 0.3 && <mesh position={[2.1, 1.2, 0]}><sphereGeometry args={[0.35 * kick, 12, 12]} /><meshBasicMaterial color={new THREE.Color('#FFB347').multiplyScalar(5)} toneMapped={false} /></mesh>}
          </group>
        );
      }
      break;
    case 'biplane': {
      const prop2 = frame * 1.4;
      body = (
        <group rotation={[0, 0, Math.sin(frame / 16) * 0.05]}>
          <mesh rotation={[0, 0, -Math.PI / 2]} castShadow><cylinderGeometry args={[0.22, 0.12, 2.6, 12]} /><Std color={col ?? '#9C7A3C'} /></mesh>
          <Box p={[0.2, 0.42, 0]} s={[0.7, 0.05, 3.8]} c={col ?? '#B08A44'} />
          <Box p={[0.25, -0.2, 0]} s={[0.7, 0.05, 3.6]} c={col ?? '#B08A44'} />
          {[-1.4, 1.4].map((wz) => <Box key={wz} p={[0.2, 0.1, wz]} s={[0.04, 0.62, 0.04]} c="#3A2E22" />)}
          <Box p={[-1.15, 0.2, 0]} s={[0.4, 0.45, 0.04]} c={col ?? '#9C7A3C'} />
          <Box p={[-1.15, 0.02, 0]} s={[0.4, 0.04, 1.1]} c={col ?? '#9C7A3C'} />
          <mesh position={[0.5, 0.12, 1.2]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.28, 20]} /><meshBasicMaterial color="#C0392B" /></mesh>
          <Box p={[1.35, 0, 0]} s={[0.05, 1.1, 0.1]} c="#2A2018" r={[prop2, 0, 0]} />
        </group>
      );
      break;
    }
    case 'tubes':
      // row of glowing vacuum tubes on a chassis (the macro insert from the best reference)
      body = (
        <group>
          <Box p={[0, 0.25, 0]} s={[2.6, 0.5, 1]} c="#2E2A26" />
          {[-0.9, -0.3, 0.3, 0.9].map((tx, k) => {
            const flick = 1 + Math.sin(frame * 0.7 + k * 2.1) * 0.08;
            return (
              <group key={k} position={[tx, 0.5, 0]}>
                <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.2, 0.22, 0.12, 18]} /><Std color="#1A1A1A" /></mesh>
                <mesh position={[0, 0.55, 0]}><cylinderGeometry args={[0.03, 0.03, 0.8, 8]} /><meshBasicMaterial color={new THREE.Color('#FF9A3C').multiplyScalar(4.5 * flick)} toneMapped={false} /></mesh>
                <mesh position={[0, 0.55, 0]}><capsuleGeometry args={[0.17, 0.75, 6, 16]} /><meshStandardMaterial color="#FFE2B0" transparent opacity={0.22} roughness={0.05} metalness={0.3} /></mesh>
              </group>
            );
          })}
          <pointLight position={[0, 1.2, 0.6]} color="#FF9A3C" intensity={10} distance={6} decay={1.6} />
        </group>
      );
      break;
    case 'sandbags':
      body = (
        <group>
          {Array.from({ length: 9 }).map((_, k) => (
            <mesh key={k} position={[-1.2 + (k % 5) * 0.6 + (k > 4 ? 0.3 : 0), 0.15 + (k > 4 ? 0.28 : 0), 0]} castShadow>
              <boxGeometry args={[0.58, 0.28, 0.42]} /><Std color={k % 2 ? '#B79E72' : '#A68C60'} rough={1} />
            </mesh>
          ))}
        </group>
      );
      break;
    case 'bigItem':
      body = <group position={[0, 1.4, 0]}><ItemBillboard item={prop.item} size={1.8} spin={prop.spin} /></group>;
      break;
  }
  return <group position={[x, y, z]} rotation={[0, ((prop.rotation ?? 0) * Math.PI) / 180, 0]} scale={[s, s * (prop.scaleY ?? 1), s]}>{body}</group>;
};

export const Awning: React.FC<{ p: [number, number, number]; w: number; a: string; b: string }> = ({ p, w, a, b }) => {
  const tex = stripeTexture(a, b, 10);
  return (
    <mesh position={p} rotation={[0.5, 0, 0]} castShadow>
      <boxGeometry args={[w, 0.06, 1.1]} />
      <meshStandardMaterial map={tex} roughness={0.9} />
    </mesh>
  );
};
