#!/usr/bin/env node
// Lints an episode against the BlockTown format rules measured from the reference reels.
// Errors block rendering; warnings are craft advice. usage: node scripts/validate.mjs episodes/x.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getTiming, loadEpisode, splitWords } from './lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.resolve(ROOT, process.argv[2] ?? 'episodes/example.json');
const ep = loadEpisode(file);
const errors = []; const warns = [];
const E = (m) => errors.push(m); const W = (m) => warns.push(m);

const SETS = ['street', 'market', 'interior', 'field', 'sea', 'sky', 'vault'];
const TIMES = ['day', 'dusk', 'night'];
const SHOTS = ['wide', 'medium', 'close', 'extreme'];
const MOVES = ['static', 'pushIn', 'pullOut', 'panLeft', 'panRight', 'orbit', 'tiltUp', 'whip', 'shake'];
const EXPR = ['neutral', 'happy', 'laugh', 'shocked', 'sad', 'smug', 'angry', 'worried', 'sleepy', 'wink'];
const POSES = ['idle', 'wave', 'point', 'think', 'shrug', 'armsUp', 'hold', 'facepalm'];
const ITEMS = ['coin', 'bread', 'potato', 'card', 'bag', 'box', 'phone', 'comb', 'none'];
const HAIR = ['bald', 'short', 'curly', 'long', 'bun', 'wig', 'spiky'];
const HATS = ['none', 'cap', 'tricorn', 'captain', 'helmet', 'beanie', 'crown', 'tophat', 'hardhat'];
const PROPS = ['sign', 'crate', 'barrel', 'coinPile', 'lamp', 'tree', 'table', 'screen', 'pedestal', 'ship', 'plane', 'truck', 'house', 'fence', 'calendar', 'bigItem'];
const SFX = ['whoosh', 'pop', 'ding', 'boom', 'tick', 'cash', 'none'];
const OVL = ['equation', 'stamp', 'counter', 'title'];
const oneOf = (v, list, where) => { if (v !== undefined && !list.includes(v)) E(`${where}: "${v}" is not one of ${list.join('|')}`); };

if (!ep.meta?.title) E('meta.title missing');
oneOf(ep.meta?.format, ['series', 'explainer', 'history'], 'meta.format');
oneOf(ep.meta?.captionStyle, ['punch', 'clean'], 'meta.captionStyle');
if (!ep.cast || !Object.keys(ep.cast).length) E('cast is empty');
for (const [id, c] of Object.entries(ep.cast ?? {})) {
  oneOf(c.hair, HAIR, `cast.${id}.hair`); oneOf(c.hat, HATS, `cast.${id}.hat`);
  if (c.height !== undefined && (c.height < 0.6 || c.height > 1.4)) W(`cast.${id}.height ${c.height} is outside 0.6-1.4`);
}
if (!Array.isArray(ep.scenes) || ep.scenes.length < 3) E('need at least 3 scenes');
const ids = new Set();
(ep.scenes ?? []).forEach((s, i) => {
  const at = `scenes[${i}] "${s.id}"`;
  if (!s.id) E(`scenes[${i}] missing id`); else if (ids.has(s.id)) E(`${at}: duplicate id`); else ids.add(s.id);
  if (!s.text?.trim()) E(`${at}: text (narration) is empty`);
  oneOf(s.set, SETS, `${at}.set`); if (!s.set) E(`${at}: set missing`);
  oneOf(s.time, TIMES, `${at}.time`);
  oneOf(s.camera?.shot, SHOTS, `${at}.camera.shot`); oneOf(s.camera?.move, MOVES, `${at}.camera.move`);
  oneOf(s.sfx, SFX, `${at}.sfx`); oneOf(s.overlay?.type, OVL, `${at}.overlay.type`);
  if (s.camera?.target && !(s.actors ?? []).some((a) => a.id === s.camera.target)) E(`${at}: camera.target "${s.camera.target}" is not an actor in this scene`);
  (s.actors ?? []).forEach((a, j) => {
    if (!ep.cast?.[a.id]) E(`${at}.actors[${j}]: "${a.id}" not in cast`);
    oneOf(a.expression, EXPR, `${at}.actors[${j}].expression`); oneOf(a.pose, POSES, `${at}.actors[${j}].pose`); oneOf(a.item, ITEMS, `${at}.actors[${j}].item`);
    if (a.x !== undefined && Math.abs(a.x) > 4) W(`${at}.actors[${j}].x=${a.x} likely off-screen (keep within ±2.5)`);
    if (a.pose === 'hold' && (!a.item || a.item === 'none')) W(`${at}.actors[${j}]: pose "hold" without an item`);
  });
  (s.props ?? []).forEach((p, j) => oneOf(p.type, PROPS, `${at}.props[${j}].type`));
  if (!(s.actors ?? []).length && !(s.props ?? []).length) W(`${at}: no actors and no props (empty shot)`);
  const n = splitWords(s.text ?? '').length;
  if (n > 16) W(`${at}: ${n} words in one shot; the references cut every ~2s (6-9 words). Split it.`);
  for (const h of s.highlight ?? []) if (!(s.text ?? '').toLowerCase().includes(h.toLowerCase())) W(`${at}: highlight "${h}" is not in the text`);
});

const timing = getTiming(ep);
const total = timing.total;
const first = ep.scenes?.[0];
if (first && splitWords(first.text).length > 14) W(`hook (scene 1) is ${splitWords(first.text).length} words; land the hook in <= 3s (~12 words)`);
if (total < 15) W(`total ${total.toFixed(1)}s is short; references are 25-90s`);
if (total > 95) W(`total ${total.toFixed(1)}s is long for a reel; references max ~88s`);
const avgShot = total / (ep.scenes?.length || 1);
if (avgShot > 3.2) W(`average shot ${avgShot.toFixed(1)}s; references average 1.2-2.3s. Add cuts.`);
const sets = new Set((ep.scenes ?? []).map((s) => s.set));
if ((ep.scenes ?? []).length > 8 && sets.size < 2) W('only one set used; vary locations (references use 3-6)');
const closeShots = (ep.scenes ?? []).filter((s) => ['close', 'extreme'].includes(s.camera?.shot)).length;
if ((ep.scenes ?? []).length >= 6 && closeShots === 0) W('no close-ups: reaction close-ups are a core beat of the format');
if (!ep.meta?.cta && ep.meta?.format !== 'explainer') W('no meta.cta: references end on a comment/follow prompt');
const last = ep.scenes?.[ep.scenes.length - 1]?.text ?? '';
if (!/(because|but|so)\W*\.{0,3}\s*$/i.test(last) && ep.meta?.format === 'series') W('series episodes end on an open loop ("...because...") so the reel replays into the hook');
for (const a of [ep.meta?.voice, ep.meta?.music]) if (a && !fs.existsSync(path.join(ROOT, 'public', a))) E(`audio file public/${a} does not exist (run npm run setup / npm run narrate)`);

for (const w of warns) console.log('  warn  ' + w);
for (const e of errors) console.log('  ERROR ' + e);
console.log(`${path.basename(file)}: ${ep.scenes?.length ?? 0} scenes, ${total.toFixed(1)}s, avg shot ${avgShot.toFixed(2)}s, ${errors.length} error(s), ${warns.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
