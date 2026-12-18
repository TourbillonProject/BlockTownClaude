import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';

// Contact sheet used by scripts/review.mjs: one row per scene (start / middle / end frame of the
// FINAL render), labelled, so every cut can be checked for flaws in one image.
export type SheetProps = { rows: { label: string; images: string[]; flags: string[] }[] };
export const CELL_W = 216;
export const CELL_H = 384;

export const ReviewSheet: React.FC<SheetProps> = ({ rows }) => (
  <AbsoluteFill style={{ background: '#111', fontFamily: 'Helvetica, Arial, sans-serif', color: '#eee' }}>
    {rows.map((r, i) => (
      <div key={i} style={{ position: 'absolute', top: i * (CELL_H + 8), left: 0, display: 'flex', gap: 6, alignItems: 'center' }}>
        <div style={{ width: 300, padding: 12, fontSize: 22, lineHeight: 1.25 }}>
          <div style={{ fontWeight: 700, fontSize: 26 }}>{r.label}</div>
          {r.flags.map((f, k) => <div key={k} style={{ color: '#FF8A65', fontSize: 19, marginTop: 6 }}>! {f}</div>)}
        </div>
        {r.images.map((src, k) => <Img key={k} src={staticFile(src)} style={{ width: CELL_W, height: CELL_H, objectFit: 'cover' }} />)}
      </div>
    ))}
  </AbsoluteFill>
);
