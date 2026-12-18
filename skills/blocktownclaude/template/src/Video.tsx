import { ThreeCanvas } from '@remotion/three';
import React, { useMemo } from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { captionChunks, getTiming, sceneSpans, strikeFrames } from './lib/timing';
import type { Episode } from './lib/types';
import { World } from './scene/World';
import { Captions, EndCard, Grade, Hud, OverlayView } from './ui/Overlays';

// per-sound balance: loud recordings (crowd, applause) sit under the voice instead of over it
const SFX_GAIN: Record<string, number> = { crowd: 0.3, applause: 0.45, engine: 0.7, hooves: 0.6, typewriter: 0.7, thunder: 0.9 };
const SFX: Record<string, string> = {
  whoosh: 'audio/sfx/whoosh.wav', pop: 'audio/sfx/pop.wav', ding: 'audio/sfx/ding.wav',
  boom: 'audio/sfx/boom.wav', tick: 'audio/sfx/tick.wav', cash: 'audio/sfx/cash.wav',
  thunder: 'audio/sfx/thunder.wav', explosion: 'audio/sfx/explosion.wav', gunshot: 'audio/sfx/gunshot.wav',
  gong: 'audio/sfx/gong.wav', glass: 'audio/sfx/glass.wav', slam: 'audio/sfx/slam.wav',
  ...Object.fromEntries(['engine', 'crowd', 'heartbeat', 'typewriter', 'applause', 'hooves', 'camera', 'footsteps', 'door', 'clang'].map((k) => [k, `audio/sfx/${k}.wav`])),
};


export const BlockTownVideo: React.FC<Episode> = (ep) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { spans, totalFrames } = useMemo(() => sceneSpans(ep, fps), [ep, fps]);
  const chunks = useMemo(() => captionChunks(getTiming(ep).words, ep.meta.captionStyle === 'clean' ? 16 : 14, 2), [ep]);

  const cur = spans.find((s) => frame >= s.from && frame < s.from + s.duration) ?? spans[spans.length - 1];
  const sceneFrame = frame - cur.from;
  const scene = ep.scenes[cur.index];
  const whipBlur = scene.camera?.move === 'whip' ? interpolate(sceneFrame, [0, 7], [18, 0], { extrapolateRight: 'clamp' }) : 0;
  let flash = scene.flash ? interpolate(sceneFrame, [0, 8], [0.9, 0], { extrapolateRight: 'clamp' }) : 0;
  if (scene.weather === 'storm') for (const f of strikeFrames(cur.duration)) { const d = sceneFrame - f; if (d >= 0 && d < 6) flash = Math.max(flash, [0.55, 0.15, 0.45, 0.2, 0.08, 0.02][d]); }
  const musicVol = ep.meta.musicVolume ?? 0.16;

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <AbsoluteFill style={{ filter: whipBlur > 0.2 ? `blur(${whipBlur}px)` : undefined }}>
        <ThreeCanvas
          width={width}
          height={height}
          shadows
          dpr={1}
          gl={{ antialias: true, preserveDrawingBuffer: true }}
          camera={{ fov: 40, near: 0.1, far: 200, position: [0, 2, 8] }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
            gl.shadowMap.type = THREE.PCFSoftShadowMap;
          }}
        >
          <World ep={ep} sceneIndex={cur.index} sceneFrame={sceneFrame} sceneDuration={cur.duration} />
        </ThreeCanvas>
      </AbsoluteFill>

      <Grade ep={ep} time={scene.time ?? 'day'} />
      {scene.overlay && <OverlayView overlay={scene.overlay} sceneFrame={sceneFrame} accent={ep.meta.accent ?? '#FFC83D'} />}
      <Hud ep={ep} sceneIndex={cur.index} hidden={!!ep.meta.cta && frame >= totalFrames - Math.round((ep.meta.cta.seconds ?? 3.5) * fps)} />
      <Captions ep={ep} chunks={chunks} />
      <EndCard ep={ep} totalFrames={totalFrames} />
      {flash > 0 && <AbsoluteFill style={{ backgroundColor: '#fff', opacity: flash }} />}

      {ep.meta.voice && (
        <Sequence from={Math.round((ep.meta.voiceOffset ?? 0) * fps)} layout="none">
          <Audio src={staticFile(ep.meta.voice)} />
        </Sequence>
      )}
      {ep.meta.music && <Audio src={staticFile(ep.meta.music)} loop volume={(f) => interpolate(f, [0, 10, totalFrames - 20, totalFrames], [0, musicVol, musicVol, 0], { extrapolateRight: 'clamp' })} />}
      {spans.map((s) => {
        const sc = ep.scenes[s.index];
        const w = sc.ambience && sc.ambience !== 'none' ? sc.ambience : sc.weather;
        if (w !== 'rain' && w !== 'storm' && w !== 'crowd') return null;
        return (
          <Sequence key={`amb${s.index}`} from={s.from} durationInFrames={s.duration} layout="none">
            <Audio src={staticFile(`audio/ambience/${w}.wav`)} volume={w === 'crowd' ? 0.07 : 0.3} loop />
            {w === 'storm' && strikeFrames(s.duration).map((f) => (
              <Sequence key={f} from={f} durationInFrames={Math.round(fps * 4)} layout="none"><Audio src={staticFile(SFX.thunder)} volume={0.55} /></Sequence>
            ))}
          </Sequence>
        );
      })}
      {spans.map((s) => {
        const fx = ep.scenes[s.index].sfx;
        if (!fx || fx === 'none' || !SFX[fx]) return null;
        return (
          <Sequence key={s.index} from={Math.max(0, s.from - 2)} durationInFrames={Math.round(fps * 1.5)} layout="none">
            <Audio src={staticFile(SFX[fx])} volume={(ep.meta.sfxVolume ?? 0.5) * (SFX_GAIN[fx] ?? 1)} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
