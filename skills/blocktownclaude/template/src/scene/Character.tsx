import { useThree } from '@react-three/fiber';
import React, { useEffect, useMemo, useRef } from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import type { Actor, CastMember, SetName, TimeOfDay } from '../lib/types';
import { CH, CW, drawCharacter } from './drawCharacter';

// Billboard cutout: a flat 2D drawing standing inside the 3D set, always turned
// toward the camera around the Y axis (so it never tilts), with a blob shadow.
export const PLANE_H = 2.0; // world units for a height-1 character

// Cutouts are unlit (flat 2D look) so we tint them to sit in the scene's light.
const TINT: Record<TimeOfDay, string> = { day: '#FFFFFF', sunset: '#FFE6D2', dusk: '#FFEDE3', night: '#E4E8FF' };
// indoors the dominant light is the warm lamp, whatever the time
const tintFor = (time: TimeOfDay, set?: SetName) => (set === 'interior' || set === 'vault' ? (time === 'night' ? '#FFE6CF' : '#FFF4EA') : TINT[time] ?? '#FFFFFF');

export const Character: React.FC<{ actor: Actor; cast: CastMember; sceneFrame: number; seed: number; time?: TimeOfDay; set?: SetName; floating?: boolean; seat?: { y: number; z: number } }> = ({ actor, cast, sceneFrame, seed, time = 'day', set, floating, seat }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera } = useThree();
  const group = useRef<THREE.Group>(null);

  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = CW;
    c.height = CH;
    return c;
  }, []);
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [canvas]);

  // deterministic per-frame drawing state
  const talking = actor.talking ?? false;
  const mouthOpen = talking ? Math.max(0, Math.sin((frame + seed * 7) * 0.9) * 0.5 + Math.sin((frame + seed) * 2.1) * 0.5) : 0;
  const blink = (frame + seed * 23) % 96 < 4;
  const state = {
    expression: actor.expression ?? 'neutral',
    pose: actor.pose ?? 'idle',
    item: actor.item ?? 'none',
    mouthOpen,
    blink,
    facing: actor.facing ?? 1,
  } as const;
  const key = JSON.stringify(state);
  const ctx = canvas.getContext('2d')!;
  drawCharacter(ctx, cast, state);
  texture.needsUpdate = true;
  useEffect(() => () => texture.dispose(), [texture]);
  void key;

  const h = cast.height ?? 1;
  const planeH = PLANE_H * h;
  const planeW = planeH * (CW / CH);
  const x = actor.x ?? 0;
  const z = actor.z ?? 0;

  // entrances
  const enter = actor.enter ?? 'none';
  const sp = spring({ frame: sceneFrame, fps, config: { damping: 12, mass: 0.6 } });
  let ox = 0;
  let oy = 0;
  let sc = 1;
  if (enter === 'pop') sc = sp;
  if (enter === 'slideLeft') ox = (1 - sp) * -4;
  if (enter === 'slideRight') ox = (1 - sp) * 4;
  if (enter === 'drop') oy = (1 - sp) * 4;
  // idle life: tiny breathing squash, optional hop
  const breathe = 1 + Math.sin((frame + seed * 13) / 9) * 0.012;
  if (actor.bounce) oy += Math.abs(Math.sin((frame + seed) / 4)) * 0.18;

  // cylindrical billboard
  const angle = Math.atan2(camera.position.x - (x + ox), camera.position.z - z);

  return (
    <group ref={group} position={[x + ox, oy + (seat?.y ?? 0), seat ? seat.z : z]}>
      {!floating && !seat && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <circleGeometry args={[planeW * 0.32, 24]} />
          <meshBasicMaterial color="#000" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      )}
      <mesh rotation={[0, angle, 0]} position={[0, (planeH / 2) * sc * breathe, 0]} scale={[sc, sc * breathe, sc]}>
        <planeGeometry args={[planeW, planeH]} />
        <meshBasicMaterial map={texture} color={tintFor(time, set)} transparent alphaTest={0.04} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};
