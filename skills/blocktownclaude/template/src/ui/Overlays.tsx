import { loadFont as loadLilita } from '@remotion/google-fonts/LilitaOne';
import { loadFont as loadMontserrat } from '@remotion/google-fonts/Montserrat';
import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Chunk } from '../lib/timing';
import type { Episode, Overlay } from '../lib/types';

const { fontFamily: MONT } = loadMontserrat('normal', { weights: ['800', '900'], subsets: ['latin'] });
const { fontFamily: LILITA } = loadLilita('normal', { subsets: ['latin'] });
export const FONT_PUNCH = `${LILITA}, 'Arial Black', Impact, sans-serif`;
export const FONT_CLEAN = `${MONT}, 'Helvetica Neue', Arial, sans-serif`;

const clean = (w: string) => w.replace(/[^\p{L}\p{N}$%']/gu, '').toLowerCase();

// Word-synced captions: 1-2 words on screen, keyword painted in the accent color.
export const Captions: React.FC<{ ep: Episode; chunks: Chunk[] }> = ({ ep, chunks }) => {
  // wide shots put people around the middle of the frame, so captions drop lower there
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const chunk = chunks.find((c) => t >= c.start && t < c.end);
  if (!chunk) return null;
  const style = ep.meta.captionStyle ?? 'punch';
  const accent = ep.meta.accent ?? '#FFC83D';
  const highlights = new Set((ep.scenes[chunk.scene]?.highlight ?? []).map(clean));
  const local = frame - Math.round(chunk.start * fps);
  const pop = spring({ frame: local, fps, config: { damping: 11, mass: 0.5, stiffness: 180 } });
  const scale = style === 'punch' ? interpolate(pop, [0, 1], [0.6, 1]) : interpolate(pop, [0, 1], [0.88, 1]);
  const isNumber = (w: string) => /\d/.test(w);

  return (
    <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center' }}>
      <div
        style={{
          position: 'absolute',
          top: ep.scenes[chunk.scene]?.camera?.shot === 'wide' ? '72%' : style === 'punch' ? '61%' : '57%',
          width: '86%',
          textAlign: 'center',
          transform: `scale(${scale})`,
          fontFamily: style === 'punch' ? FONT_PUNCH : FONT_CLEAN,
          fontWeight: style === 'punch' ? 400 : 800,
          fontSize: style === 'punch' ? 92 : 68,
          lineHeight: 1.05,
          letterSpacing: style === 'punch' ? 1 : 0,
          textTransform: style === 'punch' ? 'uppercase' : 'none',
          color: '#FFFFFF',
          WebkitTextStroke: style === 'punch' ? '14px #111' : '0px',
          paintOrder: 'stroke fill',
          textShadow: style === 'punch' ? '0 7px 0 #111' : '0 3px 10px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.9)',
        }}
      >
        {chunk.text.map((w, i) => {
          const hot = highlights.has(clean(w)) || (style === 'punch' && isNumber(w));
          return (
            <span key={i} style={{ color: hot ? accent : '#FFFFFF' }}>
              {w}
              {i < chunk.text.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const OverlayView: React.FC<{ overlay: Overlay; sceneFrame: number; accent: string }> = ({ overlay, sceneFrame, accent }) => {
  const { fps } = useVideoConfig();
  const pop = spring({ frame: sceneFrame - 3, fps, config: { damping: 10, mass: 0.6 } });
  const base: React.CSSProperties = {
    position: 'absolute', left: 0, right: 0, textAlign: 'center', color: '#fff',
    fontFamily: FONT_PUNCH, WebkitTextStroke: '12px #111', paintOrder: 'stroke fill', textShadow: '0 6px 0 #111',
  };
  if (overlay.type === 'stamp') {
    return (
      <AbsoluteFill style={{ justifyContent: 'flex-start', alignItems: 'center', paddingTop: '24%' }}>
        <div style={{ transform: `rotate(-12deg) scale(${interpolate(pop, [0, 1], [2.2, 1])})`, opacity: Math.min(1, pop * 1.5), border: `14px solid ${overlay.color ?? '#D62828'}`, borderRadius: 24, padding: '10px 40px', color: overlay.color ?? '#D62828', fontFamily: FONT_PUNCH, fontSize: 130, background: 'rgba(255,255,255,0.85)' }}>
          {overlay.text}
        </div>
      </AbsoluteFill>
    );
  }
  if (overlay.type === 'counter') {
    return (
      <div style={{ ...base, top: '12%', fontSize: 170, color: overlay.color ?? accent, transform: `scale(${pop})` }}>
        {overlay.text}
        {overlay.sub && <div style={{ fontSize: 56, color: '#fff', WebkitTextStroke: '8px #111' }}>{overlay.sub}</div>}
      </div>
    );
  }
  if (overlay.type === 'title') {
    return (
      <AbsoluteFill style={{ justifyContent: 'center' }}>
        <div style={{ ...base, position: 'relative', fontSize: 130, transform: `scale(${pop})` }}>
          {overlay.text}
          {overlay.sub && <div style={{ fontSize: 60, color: accent }}>{overlay.sub}</div>}
        </div>
      </AbsoluteFill>
    );
  }
  // equation: "1 HAIR = BREAD" style rule card at the top
  return (
    <div style={{ ...base, top: '9%', fontSize: 104, transform: `translateY(${(1 - pop) * -120}px)`, opacity: Math.min(1, pop * 2) }}>
      {overlay.text.split(/(=|→|\+)/).map((part, i) => (
        <span key={i} style={{ color: /^(=|→|\+)$/.test(part) ? accent : '#fff' }}>{part}</span>
      ))}
      {overlay.sub && <div style={{ fontSize: 52, WebkitTextStroke: '8px #111' }}>{overlay.sub}</div>}
    </div>
  );
};

const Pill: React.FC<{ text: string; bg: string; fg: string; coin?: boolean; align: 'left' | 'right' }> = ({ text, bg, fg, coin, align }) => (
  <div style={{ position: 'absolute', top: 70, [align]: 48, background: bg, color: fg, border: '6px solid #111', borderRadius: 22, padding: '8px 26px', fontFamily: FONT_PUNCH, fontSize: 52, boxShadow: '0 6px 0 #111', display: 'flex', alignItems: 'center', gap: 14 }}>
    {text}
    {coin && <span style={{ width: 40, height: 40, borderRadius: 20, background: '#F7C531', border: '5px solid #B8860B', display: 'inline-block' }} />}
  </div>
);

export const Hud: React.FC<{ ep: Episode; sceneIndex: number; hidden?: boolean }> = ({ ep, sceneIndex, hidden }) => {
  if (hidden) return null;
  const base = ep.meta.hud;
  const s = ep.scenes[sceneIndex]?.hud;
  const left = s?.left ?? base?.left;
  const right = s?.right ?? base?.right;
  return (
    <AbsoluteFill>
      {left && <Pill text={left} bg="#FFD23F" fg="#111" align="left" />}
      {right && <Pill text={right} bg="#1E1E24" fg="#FFFFFF" coin={base?.icon !== 'none'} align="right" />}
      {ep.meta.tag && !left && (
        <div style={{ position: 'absolute', top: ep.meta.watermark ? 104 : 58, left: 52, color: 'rgba(255,255,255,0.85)', fontFamily: FONT_CLEAN, fontWeight: 800, fontSize: 22, letterSpacing: 6, textShadow: '0 2px 6px rgba(0,0,0,0.8)' }}>{ep.meta.tag}</div>
      )}
      {ep.meta.watermark && (
        <div style={{ position: 'absolute', top: 58, width: '100%', textAlign: 'center' }}>
          <span style={{ color: 'rgba(255,255,255,0.85)', background: 'rgba(0,0,0,0.28)', borderRadius: 14, padding: '6px 16px', fontFamily: FONT_CLEAN, fontWeight: 800, fontSize: 24, letterSpacing: 8, textShadow: '0 2px 6px rgba(0,0,0,0.7)' }}>{ep.meta.watermark}</span>
        </div>
      )}
    </AbsoluteFill>
  );
};

export const EndCard: React.FC<{ ep: Episode; totalFrames: number }> = ({ ep, totalFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cta = ep.meta.cta;
  if (!cta) return null;
  const start = totalFrames - Math.round((cta.seconds ?? 3.5) * fps); // = narration end (see sceneSpans)
  if (frame < start) return null;
  const pop = spring({ frame: frame - start, fps, config: { damping: 10, mass: 0.6 } });
  const accent = ep.meta.accent ?? '#FFC83D';
  return (
    <div style={{ position: 'absolute', top: '6.5%', width: '100%', textAlign: 'center', transform: `scale(${pop})` }}>
      <div style={{ fontFamily: FONT_CLEAN, fontWeight: 900, fontSize: 54, color: '#fff', textShadow: '0 4px 10px rgba(0,0,0,.8)', letterSpacing: 2 }}>{cta.top}</div>
      <div style={{ fontFamily: FONT_PUNCH, fontSize: 150, lineHeight: 1, color: accent, WebkitTextStroke: '12px #111', paintOrder: 'stroke fill', textShadow: '0 7px 0 #111' }}>{cta.word}</div>
      {cta.sub && <div style={{ fontFamily: FONT_CLEAN, fontWeight: 800, fontSize: 34, color: '#fff', textShadow: '0 3px 8px rgba(0,0,0,.9)' }}>{cta.sub}</div>}
    </div>
  );
};

// Color grade + diorama tilt-shift + vignette. Cheap, CSS-only, matches the warm "toy town" look.
export const Grade: React.FC<{ ep: Episode; time: string }> = ({ ep, time }) => {
  const g = ep.meta.grade ?? (time === 'night' ? 'cool' : time === 'dusk' ? 'dusk' : 'warm');
  const tint = g === 'warm' ? 'rgba(255,170,90,0.10)' : g === 'cool' ? 'rgba(70,110,255,0.12)' : g === 'dusk' ? 'rgba(200,90,180,0.12)' : 'transparent';
  const band = (top: boolean): React.CSSProperties => ({
    position: 'absolute', left: 0, right: 0, height: '20%', [top ? 'top' : 'bottom']: 0,
    backdropFilter: 'blur(5px)', WebkitBackdropFilter: 'blur(5px)',
    maskImage: `linear-gradient(${top ? 'to bottom' : 'to top'}, black, transparent)`,
    WebkitMaskImage: `linear-gradient(${top ? 'to bottom' : 'to top'}, black, transparent)`,
  });
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {ep.meta.tiltShift !== false && (<><div style={band(true)} /><div style={band(false)} /></>)}
      <AbsoluteFill style={{ background: tint, mixBlendMode: 'soft-light' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,0.38) 100%)' }} />
    </AbsoluteFill>
  );
};
