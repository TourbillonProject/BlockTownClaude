#!/usr/bin/env node
// Voice-over + word timings. Writes the audio to public/audio/vo/<episode>.(mp3|wav)
// and stores meta.voice + timing{words,sceneStarts,total} back into the episode JSON.
//
// usage: node scripts/narrate.mjs episodes/my-ep.json [--engine=auto|elevenlabs|say|espeak|none]
//        [--voice=<ElevenLabs voice_id | macOS voice name>] [--rate=250]
//
// engines:
//   elevenlabs  needs ELEVENLABS_API_KEY. Real word timestamps. Best quality (what the reference reels sound like).
//   say         macOS built-in TTS, offline, free. Scenes are synthesized one by one so cuts land exactly.
//   espeak      Linux espeak-ng, offline.
//   import      use an audio file you already have (e.g. made in the ElevenLabs app/connector, or your
//               own recording): --audio=<file>. Long pauses are tightened, pace is sped up toward the
//               reference 3.7 words/s (pitch kept), and words are timed with faster-whisper when available.
//   none        no audio, estimated timing only (silent preview / you will record VO yourself).
//
// House voice: ElevenLabs "Alex - YouTube Narrator & Storyteller" (sCu4YJz4SIkvqnpzbD70), an expressive
// American male storyteller matched to the best reference reel (male, ~110-160 Hz, fast, dramatic).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { estimateTiming, fail, formatEpisode, loadEpisode, splitWords } from './lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).split('=').slice(1).join('=');
const file = path.resolve(ROOT, args.find((a) => !a.startsWith('--')) ?? 'episodes/example.json');
const ep = loadEpisode(file);
const name = path.basename(file, '.json');
const has = (bin) => { try { execFileSync('which', [bin], { stdio: 'ignore' }); return true; } catch { return false; } };

let engine = opt('engine', 'auto');
if (engine === 'auto') engine = process.env.ELEVENLABS_API_KEY ? 'elevenlabs' : os.platform() === 'darwin' && has('say') ? 'say' : has('espeak-ng') ? 'espeak' : 'none';
console.log(`narration engine: ${engine}`);

const sceneTexts = ep.scenes.map((s) => s.text.trim());
const voDir = path.join(ROOT, 'public', 'audio', 'vo');
fs.mkdirSync(voDir, { recursive: true });
const PAD = 0.15; // lead-in silence before the first word

// ---------- wav helpers ----------
function readWav(p) {
  const b = fs.readFileSync(p);
  let off = 12; let fmt = null; let data = null;
  while (off < b.length - 8) {
    const id = b.toString('ascii', off, off + 4); const size = b.readUInt32LE(off + 4);
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(off + 10), sr: b.readUInt32LE(off + 12), bits: b.readUInt16LE(off + 22) };
    if (id === 'data') data = b.subarray(off + 8, off + 8 + size);
    off += 8 + size + (size % 2);
  }
  if (!fmt || !data) throw new Error(`bad wav ${p}`);
  return { ...fmt, data };
}
function writeWav(p, sr, pcm16) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm16.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24);
  h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm16.length, 40);
  fs.writeFileSync(p, Buffer.concat([h, pcm16]));
}
// trims leading/trailing silence of a mono 16-bit buffer
function trim(pcm, sr) {
  const n = pcm.length / 2; const thr = 400; let a = 0; let z = n - 1;
  while (a < n && Math.abs(pcm.readInt16LE(a * 2)) < thr) a++;
  while (z > a && Math.abs(pcm.readInt16LE(z * 2)) < thr) z--;
  a = Math.max(0, a - Math.round(sr * 0.02)); z = Math.min(n - 1, z + Math.round(sr * 0.04));
  return pcm.subarray(a * 2, (z + 1) * 2);
}
// distribute a scene's words across [t0, t1] by syllable-ish weight
function spreadWords(words, t0, t1, sceneIdx) {
  const wts = words.map((w) => 0.6 + Math.min(w.replace(/[^\p{L}\p{N}]/gu, '').length, 12) / 5 + (/[,;:]$/.test(w) ? 0.5 : /[.!?…]$/.test(w) ? 0.8 : 0));
  const sum = wts.reduce((a, b) => a + b, 0) || 1;
  let t = t0;
  return words.map((w, i) => { const d = ((t1 - t0) * wts[i]) / sum; const r = { w, start: t, end: t + d * 0.9, scene: sceneIdx }; t += d; return r; });
}

// ---------- per-scene local TTS (say / espeak) ----------
function localTts(kind) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-vo-'));
  const rate = opt('rate', '250');
  const voice = opt('voice', kind === 'say' ? 'Samantha' : 'en-us');
  const sr = 22050;
  const parts = []; const words = []; const sceneStarts = [];
  let t = PAD;
  const gap = Buffer.alloc(Math.round(sr * 0.12) * 2); // tiny breath between scenes
  parts.push(Buffer.alloc(Math.round(sr * PAD) * 2));
  sceneTexts.forEach((text, i) => {
    const out = path.join(tmp, `s${i}.wav`);
    if (kind === 'say') execFileSync('say', ['-v', voice, '-r', rate, '-o', out, '--file-format=WAVE', `--data-format=LEI16@${sr}`, text]);
    else execFileSync('espeak-ng', ['-v', voice, '-s', String(Math.round(Number(rate) * 0.85)), '-w', out, text]);
    let w = readWav(out);
    if (w.sr !== sr || w.ch !== 1 || w.bits !== 16) throw new Error(`unexpected wav format from ${kind}: ${JSON.stringify({ sr: w.sr, ch: w.ch, bits: w.bits })}`);
    const pcm = trim(w.data, sr);
    const dur = pcm.length / 2 / sr;
    sceneStarts.push(i === 0 ? 0 : t);
    words.push(...spreadWords(splitWords(text), t, t + dur, i));
    parts.push(pcm, gap);
    t += dur + gap.length / 2 / sr;
  });
  const outFile = path.join(voDir, `${name}.wav`);
  writeWav(outFile, sr, Buffer.concat(parts));
  fs.rmSync(tmp, { recursive: true, force: true });
  return { voice: `audio/vo/${name}.wav`, timing: { words, sceneStarts, total: t + 0.6 } };
}

// ---------- ElevenLabs (single take, real alignment) ----------
async function elevenlabs() {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error('ELEVENLABS_API_KEY not set');
  const voice = opt('voice', 'sCu4YJz4SIkvqnpzbD70'); // house voice "Alex" (see header). Pass --voice=<id> to change.
  const text = sceneTexts.join(' ');
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, model_id: opt('model', 'eleven_multilingual_v2'), voice_settings: { stability: 0.38, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true, speed: Number(opt('speed', '1.15')) } }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
  const json = await res.json();
  fs.writeFileSync(path.join(voDir, `${name}.mp3`), Buffer.from(json.audio_base64, 'base64'));
  const al = json.alignment ?? json.normalized_alignment;
  // characters -> words
  const flat = []; let cur = null;
  al.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) { if (cur) { flat.push(cur); cur = null; } return; }
    if (!cur) cur = { w: '', start: al.character_start_times_seconds[i] };
    cur.w += ch; cur.end = al.character_end_times_seconds[i];
  });
  if (cur) flat.push(cur);
  // map back onto scene words (same tokenization of the same text)
  const words = []; const sceneStarts = []; let k = 0;
  sceneTexts.forEach((t, i) => {
    const ws = splitWords(t);
    sceneStarts.push(i === 0 ? 0 : Math.max(0, (flat[k]?.start ?? 0) - 0.05));
    ws.forEach((w) => { const f = flat[k++] ?? flat[flat.length - 1]; words.push({ w, start: f.start + PAD, end: f.end + PAD, scene: i }); });
  });
  for (let i = 1; i < sceneStarts.length; i++) sceneStarts[i] += PAD;
  const total = (words[words.length - 1]?.end ?? 1) + 0.6;
  return { voice: `audio/vo/${name}.mp3`, timing: { words, sceneStarts, total }, lead: PAD };
}


// ---------- import an existing take ----------
const FFMPEG = (a) => execFileSync('npx', ['remotion', 'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', ...a], { cwd: ROOT });
function hasWhisper() {
  for (const cmd of [['python3', ['-c', 'import faster_whisper']], ['uv', ['--version']]]) {
    try { execFileSync(cmd[0], cmd[1], { stdio: 'ignore' }); return cmd[0]; } catch {}
  }
  return null;
}
function whisperWords(wav) {
  const py = path.join(ROOT, 'scripts', 'align.py');
  const how = hasWhisper();
  if (!how) return null;
  const out = how === 'python3'
    ? execFileSync('python3', ['-I', py, wav], { maxBuffer: 64 << 20 })
    : execFileSync('uv', ['run', '-q', '--python', '3.11', '--with', 'faster-whisper', 'python', '-I', py, wav], { maxBuffer: 64 << 20 });
  return JSON.parse(out.toString());
}
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
// LCS alignment of script words to recognized words; unmatched words are interpolated.
function alignWords(script, heard, total) {
  const a = script.map((x) => norm(x.w)); const b = heard.map((x) => norm(x.w));
  const n = a.length; const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] && a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const t = new Array(n).fill(null);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[i] && a[i] === b[j]) { t[i] = [heard[j].start, heard[j].end]; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  // interpolate gaps between anchors
  let prev = -1;
  for (let i = 0; i <= n; i++) {
    if (i < n && !t[i]) continue;
    const s0 = prev >= 0 ? t[prev][1] : 0; const s1 = i < n ? t[i][0] : total;
    const gap = i - prev - 1;
    for (let k = 1; k <= gap; k++) { const d = (s1 - s0) / gap; t[prev + k] = [s0 + d * (k - 1), s0 + d * k * 0.95]; }
    prev = i;
  }
  return script.map((x, i) => ({ ...x, start: t[i][0], end: t[i][1] }));
}
function importAudio() {
  const src = opt('audio', '');
  if (!src || !fs.existsSync(src)) throw new Error('--audio=<file> is required for --engine=import');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-imp-'));
  const sr = 44100;
  const raw = path.join(tmp, 'raw.wav');
  FFMPEG(['-i', path.resolve(src), '-ac', '1', '-ar', String(sr), '-c:a', 'pcm_s16le', raw]);
  // 1) tighten pauses: any silence longer than --max-pause is shortened to it
  const maxPause = Number(opt('max-pause', '0.3'));
  const w = readWav(raw); const pcm = trim(w.data, sr);
  const win = Math.round(sr * 0.02); const n = pcm.length / 2; const keep = [];
  let silentRun = 0;
  for (let i = 0; i < n; i += win) {
    let peak = 0;
    for (let k = i; k < Math.min(n, i + win); k++) peak = Math.max(peak, Math.abs(pcm.readInt16LE(k * 2)));
    silentRun = peak < 500 ? silentRun + win : 0;
    if (silentRun <= maxPause * sr) keep.push(pcm.subarray(i * 2, Math.min(n, i + win) * 2));
  }
  const tight = path.join(tmp, 'tight.wav');
  writeWav(tight, sr, Buffer.concat(keep));
  // 2) pace: speed up (pitch kept) toward the reference pace
  const nWords = sceneTexts.reduce((c, t) => c + splitWords(t).length, 0);
  const tightDur = Buffer.concat(keep).length / 2 / sr;
  const target = Number(opt('pace', '3.7'));
  const tempo = Number(opt('tempo', String(Math.min(1.45, Math.max(1, target / (nWords / tightDur))))));
  const outFile = path.join(voDir, `${name}.wav`);
  FFMPEG(['-i', tight, '-filter:a', `atempo=${tempo.toFixed(3)},loudnorm=I=-16:TP=-1.5:LRA=7`, '-ar', String(sr), '-c:a', 'pcm_s16le', outFile]);
  const finalDur = readWav(outFile).data.length / 2 / sr;
  console.log(`import: ${tightDur.toFixed(1)}s after pause trim, tempo x${tempo.toFixed(2)} -> ${finalDur.toFixed(1)}s (${(nWords / finalDur).toFixed(2)} words/s)`);
  // 3) word timing
  const script = []; sceneTexts.forEach((t, i) => splitWords(t).forEach((w2) => script.push({ w: w2, scene: i })));
  let heard = null;
  try { heard = whisperWords(outFile); } catch (e) { console.warn('whisper alignment failed, spreading words evenly:', e.message.split('\n')[0]); }
  let words;
  if (heard && heard.length) {
    words = alignWords(script, heard, finalDur);
    const matched = heard.length ? Math.round((100 * words.filter((x, i) => i < heard.length).length) / script.length) : 0;
    console.log(`aligned ${script.length} script words to ${heard.length} recognized words`); void matched;
  } else {
    console.warn('no faster-whisper (install uv or `pip install faster-whisper` for exact sync); timing is estimated');
    words = []; let k = 0;
    sceneTexts.forEach((t, i) => { const ws = splitWords(t); const t0 = (k / script.length) * finalDur; k += ws.length; words.push(...spreadWords(ws, t0, (k / script.length) * finalDur, i)); });
  }
  const sceneStarts = sceneTexts.map((_, i) => (i === 0 ? 0 : Math.max(0, words.find((x) => x.scene === i).start - 0.04)));
  fs.rmSync(tmp, { recursive: true, force: true });
  return { voice: `audio/vo/${name}.wav`, timing: { words: words.map(({ w: ww, start, end, scene }) => ({ w: ww, start: +start.toFixed(3), end: +end.toFixed(3), scene })), sceneStarts, total: finalDur + 0.5 } };
}

let result;
try {
if (engine === 'elevenlabs') result = await elevenlabs();
else if (engine === 'import') result = importAudio();
else if (engine === 'say' || engine === 'espeak') result = localTts(engine);
else result = { voice: undefined, timing: estimateTiming(ep) };
} catch (e) {
  fail(`narration failed (${engine}): ${e.message}`);
}

if (result.lead) console.log(`note: ElevenLabs audio has no lead-in; timings are shifted by ${PAD}s — delay is handled by meta.voiceOffset`);
ep.meta.voice = result.voice;
if (result.lead) ep.meta.voiceOffset = PAD; else delete ep.meta.voiceOffset;
ep.timing = result.timing;
fs.writeFileSync(file, formatEpisode(ep) + '\n');
const wps = result.timing.words.length / result.timing.total;
console.log(`wrote timing for ${result.timing.words.length} words, ${ep.scenes.length} scenes, ${result.timing.total.toFixed(1)}s (${wps.toFixed(2)} words/s; references run 3.5-4.0)`);
if (result.voice) console.log(`voice -> public/${result.voice}`);
