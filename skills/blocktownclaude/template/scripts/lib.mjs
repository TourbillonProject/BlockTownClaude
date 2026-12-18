// Shared helpers for the Node scripts (mirror of src/lib/timing.ts estimate logic).
import fs from 'node:fs';

export const WORDS_PER_SECOND = 3.6;
export const TAIL_SECONDS = 0.6;

export function loadEpisode(file) {
  if (!fs.existsSync(file)) throw new Error(`Episode not found: ${file}`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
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
  const totalFrames = Math.max(1, Math.ceil(timing.total * fps));
  const starts = timing.sceneStarts.map((s) => Math.round(s * fps));
  const spans = starts.map((from, i) => ({ index: i, from, duration: Math.max(1, (i + 1 < starts.length ? starts[i + 1] : totalFrames) - from) }));
  return { spans, totalFrames };
}
