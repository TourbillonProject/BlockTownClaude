// 1910 Gräf & Stift Double Phaeton - the car Archduke Franz Ferdinand rode in at Sarajevo
// (Heeresgeschichtliches Museum, Vienna). Built from reference photos:
//  - near-black dark-green body, long hood that slopes down to a rounded nose (no brass grille)
//  - two large headlamps on the front fenders, plate low on the front
//  - wooden artillery wheels (12 spokes), pale tyres in 1914 photos, two spares on the side
//  - long running board, swept front fenders, raked framed windscreen, right-hand steering
//  - black tufted leather seats in two rows, canvas top folded at the back
// Faces +x. Right side (driver, RHD) is +z, i.e. the side the camera normally sees.
// One fixed design, so the car is identical in every shot (continuity).
import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { textTexture } from './util3d';

export const CAR_BODY = '#1B2420';
const TRIM = '#B8944A';
const LEATHER = '#16181A';
const TYRE = '#E6DDC8';

// Points of interest for the camera (`camera.target: "prop:0:plate"` etc.), in car space.
export const CAR_ANCHORS: Record<string, [number, number, number]> = {
  plate: [2.66, 0.6, 0],
  headlamp: [2.3, 1.18, 0.5],
  wheel: [1.55, 0.46, 0.8],
  driver: [0.45, 1.45, 0.25],
  rear: [-0.95, 1.45, 0],
  hood: [1.7, 1.2, 0],
  windscreen: [1.0, 1.6, 0],
  flag: [2.05, 1.7, -0.55],
};

function extrude(points: [number, number][], depth: number, bevel = 0.03) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}
function arcBand(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, tail?: [number, number][]) {
  const pts: [number, number][] = [];
  const n = 28;
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]); }
  if (tail) pts.push(...tail);
  for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + Math.cos(a) * r0, cy + Math.sin(a) * r0]); }
  return pts;
}

const Wheel: React.FC<{ x: number; z: number; spin: number; spare?: boolean }> = ({ x, z, spin, spare }) => {
  const side = z > 0 ? 1 : -1;
  return (
    <group position={[x, 0.46, z]}>
      <group rotation={[Math.PI / 2, 0, 0]}>
        <mesh castShadow rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.39, 0.075, 16, 48]} /><meshStandardMaterial color={spare ? '#2A2A2C' : TYRE} roughness={0.85} /></mesh>
        <mesh><cylinderGeometry args={[0.315, 0.315, 0.07, 40, 1, true]} /><meshStandardMaterial color="#121414" roughness={0.6} side={THREE.DoubleSide} /></mesh>
        <group rotation={[0, spin, 0]}>
          {Array.from({ length: 12 }).map((_, k) => (
            <mesh key={k} rotation={[0, (k * Math.PI) / 6, 0]} position={[0, 0, 0]} castShadow>
              <boxGeometry args={[0.6, 0.045, 0.05]} />
              <meshStandardMaterial color="#1A1D1C" roughness={0.5} />
            </mesh>
          ))}
        </group>
        <mesh position={[0, side * 0.04, 0]}><cylinderGeometry args={[0.1, 0.11, 0.1, 24]} /><meshStandardMaterial color="#1A1D1C" roughness={0.4} metalness={0.4} /></mesh>
        <mesh position={[0, side * 0.1, 0]}><cylinderGeometry args={[0.055, 0.07, 0.06, 20]} /><meshStandardMaterial color={TRIM} roughness={0.3} metalness={0.9} /></mesh>
      </group>
    </group>
  );
};

export const TouringCar: React.FC<{ night: boolean; plate?: string; color?: string; travelled?: number }> = ({ night, plate, color, travelled = 0 }) => {
  const frame = useCurrentFrame();
  const body = color ?? CAR_BODY;
  // wheels roll exactly as far as the car moved (no spinning while parked)
  const spin = -travelled / 0.46;
  const bump = travelled ? Math.sin(travelled * 9) * 0.008 : 0;
  const geo = useMemo(() => {
    // side profiles (x forward, y up)
    const tub = extrude([[-2.05, 0.62], [0.95, 0.62], [0.95, 1.02], [0.72, 1.02], [0.62, 1.14], [0.1, 1.14], [0.02, 1.26], [-1.75, 1.26], [-2.0, 1.16], [-2.12, 0.92]], 1.36, 0.04);
    const cowl = extrude([[0.92, 0.62], [1.12, 0.62], [1.12, 1.3], [0.98, 1.36], [0.92, 1.3]], 1.2, 0.04);
    const hood = extrude([[1.1, 0.66], [2.38, 0.66], [2.5, 0.8], [2.5, 0.98], [2.38, 1.08], [1.1, 1.27]], 0.92, 0.07);
    const frontFender = extrude(arcBand(1.55, 0.46, 0.5, 0.56, 0.05, Math.PI - 0.12), 0.3, 0.02);
    const rearFender = extrude(arcBand(-1.35, 0.46, 0.5, 0.56, 0.12, Math.PI - 0.05), 0.3, 0.02);
    return { tub, cowl, hood, frontFender, rearFender };
  }, []);
  const paint = <meshPhysicalMaterial color={body} roughness={0.32} metalness={0.25} clearcoat={1} clearcoatRoughness={0.12} />;
  const brass = <meshStandardMaterial color={TRIM} roughness={0.28} metalness={0.95} />;
  const leather = <meshPhysicalMaterial color={LEATHER} roughness={0.45} clearcoat={0.4} />;
  const plateTex = plate ? textTexture(plate, { bg: '#F4F1EA', fg: '#111', w: 512, h: 140, border: '#111' }) : null;
  return (
    <group>
      <group position={[0, bump, 0]}>
      {/* frame rails */}
      {[0.5, -0.5].map((z) => <mesh key={z} position={[0.2, 0.56, z]} castShadow><boxGeometry args={[4.4, 0.1, 0.08]} /><meshStandardMaterial color="#101212" /></mesh>)}
      <mesh geometry={geo.tub} castShadow receiveShadow>{paint}</mesh>
      <mesh geometry={geo.cowl} castShadow>{paint}</mesh>
      <mesh geometry={geo.hood} castShadow>{paint}</mesh>
      {/* hood centre hinge + louvres on both sides */}
      <mesh position={[1.8, 1.19, 0]} rotation={[0, 0, -0.07]}><boxGeometry args={[1.35, 0.02, 0.03]} />{brass}</mesh>
      {[0.47, -0.47].map((z) => Array.from({ length: 9 }).map((_, k) => (
        <mesh key={`${z}${k}`} position={[1.35 + k * 0.1, 0.92, z * 1.02]}><boxGeometry args={[0.035, 0.22, 0.012]} /><meshStandardMaterial color="#0A0D0C" /></mesh>
      )))}
      {/* maker badge on the nose */}
      <mesh position={[2.56, 0.9, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[0.07, 24]} />{brass}</mesh>
      {/* body mouldings + door */}
      {[0.69, -0.69].map((z) => (
        <group key={z}>
          <mesh position={[-0.55, 1.12, z * 1.01]}><boxGeometry args={[2.9, 0.025, 0.02]} />{brass}</mesh>
          <mesh position={[-0.7, 0.86, z * 1.01]}><boxGeometry args={[0.02, 0.44, 0.012]} /><meshStandardMaterial color="#0A0D0C" /></mesh>
          <mesh position={[-0.35, 0.86, z * 1.01]}><boxGeometry args={[0.02, 0.44, 0.012]} /><meshStandardMaterial color="#0A0D0C" /></mesh>
          <mesh position={[-0.42, 0.98, z * 1.02]}><boxGeometry args={[0.1, 0.025, 0.03]} />{brass}</mesh>
        </group>
      ))}
      {/* fenders + running boards + toolbox */}
      {[0.82, -0.82].map((z) => (
        <group key={z}>
          <mesh geometry={geo.frontFender} position={[0, 0, z]} castShadow>{paint}</mesh>
          <mesh geometry={geo.rearFender} position={[0, 0, z]} castShadow>{paint}</mesh>
          <mesh position={[-0.35, 0.52, z]} castShadow receiveShadow><boxGeometry args={[1.9, 0.04, 0.32]} /><meshStandardMaterial color="#1E1E1E" roughness={0.9} /></mesh>
          {Array.from({ length: 6 }).map((_, k) => <mesh key={k} position={[-1.15 + k * 0.32, 0.545, z]}><boxGeometry args={[0.02, 0.01, 0.3]} />{brass}</mesh>)}
        </group>
      ))}
      <mesh position={[-0.95, 0.66, -0.84]} castShadow><boxGeometry args={[0.5, 0.22, 0.24]} /><meshStandardMaterial color="#141616" roughness={0.6} /></mesh>
      {/* two spare tyres on the left running board, against the front seat */}
      {[0.0, 0.0].map((_, k) => (
        <group key={k} position={[0.55, 0.98, -0.82 - k * 0.12]}>
          <mesh castShadow><torusGeometry args={[0.38, 0.075, 14, 40]} /><meshStandardMaterial color="#232526" roughness={0.9} /></mesh>
        </group>
      ))}
      {/* seats: tufted black leather, front bench and high rear bench */}
      {[[0.35, 0.62, 1.0], [-0.95, 0.95, 1.12]].map(([sx, w, top], k) => (
        <group key={k} position={[sx, 0, 0]}>
          <mesh position={[0, top - 0.04, 0]} castShadow><boxGeometry args={[w, 0.12, 1.16]} />{leather}</mesh>
          <mesh position={[-w / 2 + 0.06, top + 0.3, 0]} rotation={[0, 0, 0.12]} castShadow><boxGeometry args={[0.14, 0.62, 1.18]} />{leather}</mesh>
          {Array.from({ length: 10 }).map((__, j) => (
            <mesh key={j} position={[-w / 2 + 0.14, top + 0.12 + (j % 2) * 0.2, -0.48 + Math.floor(j / 2) * 0.24]}><sphereGeometry args={[0.018, 8, 8]} /><meshStandardMaterial color="#000" /></mesh>
          ))}
        </group>
      ))}
      {/* raked windscreen in a brass frame + side stays */}
      <group position={[1.02, 1.35, 0]} rotation={[0, 0, 0.16]}>
        <mesh position={[0, 0.3, 0]}><boxGeometry args={[0.02, 0.56, 1.14]} /><meshPhysicalMaterial color="#D8ECF6" roughness={0.03} transparent opacity={0.28} clearcoat={1} /></mesh>
        <mesh position={[0, 0.59, 0]}><boxGeometry args={[0.04, 0.035, 1.2]} />{brass}</mesh>
        <mesh position={[0, 0.3, 0]}><boxGeometry args={[0.04, 0.025, 1.2]} />{brass}</mesh>
        {[0.6, -0.6].map((z) => <mesh key={z} position={[0, 0.3, z]}><boxGeometry args={[0.04, 0.62, 0.035]} />{brass}</mesh>)}
      </group>
      {/* steering column + wheel on the right (RHD) */}
      <mesh position={[0.72, 1.2, 0.32]} rotation={[0, 0, -0.75]}><cylinderGeometry args={[0.025, 0.025, 0.55, 10]} /><meshStandardMaterial color="#1A1A1A" metalness={0.5} /></mesh>
      <mesh position={[0.56, 1.4, 0.32]} rotation={[0, Math.PI / 2, -0.75]}><torusGeometry args={[0.19, 0.02, 10, 32]} /><meshStandardMaterial color="#3A2416" roughness={0.45} /></mesh>
      {/* folded canvas top + its bows */}
      <mesh position={[-2.02, 1.34, 0]} rotation={[Math.PI / 2, 0, 0.25]} castShadow><capsuleGeometry args={[0.15, 1.05, 8, 20]} /><meshStandardMaterial color="#2B2A24" roughness={0.95} /></mesh>
      {[0.62, -0.62].map((z) => <mesh key={z} position={[-1.85, 1.25, z]} rotation={[0, 0, -0.5]}><boxGeometry args={[0.35, 0.03, 0.03]} />{brass}</mesh>)}
      {/* big headlamps on stalks + side lamps by the windscreen */}
      {[0.5, -0.5].map((z) => (
        <group key={z} position={[2.3, 1.18, z]}>
          <mesh position={[-0.02, -0.25, 0]}><cylinderGeometry args={[0.025, 0.025, 0.35, 8]} />{brass}</mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.15, 0.13, 0.24, 28]} /><meshStandardMaterial color="#121414" roughness={0.35} metalness={0.6} /></mesh>
          <mesh position={[0.125, 0, 0]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.14, 0.018, 10, 32]} />{brass}</mesh>
          <mesh position={[0.122, 0, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[0.13, 28]} /><meshBasicMaterial color={new THREE.Color('#FFF1C8').multiplyScalar(night ? 4.5 : 1.15)} toneMapped={false} /></mesh>
        </group>
      ))}
      {[0.64, -0.64].map((z) => (
        <mesh key={z} position={[0.98, 1.25, z]}><boxGeometry args={[0.1, 0.14, 0.1]} /><meshStandardMaterial color="#121414" metalness={0.5} roughness={0.4} /></mesh>
      ))}
      {night && <spotLight position={[2.5, 1.15, 0]} target-position={[9, 0, 0]} angle={0.42} penumbra={0.6} intensity={30} distance={16} color="#FFE2A8" />}
      {/* Habsburg standard on the left front fender */}
      <group position={[2.05, 1.05, -0.55]}>
        <mesh position={[0, 0.32, 0]}><cylinderGeometry args={[0.012, 0.012, 0.64, 8]} />{brass}</mesh>
        <mesh position={[-0.14, 0.55, 0]} rotation={[0, Math.sin(frame * 0.3) * 0.35, 0]}><planeGeometry args={[0.28, 0.18, 4, 1]} /><meshStandardMaterial color="#E8C547" side={THREE.DoubleSide} /></mesh>
        <mesh position={[-0.14, 0.505, 0.002]} rotation={[0, Math.sin(frame * 0.3) * 0.35, 0]}><planeGeometry args={[0.28, 0.06]} /><meshStandardMaterial color="#111" side={THREE.DoubleSide} /></mesh>
      </group>
      {/* number plate: front, low under the radiator nose; also on the rear */}
      {plateTex && (
        <>
          <mesh position={[2.62, 0.6, 0]}><boxGeometry args={[0.03, 0.18, 0.56]} /><meshStandardMaterial color="#111" /></mesh>
          <mesh position={[2.64, 0.6, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.52, 0.15]} /><meshBasicMaterial map={plateTex} /></mesh>
          <mesh position={[2.52, 0.6, 0]}><boxGeometry args={[0.2, 0.04, 0.04]} /><meshStandardMaterial color="#111" /></mesh>
          <mesh position={[-2.17, 0.78, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.5, 0.14]} /><meshBasicMaterial map={plateTex} /></mesh>
        </>
      )}
      </group>
      <Wheel x={-1.35} z={0.82} spin={spin} /><Wheel x={1.55} z={0.82} spin={spin} />
      <Wheel x={-1.35} z={-0.82} spin={spin} /><Wheel x={1.55} z={-0.82} spin={spin} />
    </group>
  );
};
