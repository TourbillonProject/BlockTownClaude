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
      // 1910s open-top touring car (Gräf & Stift style), side-on along x, nose toward +x.
      // Give riders the same z as the car to seat them: the tub hides their legs.
      const c = col ?? '#1F2A3C';
      const trim = '#C9A14A';
      const roll = -frame * 0.12;
      const paint = (rough = 0.28) => <meshPhysicalMaterial color={c} roughness={rough} metalness={0.35} clearcoat={1} clearcoatRoughness={0.08} />;
      const brass = <meshStandardMaterial color={trim} roughness={0.25} metalness={0.95} />;
      const wheel = (wx: number, wz: number) => (
        <group key={`${wx}${wz}`} position={[wx, 0.46, wz]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow><torusGeometry args={[0.4, 0.09, 14, 40]} /><meshStandardMaterial color="#141416" roughness={0.9} /></mesh>
          <mesh><torusGeometry args={[0.32, 0.025, 8, 40]} /><meshStandardMaterial color="#D9C9A3" roughness={0.5} /></mesh>
          <group rotation={[0, roll, 0]}>
            {Array.from({ length: 12 }).map((_, k) => (
              <mesh key={k} rotation={[0, (k * Math.PI) / 6, 0]}><boxGeometry args={[0.62, 0.03, 0.035]} /><meshStandardMaterial color="#D9C9A3" roughness={0.6} /></mesh>
            ))}
          </group>
          <mesh position={[0, wz > 0 ? 0.05 : -0.05, 0]}><cylinderGeometry args={[0.09, 0.09, 0.08, 20]} />{brass}</mesh>
        </group>
      );
      body = (
        <group>
          {/* chassis + skirt that hides riders' legs */}
          <mesh position={[0.1, 0.32, 0]} castShadow><boxGeometry args={[3.6, 0.2, 1.2]} /><meshStandardMaterial color="#141416" roughness={0.8} /></mesh>
          {/* tub body with rounded rear */}
          <mesh position={[-0.15, 0.78, 0]} castShadow receiveShadow><boxGeometry args={[2.5, 0.62, 1.42]} />{paint()}</mesh>
          <mesh position={[-1.4, 0.78, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.71, 0.71, 0.62, 32, 1, false, Math.PI, Math.PI]} />{paint()}</mesh>
          {/* beltline brass trim + door seam */}
          <mesh position={[-0.3, 1.1, 0.72]}><boxGeometry args={[2.9, 0.03, 0.02]} />{brass}</mesh>
          <mesh position={[-0.3, 1.1, -0.72]}><boxGeometry args={[2.9, 0.03, 0.02]} />{brass}</mesh>
          <mesh position={[-0.2, 0.78, 0.715]}><boxGeometry args={[0.02, 0.56, 0.01]} /><meshStandardMaterial color="#0C1018" /></mesh>
          <mesh position={[-0.05, 0.92, 0.73]}><boxGeometry args={[0.14, 0.03, 0.03]} />{brass}</mesh>
          {/* tufted leather seats */}
          {[-0.95, 0.35].map((sx, k) => (
            <group key={sx} position={[sx, 1.02, -0.05]}>
              <mesh castShadow><boxGeometry args={[k ? 0.6 : 0.85, 0.16, 1.2]} /><meshStandardMaterial color="#7A2B26" roughness={0.55} /></mesh>
              <mesh position={[-0.32, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><capsuleGeometry args={[0.1, 1.0, 6, 16]} /><meshStandardMaterial color="#7A2B26" roughness={0.55} /></mesh>
            </group>
          ))}
          {/* hood with louvres, radiator, cap */}
          <mesh position={[1.62, 0.86, 0]} castShadow><boxGeometry args={[1.05, 0.56, 1.0]} />{paint()}</mesh>
          <mesh position={[1.62, 1.14, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.5, 0.5, 1.05, 24, 1, false, 0, Math.PI]} />{paint()}</mesh>
          {Array.from({ length: 6 }).map((_, k) => <mesh key={k} position={[1.3 + k * 0.1, 0.86, 0.505]}><boxGeometry args={[0.03, 0.26, 0.01]} /><meshStandardMaterial color="#0C1018" /></mesh>)}
          <mesh position={[2.17, 0.92, 0]} castShadow><boxGeometry args={[0.08, 0.7, 0.9]} />{brass}</mesh>
          {Array.from({ length: 8 }).map((_, k) => <mesh key={k} position={[2.215, 0.92, -0.36 + k * 0.1]}><boxGeometry args={[0.01, 0.6, 0.03]} /><meshStandardMaterial color="#3A2E1A" metalness={0.6} /></mesh>)}
          <mesh position={[2.17, 1.33, 0]}><cylinderGeometry args={[0.06, 0.06, 0.1, 16]} />{brass}</mesh>
          {/* curved fenders, running board, spare tyre */}
          {[[-1.15, 1], [1.65, 1], [-1.15, -1], [1.65, -1]].map(([fx, sd]) => (
            <mesh key={`${fx}${sd}`} position={[fx, 0.5, sd * 0.82]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.55, 0.55, 0.3, 28, 1, true, -Math.PI / 2 - 1.1, 2.2]} /><meshPhysicalMaterial color={c} roughness={0.3} metalness={0.35} clearcoat={1} side={THREE.DoubleSide} /></mesh>
          ))}
          {[1, -1].map((sd) => <mesh key={sd} position={[0.25, 0.42, sd * 0.84]} castShadow><boxGeometry args={[2.2, 0.05, 0.3]} /><meshStandardMaterial color="#141416" roughness={0.9} /></mesh>)}
          <group position={[-2.08, 0.95, 0]} rotation={[0, 0, Math.PI / 2]}><mesh castShadow rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.36, 0.08, 12, 32]} /><meshStandardMaterial color="#141416" roughness={0.9} /></mesh></group>
          {/* windscreen in brass frame, steering wheel */}
          <mesh position={[1.06, 1.42, 0]} castShadow><boxGeometry args={[0.03, 0.55, 1.2]} /><meshPhysicalMaterial color="#CFE6F5" roughness={0.04} transmission={0} transparent opacity={0.35} clearcoat={1} /></mesh>
          {[[1.06, 1.7, 0, 0.03, 0.04, 1.24], [1.06, 1.42, 0.61, 0.03, 0.58, 0.03], [1.06, 1.42, -0.61, 0.03, 0.58, 0.03]].map(([x, y, z, w, h, d], k) => (
            <mesh key={k} position={[x, y, z]}><boxGeometry args={[w, h, d]} />{brass}</mesh>
          ))}
          <mesh position={[0.78, 1.32, 0.3]} rotation={[0, 0, -0.9]}><cylinderGeometry args={[0.02, 0.02, 0.5, 8]} /><meshStandardMaterial color="#222" /></mesh>
          <mesh position={[0.62, 1.52, 0.3]} rotation={[0, 0, Math.PI / 2 - 0.9]}><torusGeometry args={[0.16, 0.02, 8, 24]} /><meshStandardMaterial color="#3A2A1E" roughness={0.5} /></mesh>
          {/* folded canvas hood at the back */}
          <mesh position={[-1.85, 1.2, 0]} rotation={[Math.PI / 2, 0, 0.35]} castShadow><capsuleGeometry args={[0.16, 1.1, 6, 16]} /><meshStandardMaterial color="#2A2620" roughness={0.95} /></mesh>
          {/* brass headlamps (glow at night) + side lamp */}
          {[0.42, -0.42].map((lz) => (
            <group key={lz} position={[2.3, 1.12, lz]}>
              <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.13, 0.1, 0.18, 20]} />{brass}</mesh>
              <mesh position={[0.095, 0, 0]} rotation={[0, 0, Math.PI / 2]}><circleGeometry args={[0.11, 20]} /><meshBasicMaterial color={new THREE.Color('#FFF2C4').multiplyScalar(night ? 4 : 1.1)} toneMapped={false} side={THREE.DoubleSide} /></mesh>
            </group>
          ))}
          {night && <spotLight position={[2.5, 1.1, 0]} target-position={[8, 0, 0]} angle={0.45} penumbra={0.6} intensity={30} distance={14} color="#FFE2A8" castShadow={false} />}
          {wheel(-1.15, 0.82)}{wheel(1.65, 0.82)}{wheel(-1.15, -0.82)}{wheel(1.65, -0.82)}
          {/* flags of the Habsburg cortege */}
          {[1, -1].map((sd) => (
            <group key={sd} position={[2.1, 1.35, sd * 0.55]}>
              <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.01, 0.01, 0.4, 6]} />{brass}</mesh>
              <mesh position={[-0.11, 0.33, 0]} rotation={[0, Math.sin(frame * 0.3 + sd) * 0.3, 0]}><planeGeometry args={[0.22, 0.13]} /><meshStandardMaterial color={sd > 0 ? '#E8C547' : '#111'} side={THREE.DoubleSide} /></mesh>
            </group>
          ))}
          {prop.text && (
            <mesh position={[-2.08, 0.6, 0.0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.7, 0.2]} /><meshBasicMaterial map={textTexture(prop.text, { bg: '#F4F1EA', fg: '#111', w: 384, h: 110, border: '#111' })} side={THREE.DoubleSide} /></mesh>
          )}
          {prop.text && (
            <mesh position={[-1.6, 0.62, 0.721]}><planeGeometry args={[0.6, 0.17]} /><meshBasicMaterial map={textTexture(prop.text, { bg: '#F4F1EA', fg: '#111', w: 384, h: 110, border: '#111' })} /></mesh>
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
