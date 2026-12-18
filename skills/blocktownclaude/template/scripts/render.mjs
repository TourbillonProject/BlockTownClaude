#!/usr/bin/env node
// Full render: validates, bundles once, renders H.264 1080x1920 MP4 to out/<episode>.mp4
// usage: node scripts/render.mjs episodes/my-ep.json [--scale=1] [--crf=18] [--frames=0-90]
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEpisode } from './lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).split('=').slice(1).join('=');
const file = args.find((a) => !a.startsWith('--')) ?? 'episodes/example.json';

try {
  execFileSync('node', [path.join(ROOT, 'scripts/validate.mjs'), file], { stdio: 'inherit', cwd: ROOT });
} catch {
  console.error('render stopped: fix the ERRORs above first.');
  process.exit(1);
}
const ep = loadEpisode(path.resolve(ROOT, file));
if (!ep.timing) console.warn('! no timing yet: run `npm run narrate -- ' + file + '` first for real voice + sync. Rendering with estimated timing.');

const name = path.basename(file, '.json');
const out = path.join(ROOT, 'out', `${name}.mp4`);
fs.mkdirSync(path.dirname(out), { recursive: true });
console.log('bundling...');
const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src/index.ts'), publicDir: path.join(ROOT, 'public') });
const composition = await selectComposition({ serveUrl, id: 'BlockTown', inputProps: ep, chromiumOptions: { gl: 'angle' } });
const fr = opt('frames', '');
const frameRange = fr ? fr.split('-').map(Number) : null;
let last = -1;
await renderMedia({
  serveUrl, composition, inputProps: ep, codec: 'h264', outputLocation: out,
  crf: Number(opt('crf', '18')), pixelFormat: 'yuv420p', scale: Number(opt('scale', '1')),
  imageFormat: 'jpeg', jpegQuality: 92, chromiumOptions: { gl: 'angle' }, audioBitrate: '192k',
  ...(frameRange ? { frameRange } : {}),
  onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; process.stdout.write(`${p * 10}% `); } },
});
console.log(`\ndone -> ${path.relative(ROOT, out)}  (${(composition.durationInFrames / composition.fps).toFixed(1)}s, ${composition.width}x${composition.height}@${composition.fps})`);

// Kevin MacLeod tracks are CC BY 4.0: remind the user to credit the one this reel uses.
const CREDIT = { 'mystery.mp3': 'Investigations', 'war.mp3': 'Impending Boom', 'suspense.mp3': 'Hidden Agenda', 'comedy.mp3': 'Monkeys Spinning Monkeys', 'sneaky.mp3': 'Sneaky Snitch', 'sad.mp3': 'Heartbreaking', 'epic.mp3': 'Heroic Age', 'tense.mp3': 'Gloom Horizon', 'action.mp3': 'Prelude and Action', 'uplifting.mp3': 'Wallpaper', 'oldtime.mp3': 'The Entertainer', 'calm.mp3': 'Easy Lemon' }[path.basename(ep.meta.music ?? '')];
if (CREDIT) console.log(`\nMusic credit for your post caption (required, CC BY 4.0):\n  "${CREDIT}" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 http://creativecommons.org/licenses/by/4.0/`);
