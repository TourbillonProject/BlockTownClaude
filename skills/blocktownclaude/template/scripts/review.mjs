#!/usr/bin/env node
// Post-render flaw review (mandatory after every render). Reads the FINAL MP4, not the episode:
//   1. pulls the first / middle / last frame of every shot and builds labelled contact sheets
//      out/<name>-review/sheet-N.jpg (look at every one of them),
//   2. runs automatic checks and prints a numbered flaw list:
//      - black or blank frames, frozen shots (start == end), near-duplicate neighbouring shots,
//        flicker (one frame popping against its neighbours: z-fighting, textures showing through)
//      - shots shorter than 0.7 s (flash cuts nobody can read) or longer than 4.5 s (dead air)
//      - audio: clipping, too quiet / too loud mix, silent gaps, narration running past the video
//      - episode logic: car shown with different colors, captions on shots with an overlay title
// usage: node scripts/review.mjs episodes/my-ep.json [--video=out/my-ep.mp4]
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail, getTiming, loadEpisode, sceneFrames } from './lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
if (!file) fail('usage: npm run review -- episodes/<slug>.json');
const name = path.basename(file, '.json');
const video = path.resolve(ROOT, (args.find((a) => a.startsWith('--video=')) ?? '').slice(8) || `out/${name}.mp4`);
if (!fs.existsSync(video)) fail(`no render found at ${path.relative(ROOT, video)} - run npm run render first`);
const ep = loadEpisode(path.resolve(ROOT, file));
const fps = ep.meta?.fps ?? 30;
const { spans, totalFrames } = sceneFrames(ep, fps);
const ff = (a, opts = {}) => execFileSync('npx', ['remotion', 'ffmpeg', '-hide_banner', '-loglevel', 'error', ...a], { cwd: ROOT, maxBuffer: 256 << 20, ...opts });

const outDir = path.join(ROOT, 'out', `${name}-review`);
const pubDir = path.join(ROOT, 'public', '_review');
fs.rmSync(outDir, { recursive: true, force: true });
fs.rmSync(pubDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(pubDir, { recursive: true });

const flaws = [];
const flaw = (scene, msg) => flaws.push({ scene, msg });

// ---------- frames ----------
function grabJpg(frame, dest) {
  ff(['-y', '-ss', (frame / fps).toFixed(3), '-i', video, '-frames:v', '1', '-vf', 'scale=216:384', '-q:v', '3', dest]);
}
function grabGray(frame) {
  const buf = ff(['-ss', (frame / fps).toFixed(3), '-i', video, '-frames:v', '1', '-vf', 'scale=36:64', '-f', 'image2pipe', '-c:v', 'rawvideo', '-pix_fmt', 'gray', '-']);
  return buf;
}
const stats = (b) => { let m = 0; for (const v of b) m += v; m /= b.length || 1; let v2 = 0; for (const v of b) v2 += (v - m) ** 2; return { mean: m, std: Math.sqrt(v2 / (b.length || 1)) }; };
const diff = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / (a.length || 1); };

const rows = [];
let prevMid = null;
for (const s of spans) {
  const sc = ep.scenes[s.index];
  const label = `${String(s.index + 1).padStart(2, '0')} ${sc.id ?? ''}`;
  const picks = [s.from + 3, s.from + Math.floor(s.duration / 2), s.from + s.duration - 3].map((f) => Math.min(totalFrames - 1, Math.max(0, f)));
  const images = [];
  const gray = [];
  picks.forEach((f, k) => {
    const rel = `_review/s${s.index}_${k}.jpg`;
    grabJpg(f, path.join(ROOT, 'public', rel));
    images.push(rel);
    gray.push(grabGray(f));
  });
  const rowFlags = [];
  const add = (m) => { rowFlags.push(m); flaw(label, m); };
  const st = gray.map(stats);
  if (st.some((x) => x.mean < 14)) add('frame is almost black');
  if (st.some((x) => x.std < 7)) add('frame is almost blank (no detail)');
  if (diff(gray[0], gray[2]) < 1.2 && sc.camera?.move !== 'static') add('shot looks frozen (no camera/subject motion)');
  if (prevMid && diff(prevMid, gray[1]) < 4) add('looks the same as the previous shot (no visual change at the cut)');
  prevMid = gray[1];
  // flicker: 6 consecutive frames mid-shot; a pop far above the normal frame-to-frame motion means
  // z-fighting, a texture showing through, or an object blinking in/out
  const calm = !sc.flash && !['whip', 'shake'].includes(sc.camera?.move) && sc.weather !== 'storm';
  if (calm) {
    const mid = s.from + Math.floor(s.duration / 2);
    const seq = [0, 1, 2, 3, 4, 5].map((k) => grabGray(Math.min(totalFrames - 1, mid + k)));
    const ds = seq.slice(1).map((g, k) => diff(seq[k], g)).sort((a, b) => a - b);
    const med = ds[2];
    if (ds[4] > 5 && ds[4] > med * 3.5) add(`flicker: one frame jumps ${ds[4].toFixed(1)} vs normal ${med.toFixed(1)} (z-fighting or popping object?)`);
  }
  const sec = s.duration / fps;
  if (sec < 0.7 && s.index < spans.length - 1) add(`only ${sec.toFixed(2)}s long: too short to read`);
  if (sec > 4.5 && s.index < spans.length - 1) add(`${sec.toFixed(1)}s long: dead air, split it or add a move`);
  rows.push({ label, images, flags: rowFlags });
}

// ---------- audio ----------
// Remotion's bundled ffmpeg has no raw s16le muxer: read a WAV from stdout and skip to its data chunk
const wav = ff(['-i', video, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', '-f', 'wav', '-']);
const pcm = wav.subarray(wav.indexOf('data') + 8);
const n = pcm.length / 2;
let peak = 0; let sum = 0;
for (let i = 0; i < n; i++) { const v = Math.abs(pcm.readInt16LE(i * 2)) / 32768; peak = Math.max(peak, v); sum += v * v; }
const rmsDb = 20 * Math.log10(Math.sqrt(sum / (n || 1)) || 1e-9);
if (peak > 0.995) flaw('audio', `clipping: peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS - lower sfxVolume/musicVolume`);
if (rmsDb < -30) flaw('audio', `mix is quiet (${rmsDb.toFixed(1)} dB RMS) - raise the voice or music`);
if (rmsDb > -10) flaw('audio', `mix is very loud (${rmsDb.toFixed(1)} dB RMS)`);
const sil = spawnSync('npx', ['remotion', 'ffmpeg', '-hide_banner', '-i', video, '-af', 'silencedetect=n=-45dB:d=0.6', '-f', 'null', '-'], { cwd: ROOT, encoding: 'utf8' });
const gaps = [...(sil.stderr ?? '').matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_duration: ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
for (const [t, d] of gaps) flaw('audio', `silence of ${d.toFixed(1)}s at ${t.toFixed(1)}s (music bed should never drop out)`);
const timing = getTiming(ep);
const lastWord = timing.words?.length ? timing.words[timing.words.length - 1].end : 0;
if (lastWord > totalFrames / fps) flaw('audio', 'narration runs past the end of the video');

// ---------- episode logic that frames cannot show ----------
const carColors = new Set(ep.scenes.flatMap((s) => (s.props ?? []).filter((p) => p.type === 'car').map((p) => p.color ?? 'default')));
if (carColors.size > 1) flaw('continuity', `the car changes color between shots (${[...carColors].join(', ')}) - keep one`);
const plates = new Set(ep.scenes.flatMap((s) => (s.props ?? []).filter((p) => p.type === 'car' && p.text).map((p) => p.text)));
if (plates.size > 1) flaw('continuity', `the car's plate text changes (${[...plates].join(' / ')})`);
ep.scenes.forEach((s, i) => {
  const big = s.overlay && ['title', 'counter', 'equation'].includes(s.overlay.type);
  if (big && s.camera?.shot === 'extreme') flaw(`${i + 1} ${s.id}`, 'big overlay on an extreme close-up: text will sit on the face');
  if ((s.props ?? []).some((p) => p.type === 'car') && (s.actors ?? []).length && s.camera?.target?.startsWith?.('prop:') && s.camera.target.includes(':plate')) flaw(`${i + 1} ${s.id}`, 'plate close-up with riders in shot: they will be cut off');
});

// ---------- sheets ----------
const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src/index.ts'), publicDir: path.join(ROOT, 'public') });
const PER = 8;
for (let p = 0; p * PER < rows.length; p++) {
  const props = { rows: rows.slice(p * PER, (p + 1) * PER) };
  const composition = await selectComposition({ serveUrl, id: 'ReviewSheet', inputProps: props });
  const out = path.join(outDir, `sheet-${p + 1}.jpg`);
  await renderStill({ serveUrl, composition, inputProps: props, output: out, imageFormat: 'jpeg', jpegQuality: 85 });
  console.log(`sheet -> ${path.relative(ROOT, out)}`);
}
fs.rmSync(pubDir, { recursive: true, force: true });

// ---------- report ----------
const lines = [`# Review: ${name}`, '', `${spans.length} shots, ${(totalFrames / fps).toFixed(1)}s, audio peak ${(20 * Math.log10(peak || 1e-9)).toFixed(1)} dBFS, RMS ${rmsDb.toFixed(1)} dB`, ''];
lines.push(flaws.length ? '## Automatic flags' : '## Automatic flags: none');
flaws.forEach((f, i) => lines.push(`${i + 1}. [${f.scene}] ${f.msg}`));
lines.push('', '## Now look at every sheet and check each shot for:',
  '- a character, sign or prop cut off by the frame edge; heads cut at the top',
  '- captions or overlays covering a face or the key object',
  '- objects intersecting (people inside walls/cars, props floating or sunk in the ground)',
  '- the same object looking different between shots (vehicle shape, color, plate, outfit)',
  '- text that is unreadable, misspelled or historically wrong',
  '- the camera aimed at nothing / the subject too small; a detail mentioned in the line but not shown',
  '- lighting that breaks continuity (day <-> night without a reason), too dark to read',
  '- the end card covering the last line; music or SFX that clash with the moment',
  'Fix what you find in the episode or the template, render again, review again. Tell the user anything left.');
fs.writeFileSync(path.join(outDir, 'REVIEW.md'), lines.join('\n') + '\n');
console.log('\n' + lines.slice(0, 5 + flaws.length).join('\n'));
console.log(`\nfull checklist -> ${path.relative(ROOT, path.join(outDir, 'REVIEW.md'))}`);
