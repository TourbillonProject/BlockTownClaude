// Shared helpers for the Node scripts (mirror of src/lib/timing.ts estimate logic).
import fs from 'node:fs';

export const WORDS_PER_SECOND = 3.6;
export const TAIL_SECONDS = 0.6;

// prints one clear line instead of a stack trace and exits
export function fail(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}

export function loadEpisode(file) {
  if (!fs.existsSync(file)) fail(`episode not found: ${file}`);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    fail(`${file} is not valid JSON (${e.message})`);
  }
}

// Keeps the episode readable after scripts write to it: leaf objects/arrays that fit on one
// line stay on one line (scenes do not explode into 25 lines each).
export function formatEpisode(value, indent = '') {
  const one = JSON.stringify(value);
  if (value === null || typeof value !== 'object' || one.length + indent.length <= 110) return one;
  const next = indent + '  ';
  if (Array.isArray(value)) return `[\n${value.map((v) => next + formatEpisode(v, next)).join(',\n')}\n${indent}]`;
  return `{\n${Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => `${next}${JSON.stringify(k)}: ${formatEpisode(v, next)}`).join(',\n')}\n${indent}}`;
}

export const splitWords = (t) => t.trim().split(/\s+/).filter(Boolean);

export function estimateTiming(ep) {
  const words = []; const sceneStarts = []; let t = 0.15;
  ep.scenes.forEach((s, i) => {
    sceneStarts.push(i === 0 ? 0 : t);
    const start = t;
    for (const w of splitWords(s.text)) {
      const len = (1 / WORDS_PER_SECOND) * (0.75 + Math.min(w.length, 12) / 24);
      words.push({ w, start: t, end: t + len * 0.92, scene: i });
      t += len + (/[,;:]$/.test(w) ? 0.12 : /[.!?…]$/.test(w) ? 0.22 : 0);
    }
    if (t - start < (s.minSeconds ?? 0)) t = start + s.minSeconds;
  });
  return { words, sceneStarts, total: t + TAIL_SECONDS };
}

export function getTiming(ep) {
  return ep.timing && ep.timing.words?.length ? ep.timing : estimateTiming(ep);
}

export function sceneFrames(ep, fps = ep.meta?.fps ?? 30) {
  const timing = getTiming(ep);
  const ctaSeconds = ep.meta?.cta ? ep.meta.cta.seconds ?? 3.5 : 0;
  const totalFrames = Math.max(1, Math.ceil((timing.total + ctaSeconds) * fps));
  const starts = timing.sceneStarts.map((s) => Math.round(s * fps));
  const spans = starts.map((from, i) => ({ index: i, from, duration: Math.max(1, (i + 1 < starts.length ? starts[i + 1] : totalFrames) - from) }));
  return { spans, totalFrames };
}
