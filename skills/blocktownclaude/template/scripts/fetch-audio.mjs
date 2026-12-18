#!/usr/bin/env node
// Downloads the free, properly licensed music + sound effects BlockTown uses, trims/normalizes
// them into public/audio/, and writes public/audio/CREDITS.md. Runs from `npm run setup`.
// Every source is CC0 (no credit needed) except Kevin MacLeod's music (CC BY 4.0: credit him in
// the post caption - render.mjs prints the exact line). If a download fails, the synthesized
// fallback from make-audio.mjs stays in place, so offline setups still work.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const A = path.join(ROOT, 'public', 'audio');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-audio-'));
const OGA = 'https://opengameart.org/sites/default/files/';
const KM = 'https://incompetech.com/music/royalty-free/mp3-royaltyfree/';

// [output, source url, zip member or null, {start, max seconds}, credit]
const SFX = [
  ['sfx/whoosh.wav', `${OGA}sfx_100_v2.zip`, 'sfx100v2_air_02.ogg', { max: 1.1 }, 'CC0 - "100 CC0 SFX #2" by rubberduck, opengameart.org/content/100-cc0-sfx-2'],
  ['sfx/pop.wav', `${OGA}100-CC0-SFX_0.zip`, 'plop_01.ogg', { max: 0.4 }, 'CC0 - "100 CC0 SFX" by rubberduck, opengameart.org/content/100-cc0-sfx'],
  ['sfx/ding.wav', `${OGA}100-CC0-SFX_0.zip`, 'bell_01.ogg', { max: 1.4 }, 'CC0 - "100 CC0 SFX" by rubberduck'],
  ['sfx/boom.wav', `${OGA}cannon_fire_0.ogg`, null, { max: 3.2 }, 'CC0 - "Cannon Fire", opengameart.org/content/cannon-fire'],
  ['sfx/explosion.wav', `${OGA}100-CC0-SFX_0.zip`, 'explosion.ogg', { max: 1 }, 'CC0 - "100 CC0 SFX" by rubberduck'],
  ['sfx/tick.wav', `${OGA}Timetick.ogg`, null, { max: 0.6 }, 'CC0 - "Clock tick", opengameart.org/content/clock-tick-0'],
  ['sfx/cash.wav', `${OGA}coinsounds011015.wav`, null, { max: 1.2 }, 'CC0 - "Coin sounds", opengameart.org/content/coin-sounds'],
  ['sfx/thunder.wav', `${OGA}sfx_100_v2.zip`, 'sfx100v2_thunder_01.ogg', { max: 5.3 }, 'CC0 - "100 CC0 SFX #2" by rubberduck'],
  ['sfx/gunshot.wav', `${OGA}100-CC0-SFX_0.zip`, 'shot_01.ogg', { max: 0.9 }, 'CC0 - "100 CC0 SFX" by rubberduck'],
  ['sfx/gong.wav', `${OGA}100-CC0-SFX_0.zip`, 'gong_01.ogg', { max: 1.5 }, 'CC0 - "100 CC0 SFX" by rubberduck'],
  ['sfx/glass.wav', `${OGA}100-CC0-SFX_0.zip`, 'glass_01.ogg', { max: 0.5 }, 'CC0 - "100 CC0 SFX" by rubberduck'],
  ['sfx/slam.wav', `${OGA}100-CC0-SFX_0.zip`, 'slam_01.ogg', { max: 0.6 }, 'CC0 - "100 CC0 SFX" by rubberduck'],
  ['sfx/engine.wav', `${OGA}generic_car_startengine.wav`, null, { max: 3 }, 'CC0 - "Car engine start 01", opengameart.org/content/car-engine-start-01'],
  ['sfx/crowd.wav', `${OGA}crowd_shouting_0.ogg`, null, { max: 4 }, 'CC0 - "Crowd shouting/speaking ambience", opengameart.org/content/crowd-shoutingspeaking-ambience'],
  ['sfx/heartbeat.wav', `${OGA}heartbeat.mp3_.flac`, null, { max: 1.6 }, 'CC0 - "Heartbeat single sound", opengameart.org/content/heartbeat-single-sound'],
  ['sfx/typewriter.wav', `${OGA}typewriter1.wav`, null, { max: 2 }, 'CC0 - "Typewriter sounds", opengameart.org/content/typewriter-sounds'],
  ['sfx/applause.wav', `${OGA}applause-clapping-church-crowd-immersive.wav`, null, { max: 4 }, 'CC0 - "Applause in a large hall", opengameart.org/content/applause-in-a-large-hall-or-church'],
  ['sfx/hooves.wav', `${OGA}Trot.ogg`, null, { max: 3 }, 'CC0 - "Horse trotting", opengameart.org/content/horse-trotting'],
  ['sfx/camera.wav', `${OGA}photo.ogg`, null, { max: 0.8 }, 'CC0 - "Camera", opengameart.org/content/camera'],
  ['sfx/footsteps.wav', `${OGA}sfx_100_v2.zip`, 'sfx100v2_footstep_01.ogg', { max: 1.2 }, 'CC0 - "100 CC0 SFX #2" by rubberduck'],
  ['sfx/door.wav', `${OGA}100-CC0-SFX_0.zip`, 'door_01.ogg', { max: 1.2 }, 'CC0 - "100 CC0 SFX" by rubberduck'],
  ['sfx/clang.wav', `${OGA}sfx_100_v2.zip`, 'sfx100v2_metal_hit_01.ogg', { max: 1.2 }, 'CC0 - "100 CC0 SFX #2" by rubberduck'],
  ['ambience/crowd.wav', `${OGA}crowd_shouting_0.ogg`, null, null, 'CC0 - "Crowd shouting/speaking ambience", opengameart.org/content/crowd-shoutingspeaking-ambience'],
  ['ambience/rain.wav', `${OGA}amb_rain_loop_1_0.mp3`, null, null, 'CC0 - "amb rain loop 1", opengameart.org/content/amb-rain-loop-1'],
  ['ambience/storm.wav', `${OGA}rain-thunder.ogg`, null, null, 'CC0 - "Rain long thunder", opengameart.org/content/rain-long-thunder'],
];
const KMC = (t) => `"${t}" Kevin MacLeod (incompetech.com) Licensed under Creative Commons: By Attribution 4.0 License http://creativecommons.org/licenses/by/4.0/`;
const MUSIC = [
  ['music/mystery.mp3', 'Investigations', 'history / explainer (curious, light)'],
  ['music/war.mp3', 'Impending Boom', 'war, disasters, big drama'],
  ['music/suspense.mp3', 'Hidden Agenda', 'schemes, heists, plotting'],
  ['music/comedy.mp3', 'Monkeys Spinning Monkeys', 'series / comedy (bouncy)'],
  ['music/sneaky.mp3', 'Sneaky Snitch', 'mischief, sneaky comedy'],
  ['music/sad.mp3', 'Heartbreaking', 'loss, tragedy, endings'],
  ['music/epic.mp3', 'Heroic Age', 'triumph, battles, big reveals'],
  ['music/tense.mp3', 'Gloom Horizon', 'dread, countdowns, mysteries'],
  ['music/action.mp3', 'Prelude and Action', 'chases, fast sequences'],
  ['music/uplifting.mp3', 'Wallpaper', 'success stories, inventions'],
  ['music/oldtime.mp3', 'The Entertainer', '1900s-1920s, silent-film comedy'],
  ['music/calm.mp3', 'Easy Lemon', 'explainers, calm facts'],
];

const ff = (args) => execFileSync('npx', ['remotion', 'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', ...args], { cwd: ROOT });
const cache = new Map();
async function download(url) {
  if (cache.has(url)) return cache.get(url);
  const file = path.join(TMP, decodeURIComponent(path.basename(new URL(url).pathname)));
  const UA = 'BlockTownClaude/1.0 (free audio setup)';
  try {
    // curl first: some hosts stall Node's fetch (IPv6/handshake) but work fine with curl
    execFileSync('curl', ['-sSL', '--fail', '--retry', '4', '--retry-all-errors', '--connect-timeout', '20', '-A', UA, '-o', file, url]);
  } catch {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  cache.set(url, file);
  return file;
}
function unzipMember(zip, member) {
  const out = path.join(TMP, `${path.basename(zip)}-${member}`);
  // `unzip` ships with macOS and most Linux distros; Windows users: use Git Bash or WSL
  const listing = execFileSync('unzip', ['-Z1', zip]).toString().split('\n');
  const entry = listing.find((l) => l.endsWith('/' + member) || l === member);
  if (!entry) throw new Error(`${member} not in ${path.basename(zip)}`);
  fs.writeFileSync(out, execFileSync('unzip', ['-p', zip, entry], { maxBuffer: 64 << 20 }));
  return out;
}
// decode -> trim leading silence -> cap length with a short fade -> peak-normalize to -1 dBFS
function processSfx(src, dest, { max }) {
  const raw = path.join(TMP, 'raw.wav');
  ff(['-i', src, '-ac', '2', '-ar', '44100', '-c:a', 'pcm_s16le', raw]);
  const b = fs.readFileSync(raw);
  const dataAt = b.indexOf('data') + 8;
  const pcm = b.subarray(dataAt);
  const frames = pcm.length / 4;
  let start = 0;
  while (start < frames && Math.abs(pcm.readInt16LE(start * 4)) < 600 && Math.abs(pcm.readInt16LE(start * 4 + 2)) < 600) start++;
  start = Math.max(0, start - 200);
  const len = Math.min(frames - start, Math.round(max * 44100));
  let peak = 1;
  for (let i = 0; i < len * 2; i++) peak = Math.max(peak, Math.abs(pcm.readInt16LE((start * 2 + i) * 2)));
  const gain = (32767 * 0.89) / peak;
  const out = Buffer.alloc(len * 4);
  const fade = Math.min(len, Math.round(0.08 * 44100));
  for (let f = 0; f < len; f++) {
    const env = f > len - fade ? (len - f) / fade : 1;
    for (let c = 0; c < 2; c++) out.writeInt16LE(Math.round(pcm.readInt16LE(((start + f) * 2 + c) * 2) * gain * env), (f * 2 + c) * 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + out.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(44100 * 4, 28); h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(out.length, 40);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.concat([h, out]));
}

const credits = ['# Audio credits', '', 'Generated by `scripts/fetch-audio.mjs`. Keep this file with your project.', '', '## Music (CC BY 4.0 - credit required)', ''];
const sfxCredits = ['', '## Sound effects (CC0 - no credit required, listed for transparency)', ''];
let ok = 0;
let failed = 0;
for (const [out, title, use] of MUSIC) {
  try {
    const f = await download(KM + encodeURIComponent(title) + '.mp3');
    fs.mkdirSync(path.dirname(path.join(A, out)), { recursive: true });
    fs.copyFileSync(f, path.join(A, out));
    credits.push(`- \`${out}\` (${use}): ${KMC(title)}`);
    ok++;
  } catch (e) { failed++; console.warn(`  skip ${out}: ${e.message}`); }
}
for (const [out, url, member, opts, credit] of SFX) {
  try {
    let f = await download(url);
    if (member) f = unzipMember(f, member);
    const dest = path.join(A, out);
    if (opts) processSfx(f, dest, opts);
    else { fs.mkdirSync(path.dirname(dest), { recursive: true }); ff(['-i', f, '-ac', '1', '-ar', '32000', '-c:a', 'pcm_s16le', dest]); }
    sfxCredits.push(`- \`${out}\`: ${credit}`);
    ok++;
  } catch (e) { failed++; console.warn(`  skip ${out}: ${e.message} (synthesized fallback kept)`); }
}
fs.writeFileSync(path.join(A, 'CREDITS.md'), credits.concat(sfxCredits).join('\n') + '\n');
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`free audio: ${ok} files ready, ${failed} skipped -> public/audio (credits in public/audio/CREDITS.md)`);
