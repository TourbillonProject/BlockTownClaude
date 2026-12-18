#!/usr/bin/env node
// Synthesizes royalty-free SFX + two loopable music beds into public/audio/.
// Pure Node, no dependencies, deterministic. Run once after `npm install`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 44100;

function writeWav(file, samples) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  let peak = 1e-9;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const g = 0.89 / peak;
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i] * g)) * 32767), 44 + i * 2);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  console.log('wrote', path.relative(ROOT, file), (n / SR).toFixed(2) + 's');
}

let seed = 12345;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const buf = (sec) => new Float32Array(Math.round(sec * SR));
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------- SFX ----------------
function whoosh() {
  const out = buf(0.55); let lp = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    const cutoff = 0.02 + 0.25 * Math.sin(Math.PI * t);
    lp += cutoff * (rand() - lp);
    out[i] = lp * Math.sin(Math.PI * t) ** 1.5;
  }
  return out;
}
function pop() {
  const out = buf(0.16); let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR; const f = 260 + 520 * Math.exp(-t * 40);
    ph += (2 * Math.PI * f) / SR; out[i] = Math.sin(ph) * Math.exp(-t * 28);
  }
  return out;
}
function bell(f0, dur = 1.3, amp = 1) {
  const out = buf(dur);
  const parts = [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.93, 0.12]];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR; let s = 0;
    for (const [r, a] of parts) s += a * Math.sin(2 * Math.PI * f0 * r * t) * Math.exp(-t * (3 + r));
    out[i] = s * amp;
  }
  return out;
}
function boom() {
  const out = buf(1.1); let ph = 0; let lp = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR; const f = 38 + 60 * Math.exp(-t * 8);
    ph += (2 * Math.PI * f) / SR; lp += 0.08 * (rand() - lp);
    out[i] = Math.sin(ph) * Math.exp(-t * 3.5) + lp * 2.5 * Math.exp(-t * 9);
  }
  return out;
}
function tick() {
  const out = buf(0.6);
  for (const [at, f] of [[0, 2200], [0.3, 1700]]) {
    const s0 = Math.round(at * SR);
    for (let i = 0; i < 0.04 * SR; i++) out[s0 + i] += Math.sin((2 * Math.PI * f * i) / SR) * Math.exp(-i / (0.006 * SR));
  }
  return out;
}
function cash() {
  const out = buf(1.2);
  const a = bell(2093, 0.9, 0.8); const b = bell(2637, 0.9, 0.8);
  for (let i = 0; i < a.length; i++) out[i] += a[i];
  const off = Math.round(0.09 * SR);
  for (let i = 0; i < b.length && i + off < out.length; i++) out[i + off] += b[i];
  for (let i = 0; i < 0.35 * SR; i++) out[i] += rand() * 0.25 * Math.exp(-i / (0.08 * SR));
  return out;
}

// ---------------- music ----------------
function pluck(out, start, f, dur, amp) {
  // Karplus-Strong
  const N = Math.max(2, Math.round(SR / f));
  const ring = new Float32Array(N).map(() => rand());
  const s0 = Math.round(start * SR); const n = Math.round(dur * SR);
  let idx = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const nxt = (idx + 1) % N;
    const v = 0.5 * (ring[idx] + ring[nxt]) * 0.996;
    ring[idx] = v; idx = nxt;
    out[s0 + i] += v * amp;
  }
}
function pad(out, start, freqs, dur, amp) {
  const s0 = Math.round(start * SR); const n = Math.round(dur * SR);
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR; const env = Math.min(1, t / 0.4) * Math.min(1, (dur - t) / 0.4);
    let s = 0;
    for (const f of freqs) s += Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2.003 * t);
    out[s0 + i] += (s / freqs.length) * env * amp;
  }
}
function kick(out, start, amp) {
  const s0 = Math.round(start * SR); let ph = 0;
  for (let i = 0; i < 0.25 * SR && s0 + i < out.length; i++) {
    const t = i / SR; ph += (2 * Math.PI * (50 + 90 * Math.exp(-t * 30))) / SR;
    out[s0 + i] += Math.sin(ph) * Math.exp(-t * 14) * amp;
  }
}
function shaker(out, start, amp) {
  const s0 = Math.round(start * SR); let hp = 0; let prev = 0;
  for (let i = 0; i < 0.05 * SR && s0 + i < out.length; i++) {
    const x = rand(); hp = 0.9 * (hp + x - prev); prev = x;
    out[s0 + i] += hp * Math.exp(-i / (0.012 * SR)) * amp;
  }
}
function bass(out, start, f, dur, amp) {
  const s0 = Math.round(start * SR); const n = Math.round(dur * SR);
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / SR; const env = Math.min(1, t / 0.01) * Math.exp(-t * 2.2);
    out[s0 + i] += (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t)) * env * amp;
  }
}

function bed({ bpm, chords, bars, arp, swing = 0 }) {
  const beat = 60 / bpm; const barLen = beat * 4;
  const out = buf(barLen * bars);
  for (let b = 0; b < bars; b++) {
    const ch = chords[b % chords.length]; const t0 = b * barLen;
    pad(out, t0, ch.map((m) => midi(m)), barLen, 0.18);
    bass(out, t0, midi(ch[0] - 24), beat * 2, 0.5);
    bass(out, t0 + beat * 2, midi(ch[0] - 24), beat * 2, 0.4);
    for (let k = 0; k < 8; k++) {
      const st = t0 + k * (beat / 2) + (k % 2 ? swing * beat : 0);
      const note = ch[arp[k % arp.length]] + 12;
      if (b % 4 !== 3 || k < 6) pluck(out, st, midi(note), beat * 1.2, 0.32);
      shaker(out, st, k % 2 ? 0.08 : 0.05);
    }
    kick(out, t0, 0.6); kick(out, t0 + beat * 2, 0.45);
  }
  // gentle lowpass for a warm, under-voice bed
  let lp = 0; for (let i = 0; i < out.length; i++) { lp += 0.35 * (out[i] - lp); out[i] = lp; }
  return out;
}

const A = path.join(ROOT, 'public', 'audio');
writeWav(path.join(A, 'sfx', 'whoosh.wav'), whoosh());
writeWav(path.join(A, 'sfx', 'pop.wav'), pop());
writeWav(path.join(A, 'sfx', 'ding.wav'), bell(1568));
writeWav(path.join(A, 'sfx', 'boom.wav'), boom());
writeWav(path.join(A, 'sfx', 'tick.wav'), tick());
writeWav(path.join(A, 'sfx', 'cash.wav'), cash());
// fallbacks for the extra cues (replaced by real recordings when fetch-audio.mjs can download them)
function rumble(sec, decay) { const o = buf(sec); let lp = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; lp += 0.02 * (rand() - lp); o[i] = lp * 6 * Math.exp(-t * decay) * Math.min(1, t * 40); } return o; }
function crack(sec) { const o = buf(sec); for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = rand() * Math.exp(-t * 30); } return o; }
const mix = (a, b) => { const o = new Float32Array(Math.max(a.length, b.length)); for (let i = 0; i < o.length; i++) o[i] = (a[i] ?? 0) + (b[i] ?? 0); return o; };
writeWav(path.join(A, 'sfx', 'thunder.wav'), mix(crack(0.4), rumble(4, 0.9)));
writeWav(path.join(A, 'sfx', 'explosion.wav'), boom());
writeWav(path.join(A, 'sfx', 'gunshot.wav'), mix(crack(0.25), rumble(0.6, 8)));
writeWav(path.join(A, 'sfx', 'gong.wav'), bell(196, 2.5));
writeWav(path.join(A, 'sfx', 'glass.wav'), mix(bell(3136, 0.5, 0.6), crack(0.3)));
writeWav(path.join(A, 'sfx', 'slam.wav'), mix(crack(0.12), rumble(0.5, 10)));
{
  const clicks = (sec, n, f) => { const o = buf(sec); for (let k = 0; k < n; k++) { const t0 = Math.floor((k / n) * o.length); for (let i = 0; i < 1600 && t0 + i < o.length; i++) o[t0 + i] += rand() * Math.exp(-i / f); } return o; };
  writeWav(path.join(A, 'sfx', 'engine.wav'), rumble(2.5, 0.4));
  writeWav(path.join(A, 'sfx', 'crowd.wav'), rumble(3.5, 0.2));
  writeWav(path.join(A, 'sfx', 'heartbeat.wav'), mix(rumble(0.25, 14), clicks(0.6, 2, 600)));
  writeWav(path.join(A, 'sfx', 'typewriter.wav'), clicks(1.6, 12, 120));
  writeWav(path.join(A, 'sfx', 'applause.wav'), clicks(3, 60, 300));
  writeWav(path.join(A, 'sfx', 'hooves.wav'), clicks(2.4, 10, 400));
  writeWav(path.join(A, 'sfx', 'camera.wav'), clicks(0.3, 2, 150));
  writeWav(path.join(A, 'sfx', 'footsteps.wav'), clicks(1.2, 3, 500));
  writeWav(path.join(A, 'sfx', 'door.wav'), mix(crack(0.12), rumble(0.6, 9)));
  writeWav(path.join(A, 'sfx', 'clang.wav'), bell(880, 1, 0.7));
  writeWav(path.join(A, 'ambience', 'crowd.wav'), rumble(20, 0.01));
}
{ const o = buf(20); let lp = 0; for (let i = 0; i < o.length; i++) { lp += 0.5 * (rand() - lp); o[i] = lp * 0.4; } writeWav(path.join(A, 'ambience', 'rain.wav'), o); writeWav(path.join(A, 'ambience', 'storm.wav'), mix(o, rumble(6, 0.6))); }
// playful (series / comedy): C G Am F, 100 bpm, swung
writeWav(path.join(A, 'music', 'bed.wav'), bed({ bpm: 100, bars: 16, chords: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], arp: [0, 1, 2, 1, 2, 1, 0, 2], swing: 0.08 }));
// curious / mystery (history & explainer): Am F C E, 88 bpm
writeWav(path.join(A, 'music', 'bed-mystery.wav'), bed({ bpm: 88, bars: 16, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [52, 56, 59]], arp: [0, 2, 1, 2, 0, 2, 1, 2] }));
