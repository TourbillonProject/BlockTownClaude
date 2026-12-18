import { Bloom, DepthOfField, EffectComposer, GodRays, N8AO, Vignette } from '@react-three/postprocessing';
import React, { useMemo, useState } from 'react';
import { useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import type { Particles as ParticleKind, TimeOfDay } from '../lib/types';
import { rng } from './util3d';

// Cinematic 3D finish: AO in creases, sun shafts (god rays) through clouds/trees/buildings when the
// sun is up, HDR bloom on every light, shallow depth of field, soft vignette. Characters stay
// flat 2D cutouts - they are drawn below the bloom threshold so they never glow.
export const CinematicFx: React.FC<{ focus: THREE.Vector3; camPos: THREE.Vector3; bloom: number; dof: boolean; ao: boolean; sun?: [number, number, number]; sunColor?: string }> = ({ focus, camPos, bloom, dof, ao, sun, sunColor = '#FFE2B0' }) => {
  const dist = camPos.distanceTo(focus);
  const [sunMesh, setSunMesh] = useState<THREE.Mesh | null>(null);
  return (
    <>
      {sun && (
        <mesh ref={setSunMesh} position={new THREE.Vector3(...sun).normalize().multiplyScalar(80)}>
          <sphereGeometry args={[4.5, 24, 24]} />
          <meshBasicMaterial color={new THREE.Color(sunColor).multiplyScalar(1.6)} transparent opacity={0.9} toneMapped={false} fog={false} />
        </mesh>
      )}
      <EffectComposer multisampling={4} enableNormalPass={false}>
        {ao ? <N8AO halfRes aoRadius={1.2} distanceFalloff={1} intensity={2.2} quality="medium" /> : <></>}
        {sun && sunMesh ? <GodRays sun={sunMesh} samples={60} density={0.94} decay={0.93} weight={0.5} exposure={0.45} clampMax={1} blur /> : <></>}
        <Bloom mipmapBlur intensity={bloom} luminanceThreshold={0.92} luminanceSmoothing={0.12} radius={0.75} />
        {dof ? <DepthOfField focusDistance={0} focalLength={0.02} bokehScale={dist < 4 ? 4.5 : 3} target={focus} /> : <></>}
        <Vignette offset={0.3} darkness={0.45} />
      </EffectComposer>
    </>
  );
};

let dotTex: THREE.CanvasTexture | null = null;
function dot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

const PARTICLE = {
  dust: { color: '#FFE7B8', size: 0.06, count: 160, rise: 0.002, sway: 0.004, glow: 1.1 },
  embers: { color: '#FF9A3C', size: 0.08, count: 140, rise: 0.02, sway: 0.01, glow: 3.0 },
  fireflies: { color: '#D8FF8A', size: 0.1, count: 60, rise: 0.0, sway: 0.012, glow: 3.0 },
  snow: { color: '#FFFFFF', size: 0.08, count: 260, rise: -0.015, sway: 0.006, glow: 1.0 },
  ash: { color: '#B9B3AA', size: 0.07, count: 180, rise: -0.006, sway: 0.008, glow: 0.9 },
} as const;

// Deterministic drifting particles around the subject (pure function of the frame).
export const Particles: React.FC<{ kind: ParticleKind; center: THREE.Vector3; seed: number }> = ({ kind, center, seed }) => {
  const frame = useCurrentFrame();
  const cfg = kind === 'none' ? null : PARTICLE[kind];
  const base = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: cfg?.count ?? 0 }, () => [(r() - 0.5) * 12, r() * 7, -6 + r() * 6.5, r() * 6.28] as const);
  }, [cfg, seed]);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  if (!cfg) return null;
  const pos = new Float32Array(base.length * 3);
  base.forEach(([x, y, z, ph], i) => {
    const yy = (((y + frame * cfg.rise) % 7) + 7) % 7;
    pos[i * 3] = center.x + x + Math.sin(frame * 0.03 + ph) * cfg.sway * 40;
    pos[i * 3 + 1] = yy;
    pos[i * 3 + 2] = center.z + z + Math.cos(frame * 0.025 + ph) * cfg.sway * 30;
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const col = new THREE.Color(cfg.color).multiplyScalar(cfg.glow);
  return (
    <points geometry={geo}>
      <pointsMaterial map={dot()} color={col} size={cfg.size} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
};

export const defaultParticles = (time: TimeOfDay, set: string): ParticleKind =>
  set === 'trench' ? 'ash' : time === 'sunset' ? 'dust' : time === 'night' ? (set === 'field' ? 'fireflies' : 'embers') : time === 'dusk' ? 'dust' : set === 'interior' || set === 'vault' ? 'dust' : 'none';

// Rain: thin bright streaks falling fast and slanted, around the subject. Deterministic per frame.
export const Rain: React.FC<{ center: THREE.Vector3; heavy: boolean }> = ({ center, heavy }) => {
  const frame = useCurrentFrame();
  const base = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: heavy ? 900 : 550 }, () => [(r() - 0.5) * 14, r() * 9, -7 + r() * 9, 0.25 + r() * 0.25] as const);
  }, [heavy]);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  const pos = new Float32Array(base.length * 6);
  base.forEach(([x, y, z, len], i) => {
    const yy = (((y - frame * 0.42) % 9) + 9) % 9;
    const xx = center.x + x + yy * 0.08;
    pos.set([xx, yy, center.z + z, xx - len * 0.08, yy + len, center.z + z], i * 6);
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color="#C9D6EA" transparent opacity={heavy ? 0.55 : 0.4} depthWrite={false} />
    </lineSegments>
  );
};
