import type { Episode, WordTiming } from './types';

// Measured from the 5 reference reels: narration runs 3.5-4.0 words/second.
export const WORDS_PER_SECOND = 3.6;
export const TAIL_SECONDS = 0.6; // breathing room after last word

export const splitWords = (text: string) => text.trim().split(/\s+/).filter(Boolean);

// If narrate.mjs has not run yet, estimate timings so the studio preview still works.
export function getTiming(ep: Episode): { words: WordTiming[]; sceneStarts: number[]; total: number } {
  if (ep.timing && ep.timing.words.length > 0) return ep.timing;
  const words: WordTiming[] = [];
  const sceneStarts: number[] = [];
  let t = 0.15;
  ep.scenes.forEach((s, i) => {
    sceneStarts.push(i === 0 ? 0 : t);
    const ws = splitWords(s.text);
    const per = 1 / WORDS_PER_SECOND;
    const sceneMin = s.minSeconds ?? 0;
    const sceneStart = t;
    ws.forEach((w) => {
      // punctuation = tiny pause, long words take longer
      const len = per * (0.75 + Math.min(w.length, 12) / 24);
      words.push({ w, start: t, end: t + len * 0.92, scene: i });
      t += len + (/[,;:]$/.test(w) ? 0.12 : /[.!?…]$/.test(w) ? 0.22 : 0);
    });
    if (t - sceneStart < sceneMin) t = sceneStart + sceneMin;
  });
  return { words, sceneStarts, total: t + TAIL_SECONDS };
}

export type SceneSpan = { index: number; from: number; duration: number };

export function sceneSpans(ep: Episode, fps: number): { spans: SceneSpan[]; totalFrames: number } {
  const timing = getTiming(ep);
  // the CTA end card plays AFTER the last word (holding the last shot), never over the payoff line
  const ctaSeconds = ep.meta.cta ? ep.meta.cta.seconds ?? 3.5 : 0;
  const totalFrames = Math.max(1, Math.ceil((timing.total + ctaSeconds) * fps));
  const starts = timing.sceneStarts.map((s) => Math.round(s * fps));
  const spans = starts.map((from, i) => {
    const to = i + 1 < starts.length ? starts[i + 1] : totalFrames;
    return { index: i, from, duration: Math.max(1, to - from) };
  });
  return { spans, totalFrames };
}

// Caption chunks: 1-3 words, max ~14 characters, never crossing a scene cut.
export type Chunk = { text: string[]; start: number; end: number; scene: number };
export function captionChunks(words: WordTiming[], maxChars = 14, maxWords = 2): Chunk[] {
  const chunks: Chunk[] = [];
  let cur: Chunk | null = null;
  for (const w of words) {
    const len = cur ? cur.text.join(' ').length + 1 + w.w.length : w.w.length;
    const breakBefore =
      !cur || cur.scene !== w.scene || cur.text.length >= maxWords || len > maxChars || /[.!?,…:;]$/.test(cur.text[cur.text.length - 1]);
    if (breakBefore) {
      if (cur) chunks.push(cur);
      cur = { text: [w.w], start: w.start, end: w.end, scene: w.scene };
    } else if (cur) {
      cur.text.push(w.w);
      cur.end = w.end;
    }
  }
  if (cur) chunks.push(cur);
  // each chunk stays until the next one starts (no empty flicker)
  for (let i = 0; i < chunks.length - 1; i++) chunks[i].end = Math.max(chunks[i].end, chunks[i + 1].start);
  return chunks;
}

// Deterministic lightning strikes inside storm scenes (scene-local frames). Shared by the 3D
// lightning, the screen flash and the thunder audio so they always line up.
export const strikeFrames = (duration: number) => [10, 58, 112, 170].filter((f) => f < duration - 6);
