import { useThree } from '@react-three/fiber';
import React, { useLayoutEffect } from 'react';
import * as THREE from 'three';
import type { Episode, Scene, TimeOfDay } from '../lib/types';
import { Character, PLANE_H } from './Character';
import { CAR_ANCHORS } from './Car';
import { CinematicFx, defaultParticles, Particles, Rain } from './Effects';
import { PropView } from './Props';
import { Lightning, lightFor, SetView } from './Sets';
import { strikeFrames } from '../lib/timing';
import { clamp01, ease, rng } from './util3d';

const DIST = { wide: 8.5, medium: 5.2, close: 3.0, extreme: 1.8 } as const;
// 9:16 frame, vertical fov 40 => visible half-width = dist * HALF_W (about ±1.07 units at medium)
const HALF_W = Math.tan((20 * Math.PI) / 180) * (9 / 16);
const HALF_H = Math.tan((20 * Math.PI) / 180);
// approximate [height, width] of each prop at scale 1 (for framing prop-only shots)
const PROP_SIZE: Record<string, [number, number]> = {
  sign: [1.8, 2.1], screen: [2, 1.9], calendar: [2.3, 1.1], crate: [0.8, 0.8], barrel: [1, 0.8], coinPile: [0.7, 2.2],
  lamp: [3.1, 0.5], tree: [2.6, 1.7], table: [0.9, 2.4], pedestal: [1.2, 0.9], ship: [4.6, 8], plane: [0.8, 3.4],
  truck: [1.6, 3], house: [3.5, 3.2], fence: [1, 8], bigItem: [2.3, 1.8], tank: [5.2, 4.4], wave: [3, 7], fire: [2, 1.6], crowd: [2, 5], car: [1.6, 5], cannon: [1.4, 3.2], bomb: [1.2, 3], biplane: [1.4, 4.2], tubes: [1.6, 2.6], sandbags: [0.9, 3],
};

// Camera: always moving a little (the references never hold a dead-static frame).
// An actor standing inside a car's footprint is seated: lifted onto the seat so the body side hides
// the legs, and nudged toward the camera side so the steering wheel never covers the face.
function seatFor(a: { x?: number; z?: number }, scene: Scene) {
  const car = (scene.props ?? []).find((p) => p.type === 'car' && !p.rotation);
  if (!car) return undefined;
  const sc = car.scale ?? 1;
  const dx = (a.x ?? 0) - (car.x ?? 0);
  const dz = (a.z ?? 0) - (car.z ?? -1);
  if (Math.abs(dx) > 2.0 * sc || Math.abs(dz) > 0.7 * sc) return undefined;
  return { y: 0.5 * sc, z: (car.z ?? -1) + 0.64 * sc };
}

function cameraFor(scene: Scene, ep: Episode, p: number, sceneFrame: number, seed: number) {
  const cam = scene.camera ?? {};
  const shot = cam.shot ?? 'medium';
  const move = cam.move ?? 'pushIn';
  const actors = (scene.actors ?? []).filter((a) => ep.cast[a.id]);
  // `target: "prop:0"` frames a prop; `"prop:0:plate"` frames a named detail of it (car: plate,
  // headlamp, wheel, driver, rear, hood, windscreen, flag) - for "the license plate read..." beats.
  const propTarget = typeof cam.target === 'string' && cam.target.startsWith('prop:') ? cam.target.split(':') : null;
  const tgtActor = propTarget ? undefined : actors.find((a) => a.id === cam.target) ?? (actors.length === 1 && shot !== 'wide' ? actors[0] : undefined);
  let tx = 0;
  let tz = 0;
  let ty = 1.3;
  let dist: number = DIST[shot];
  const tp = propTarget ? scene.props?.[Number(propTarget[1]) || 0] : undefined;
  if (tp) {
    const sc = tp.scale ?? 1;
    const rot = ((tp.rotation ?? 0) * Math.PI) / 180;
    const anchor = propTarget![2] && tp.type === 'car' ? CAR_ANCHORS[propTarget![2]] : undefined;
    const [ph, pw] = PROP_SIZE[tp.type] ?? [1.5, 1.5];
    if (anchor) {
      const [ax, ay, az] = anchor;
      tx = (tp.x ?? 0) + (ax * Math.cos(rot) + az * Math.sin(rot)) * sc;
      tz = (tp.z ?? -1) + (-ax * Math.sin(rot) + az * Math.cos(rot)) * sc;
      ty = (tp.y ?? 0) + ay * sc;
      dist = { wide: 5, medium: 3.2, close: 2.3, extreme: 1.5 }[shot];
    } else {
      tx = tp.x ?? 0; tz = tp.z ?? -1; ty = (tp.y ?? 0) + ph * sc * 0.5;
      dist = Math.min(Math.max((ph * sc * 0.62) / HALF_H, (pw * sc * 0.6) / HALF_W) * (shot === 'wide' ? 1.5 : shot === 'medium' ? 1 : shot === 'close' ? 0.7 : 0.5), 30);
    }
  } else if (tgtActor) {
    const h = ep.cast[tgtActor.id]?.height ?? 1;
    tx = tgtActor.x ?? 0;
    tz = tgtActor.z ?? 0;
    // close-ups aim below the face so the head sits in the upper half and captions land under the chin;
    // extreme close-ups aim at the eyes (that is where the acting is)
    ty = (shot === 'extreme' ? PLANE_H * h * 0.71 : shot === 'close' ? PLANE_H * h * 0.5 : PLANE_H * h * 0.45) + (seatFor(tgtActor, scene)?.y ?? 0);
  } else if (actors.length > 0) {
    // group shot: aim at the centroid and back off until everybody fits
    const xs = actors.map((a) => a.x ?? 0);
    tx = (Math.min(...xs) + Math.max(...xs)) / 2;
    tz = actors.reduce((s, a) => s + (a.z ?? 0), 0) / actors.length;
    const maxH = Math.max(...actors.map((a) => ep.cast[a.id]?.height ?? 1));
    ty = PLANE_H * maxH * (shot === 'close' || shot === 'extreme' ? 0.5 : 0.45) + Math.max(0, ...actors.map((a) => seatFor(a, scene)?.y ?? 0));
    const span = Math.max(...xs) - Math.min(...xs);
    dist = Math.max(dist, (span / 2 + 0.75) / HALF_W);
  } else if (scene.props && scene.props.length > 0) {
    const pr = scene.props[0];
    const sc = pr.scale ?? 1;
    const [ph, pw] = PROP_SIZE[pr.type] ?? [1.5, 1.5];
    tx = pr.x ?? 0;
    tz = pr.z ?? -1;
    ty = (pr.y ?? 0) + ph * sc * 0.5;
    const fitH = (ph * sc * 0.62) / HALF_H;
    const fitW = (pw * sc * 0.6) / HALF_W;
    const k = shot === 'wide' ? 1.5 : shot === 'medium' ? 1 : shot === 'close' ? 0.7 : 0.5;
    dist = Math.min(Math.max(fitH, fitW) * k, 30);
  }
  if (shot === 'wide' && !tp && (tgtActor || actors.length > 0)) ty = Math.max(ty, 2.6); // subject sits low, captions stay clear

  const r = rng(seed);
  let yaw = (r() - 0.5) * 0.5; // per-scene variety: ±14°
  let lift = shot === 'wide' ? 2.6 : shot === 'medium' ? 0.6 : 0.25;
  lift += cam.height ?? 0;
  const e = ease(clamp01(p));
  const panAmp = dist * HALF_W * 0.35; // pan travel scales with the shot so the subject stays in frame
  let px = 0;
  let tyOff = 0;
  switch (move) {
    case 'pushIn': dist *= 1.18 - 0.3 * e; break;
    case 'pullOut': dist *= 0.82 + 0.4 * e; break;
    case 'panLeft': px = panAmp - 2 * panAmp * e; break;
    case 'panRight': px = -panAmp + 2 * panAmp * e; break;
    case 'orbit': yaw += -0.35 + 0.7 * e; break;
    case 'tiltUp': tyOff = -1.2 + 1.4 * e; lift -= 0.6 * (1 - e); break;
    case 'whip': { const w = clamp01(sceneFrame / 7); px = (1 - ease(w)) * 6; dist *= 1.05 - 0.08 * e; break; }
    case 'shake': dist *= 1.05 - 0.1 * e; break;
    // cinematic moves: long eased dolly onto the subject (focus pulls with it), a slow arc while
    // closing in, and a crane that rises and looks down
    case 'dollyIn': { const d = ease(clamp01(p * 1.15)); dist *= 2.1 - 1.1 * d; lift *= 1 + (1 - d) * 0.8; break; }
    case 'arc': yaw += -0.5 + 0.8 * e; dist *= 1.35 - 0.25 * e; break; // ends 10% wider than the fit, so groups stay in frame
    case 'crane': lift += 2.8 * e - 0.4; tyOff = -0.3 * e; dist *= 1.1; break;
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

// Driving cars: move along their heading (centred on their x/z at mid-shot, or arriving there when
// braking), and carry any seated riders with them. Returns a per-frame copy of the scene.
function liveScene(scene: Scene, sceneFrame: number, duration: number, fps: number): Scene {
  const cars = (scene.props ?? []).filter((p) => p.type === 'car' && p.drive);
  if (!cars.length) return scene;
  const T = Math.max(1, duration) / fps;
  const t = sceneFrame / fps;
  const moves = new Map<object, { dx: number; dz: number; d: number }>();
  for (const car of cars) {
    const v = car.drive ?? 0;
    const u = Math.min(1, t / T);
    const d = car.brake ? v * T * (u - u * u / 2) - v * T / 2 : v * (t - T / 2);
    const rot = ((car.rotation ?? 0) * Math.PI) / 180;
    moves.set(car, { dx: d * Math.cos(rot), dz: -d * Math.sin(rot), d: d + v * T });
  }
  const props = (scene.props ?? []).map((p) => { const m = moves.get(p); return m ? { ...p, x: (p.x ?? 0) + m.dx, z: (p.z ?? -1) + m.dz, travelled: m.d } : p; });
  const actors = (scene.actors ?? []).map((a) => {
    for (const car of cars) {
      if (seatFor(a, { ...scene, props: [car] } as Scene)) { const m = moves.get(car)!; return { ...a, x: (a.x ?? 0) + m.dx, z: (a.z ?? 0) + m.dz }; }
    }
    return a;
  });
  return { ...scene, props, actors };
}

export const World: React.FC<{ ep: Episode; sceneIndex: number; sceneFrame: number; sceneDuration: number }> = ({ ep, sceneIndex, sceneFrame, sceneDuration }) => {
  const scene = liveScene(ep.scenes[sceneIndex], sceneFrame, sceneDuration, ep.meta.fps ?? 30);
  const seed = 1000 + sceneIndex * 37;
  const setSeed = 7 + scene.set.length * 13; // same set looks the same across scenes (continuity)
  const p = sceneFrame / Math.max(1, sceneDuration - 1);
  const cam = cameraFor(scene, ep, p, sceneFrame, seed);
  const fx = ep.meta.fx ?? {};
  const weather = scene.weather ?? 'clear';
  let flash = 0;
  if (weather === 'storm') for (const f of strikeFrames(sceneDuration)) { const d = sceneFrame - f; if (d >= 0 && d < 6) flash = Math.max(flash, [1, 0.3, 0.8, 0.35, 0.12, 0.03][d]); }
  const time = (['day', 'sunset', 'dusk', 'night'] as const).includes(scene.time as never) ? (scene.time as TimeOfDay) : 'day';
  return (
    <>
      <CameraRig pos={cam.pos} look={cam.look} fov={cam.fov} />
      {fx.particles !== false && <Particles kind={scene.particles ?? defaultParticles(time, scene.set)} center={cam.look} seed={setSeed} />}
      {(weather === 'rain' || weather === 'storm') && !['interior', 'vault'].includes(scene.set) && <Rain center={cam.look} heavy={weather === 'storm'} />}
      <CinematicFx focus={cam.look} camPos={cam.pos} bloom={fx.bloom ?? 1.1} dof={fx.dof !== false} ao={fx.ao !== false}
        sun={fx.rays !== false && !['interior', 'vault'].includes(scene.set) && time !== 'night' && weather !== 'storm' && weather !== 'rain' ? ([...lightFor(time, weather).sunPos] as [number, number, number]) : undefined}
        sunColor={lightFor(time, weather).disc} />
      <SetView set={scene.set} time={time} weather={weather} seed={setSeed} flash={flash} />
      <Lightning visible={flash > 0.25} seed={setSeed + sceneFrame} />
      {(scene.props ?? []).map((pr, i) => <PropView key={i} prop={pr} night={time === 'night'} sceneFrame={sceneFrame} />)}
      {(scene.actors ?? []).map((a, i) =>
        ep.cast[a.id] ? <Character key={`${a.id}-${i}`} actor={a} cast={ep.cast[a.id]} sceneFrame={sceneFrame} seed={i * 11 + a.id.length} time={time} set={scene.set} floating={scene.set === 'sky'} seat={seatFor(a, scene)} /> : null,
      )}
    </>
  );
};
