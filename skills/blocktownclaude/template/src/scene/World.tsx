import { useThree } from '@react-three/fiber';
import React, { useLayoutEffect } from 'react';
import * as THREE from 'three';
import type { Episode, Scene } from '../lib/types';
import { Character, PLANE_H } from './Character';
import { PropView } from './Props';
import { SetView } from './Sets';
import { clamp01, ease, rng } from './util3d';

const DIST = { wide: 8.5, medium: 5.2, close: 3.0, extreme: 1.8 } as const;

// Camera: always moving a little (the references never hold a dead-static frame).
function cameraFor(scene: Scene, ep: Episode, p: number, sceneFrame: number, seed: number) {
  const cam = scene.camera ?? {};
  const shot = cam.shot ?? 'medium';
  const move = cam.move ?? 'pushIn';
  const actors = scene.actors ?? [];
  const tgtActor = actors.find((a) => a.id === cam.target) ?? (shot === 'wide' ? undefined : actors[0]);
  let tx = 0;
  let tz = 0;
  let ty = 1.3;
  let propOnly = false;
  if (tgtActor) {
    const h = ep.cast[tgtActor.id]?.height ?? 1;
    tx = tgtActor.x ?? 0;
    tz = tgtActor.z ?? 0;
    // close-ups: aim below the face so the head sits in the upper half and captions land under the chin
    ty = shot === 'extreme' ? PLANE_H * h * 0.56 : shot === 'close' ? PLANE_H * h * 0.5 : PLANE_H * h * 0.45;
  } else if (actors.length > 0) {
    tx = actors.reduce((s, a) => s + (a.x ?? 0), 0) / actors.length;
    tz = actors.reduce((s, a) => s + (a.z ?? 0), 0) / actors.length;
  } else if (scene.props && scene.props.length > 0) {
    const pr = scene.props[0];
    tx = pr.x ?? 0;
    tz = pr.z ?? -1;
    ty = 1.2 * (pr.scale ?? 1);
    propOnly = true;
  }
  if (shot === 'wide') ty = Math.max(ty, 2.6); // subject sits low in frame, captions stay clear

  const r = rng(seed);
  let yaw = (r() - 0.5) * 0.5; // per-scene variety: ±14°
  let dist = DIST[shot];
  if (propOnly) dist *= 1.7 * Math.max(0.6, scene.props?.[0]?.scale ?? 1); // big objects need room
  let lift = shot === 'wide' ? 2.6 : shot === 'medium' ? 0.6 : 0.25;
  lift += cam.height ?? 0;
  const e = ease(clamp01(p));
  let px = 0;
  let tyOff = 0;
  switch (move) {
    case 'pushIn': dist *= 1.18 - 0.3 * e; break;
    case 'pullOut': dist *= 0.82 + 0.4 * e; break;
    case 'panLeft': px = 0.9 - 1.8 * e; break;
    case 'panRight': px = -0.9 + 1.8 * e; break;
    case 'orbit': yaw += -0.35 + 0.7 * e; break;
    case 'tiltUp': tyOff = -1.2 + 1.4 * e; lift -= 0.6 * (1 - e); break;
    case 'whip': { const w = clamp01(sceneFrame / 7); px = (1 - ease(w)) * 6; dist *= 1.05 - 0.08 * e; break; }
    case 'shake': dist *= 1.05 - 0.1 * e; break;
    default: dist *= 1.03 - 0.06 * e;
  }
  const pos = new THREE.Vector3(tx + px + Math.sin(yaw) * dist, ty + lift, tz + Math.cos(yaw) * dist);
  const look = new THREE.Vector3(tx + px * 0.85, ty + tyOff, tz);
  if (move === 'shake') {
    const k = Math.max(0, 1 - sceneFrame / 18) * 0.12;
    pos.x += Math.sin(sceneFrame * 2.7) * k;
    pos.y += Math.cos(sceneFrame * 3.1) * k;
  }
  return { pos, look, fov: shot === 'extreme' ? 34 : 40 };
}

const CameraRig: React.FC<{ pos: THREE.Vector3; look: THREE.Vector3; fov: number }> = ({ pos, look, fov }) => {
  const { camera } = useThree();
  useLayoutEffect(() => {
    camera.position.copy(pos);
    camera.lookAt(look);
    const pc = camera as THREE.PerspectiveCamera;
    if (pc.fov !== fov) { pc.fov = fov; pc.updateProjectionMatrix(); }
  });
  // also apply synchronously so billboards computed this render see the new position
  camera.position.copy(pos);
  camera.lookAt(look);
  return null;
};

export const World: React.FC<{ ep: Episode; sceneIndex: number; sceneFrame: number; sceneDuration: number }> = ({ ep, sceneIndex, sceneFrame, sceneDuration }) => {
  const scene = ep.scenes[sceneIndex];
  const seed = 1000 + sceneIndex * 37;
  const setSeed = 7 + scene.set.length * 13; // same set looks the same across scenes (continuity)
  const p = sceneFrame / Math.max(1, sceneDuration - 1);
  const cam = cameraFor(scene, ep, p, sceneFrame, seed);
  const time = scene.time ?? 'day';
  return (
    <>
      <CameraRig pos={cam.pos} look={cam.look} fov={cam.fov} />
      <SetView set={scene.set} time={time} seed={setSeed} />
      {(scene.props ?? []).map((pr, i) => <PropView key={i} prop={pr} night={time === 'night'} />)}
      {(scene.actors ?? []).map((a, i) =>
        ep.cast[a.id] ? <Character key={`${a.id}-${i}`} actor={a} cast={ep.cast[a.id]} sceneFrame={sceneFrame} seed={i * 11 + a.id.length} time={time} floating={scene.set === 'sky'} /> : null,
      )}
    </>
  );
};
