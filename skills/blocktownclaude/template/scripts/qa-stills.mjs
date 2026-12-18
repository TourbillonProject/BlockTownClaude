#!/usr/bin/env node
// QA: renders one still per scene (mid-scene) + a contact sheet, so you can LOOK
// at every shot before spending minutes on a full render.
// usage: node scripts/qa-stills.mjs [episodes/my-ep.json] [--scale=0.4] [--at=0.5]
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEpisode, sceneFrames } from './lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--')) ?? 'episodes/example.json';
const scale = Number((args.find((a) => a.startsWith('--scale=')) ?? '--scale=0.4').split('=')[1]);
const at = Number((args.find((a) => a.startsWith('--at=')) ?? '--at=0.5').split('=')[1]);

try {
  execFileSync('node', [path.join(ROOT, 'scripts/validate.mjs'), file], { stdio: 'inherit', cwd: ROOT });
} catch {
  console.error('stills stopped: fix the ERRORs above first.');
  process.exit(1);
}
const ep = loadEpisode(path.resolve(ROOT, file));
const name = path.basename(file, '.json');
const outDir = path.join(ROOT, 'out', `${name}-stills`);
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

console.log('bundling...');
const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src/index.ts'), publicDir: path.join(ROOT, 'public') });
const composition = await selectComposition({ serveUrl, id: 'BlockTown', inputProps: ep, chromiumOptions: { gl: 'angle' } });
const { spans } = sceneFrames(ep, composition.fps);
for (const s of spans) {
  const frame = Math.min(composition.durationInFrames - 1, s.from + Math.floor(s.duration * at));
  const output = path.join(outDir, `scene-${String(s.index + 1).padStart(2, '0')}.jpg`);
  await renderStill({ serveUrl, composition, inputProps: ep, frame, output, imageFormat: 'jpeg', jpegQuality: 85, scale, chromiumOptions: { gl: 'angle' } });
  console.log(`scene ${s.index + 1}/${spans.length} "${ep.scenes[s.index].id}" frame ${frame} -> ${path.relative(ROOT, output)}`);
}
// Contact sheet (5 columns). Needs a full ffmpeg on PATH (Remotion's bundled ffmpeg has no tile filter).
// If none is installed, just open the per-scene JPGs one by one.
const cols = 5;
const rows = Math.ceil(spans.length / cols);
try {
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '1', '-i', path.join(outDir, 'scene-%02d.jpg'), '-vf', `tile=${cols}x${rows}`, '-frames:v', '1', path.join(outDir, 'contact-sheet.jpg')], { stdio: 'inherit' });
  console.log('contact sheet ->', path.relative(ROOT, path.join(outDir, 'contact-sheet.jpg')));
} catch {
  console.log(`(no system ffmpeg: skipped contact sheet; view ${path.relative(ROOT, outDir)}/scene-*.jpg individually)`);
}
