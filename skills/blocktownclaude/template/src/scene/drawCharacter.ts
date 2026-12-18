// Procedural 2D "cutout" character drawn on a Canvas2D, used as a texture on a
// billboard plane inside the 3D set. This is the signature BlockTown look:
// big round off-white head, thick dark outline, tiny stick limbs, flat colors.
import type { CastMember, Expression, Item, Pose } from '../lib/types';

export const CW = 512;
export const CH = 800;

const INK = '#1c1b22';
const LINE = 11;

export type DrawState = {
  expression: Expression;
  pose: Pose;
  item: Item;
  mouthOpen: number; // 0..1
  blink: boolean;
  facing: 1 | -1;
};

const HEAD = { x: 256, y: 232, r: 168 };
const SHOULDER_L = { x: 182, y: 430 };
const SHOULDER_R = { x: 330, y: 430 };

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fillStroke(ctx: CanvasRenderingContext2D, fill: string, lw = LINE) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lw;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function shade(hex: string, amt: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

// ---------- limbs ----------
// Arm: a sleeve in the outfit color with an ink outline, cuff band and a mitten hand with a thumb
// (the reference look), or the old thin ink stick arm with `arms: "stick"`.
type ArmStyle = { sleeve: string | null; hand: string };
let ARM: ArmStyle = { sleeve: null, hand: INK };
function arm(ctx: CanvasRenderingContext2D, s: { x: number; y: number }, hand: { x: number; y: number }, bend: number) {
  const mx = (s.x + hand.x) / 2;
  const my = (s.y + hand.y) / 2;
  const dx = hand.x - s.x;
  const dy = hand.y - s.y;
  const len = Math.hypot(dx, dy) || 1;
  const ex = mx + (-dy / len) * bend;
  const ey = my + (dx / len) * bend;
  const path = () => { ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.quadraticCurveTo(ex, ey, hand.x, hand.y); };
  ctx.lineCap = 'round';
  if (ARM.sleeve) {
    path(); ctx.lineWidth = 38; ctx.strokeStyle = INK; ctx.stroke();
    path(); ctx.lineWidth = 26; ctx.strokeStyle = ARM.sleeve; ctx.stroke();
    // cuff just before the hand
    const t = 0.86;
    const cx = (1 - t) * (1 - t) * s.x + 2 * (1 - t) * t * ex + t * t * hand.x;
    const cy = (1 - t) * (1 - t) * s.y + 2 * (1 - t) * t * ey + t * t * hand.y;
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); fillStroke(ctx, shade(ARM.sleeve, -35), 6);
  } else {
    path(); ctx.lineWidth = 15; ctx.strokeStyle = INK; ctx.stroke();
  }
  // mitten hand: palm + thumb, angled along the arm
  const ang = Math.atan2(hand.y - ey, hand.x - ex);
  ctx.save(); ctx.translate(hand.x, hand.y); ctx.rotate(ang);
  if (ARM.sleeve) {
    ctx.beginPath(); ctx.ellipse(4, 0, 22, 19, 0, 0, Math.PI * 2); fillStroke(ctx, ARM.hand, 6);
    ctx.beginPath(); ctx.ellipse(-2, -17, 9, 12, -0.5, 0, Math.PI * 2); fillStroke(ctx, ARM.hand, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.ellipse(8, -6, 7, 4, 0.3, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
  }
  ctx.restore();
}

function handsFor(pose: Pose): { l: { x: number; y: number }; r: { x: number; y: number }; bl: number; br: number } {
  switch (pose) {
    case 'wave': return { l: { x: 150, y: 580 }, r: { x: 430, y: 270 }, bl: 10, br: -40 };
    case 'point': return { l: { x: 150, y: 580 }, r: { x: 496, y: 405 }, bl: 10, br: 0 };
    case 'think': return { l: { x: 250, y: 520 }, r: { x: 300, y: 392 }, bl: -30, br: -60 };
    case 'shrug': return { l: { x: 92, y: 392 }, r: { x: 420, y: 392 }, bl: 50, br: -50 };
    case 'armsUp': return { l: { x: 108, y: 232 }, r: { x: 404, y: 232 }, bl: 30, br: -30 };
    case 'hold': return { l: { x: 220, y: 520 }, r: { x: 292, y: 520 }, bl: -40, br: 40 };
    case 'facepalm': return { l: { x: 150, y: 580 }, r: { x: 300, y: 262 }, bl: 10, br: -70 };
    default: return { l: { x: 150, y: 590 }, r: { x: 362, y: 590 }, bl: 12, br: -12 };
  }
}

// ---------- items ----------
export function drawItem(ctx: CanvasRenderingContext2D, item: Item, x: number, y: number, s = 1) {
  if (item === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  switch (item) {
    case 'coin':
      ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); fillStroke(ctx, '#F7C531', 8);
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.strokeStyle = '#C98E12'; ctx.stroke();
      ctx.beginPath(); ctx.arc(-12, -14, 8, 0, Math.PI * 2); ctx.fillStyle = '#FFF4C2'; ctx.fill();
      break;
    case 'bread':
      ctx.beginPath(); ctx.ellipse(0, 0, 70, 38, 0, 0, Math.PI * 2); fillStroke(ctx, '#E0A458', 8);
      ctx.lineWidth = 6; ctx.strokeStyle = '#A8672A';
      for (const dx of [-30, 0, 30]) { ctx.beginPath(); ctx.moveTo(dx - 10, -18); ctx.lineTo(dx + 10, 10); ctx.stroke(); }
      break;
    case 'potato':
      ctx.beginPath(); ctx.ellipse(0, 0, 66, 44, -0.2, 0, Math.PI * 2); fillStroke(ctx, '#C8913F', 8);
      ctx.fillStyle = '#8A5A22';
      for (const [dx, dy] of [[-30, -10], [10, 14], [28, -16], [-6, -22]]) { ctx.beginPath(); ctx.arc(dx, dy, 5, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'card':
      rr(ctx, -62, -40, 124, 80, 10); fillStroke(ctx, '#3550C8', 7);
      ctx.fillStyle = '#F4D35E'; ctx.fillRect(-46, -16, 28, 20);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-46, 18, 80, 7);
      break;
    case 'bag':
      ctx.beginPath(); ctx.ellipse(0, 10, 56, 54, 0, 0, Math.PI * 2); fillStroke(ctx, '#D9B26F', 8);
      ctx.beginPath(); ctx.moveTo(-20, -40); ctx.lineTo(20, -40); ctx.lineTo(10, -54); ctx.lineTo(-10, -54); ctx.closePath(); fillStroke(ctx, '#D9B26F', 7);
      ctx.fillStyle = INK; ctx.font = 'bold 54px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 14);
      break;
    case 'box':
      rr(ctx, -58, -48, 116, 96, 6); fillStroke(ctx, '#C98F55', 8);
      ctx.lineWidth = 6; ctx.strokeStyle = '#8A5A2B'; ctx.beginPath(); ctx.moveTo(-58, -14); ctx.lineTo(58, -14); ctx.stroke();
      break;
    case 'phone':
      rr(ctx, -34, -60, 68, 120, 12); fillStroke(ctx, '#2a2a33', 7);
      ctx.fillStyle = '#5BC8F5'; ctx.fillRect(-24, -46, 48, 88);
      break;
    case 'comb':
      rr(ctx, -70, -16, 140, 26, 6); fillStroke(ctx, '#E6B422', 6);
      ctx.lineWidth = 5; ctx.strokeStyle = INK;
      for (let i = -60; i <= 60; i += 14) { ctx.beginPath(); ctx.moveTo(i, 10); ctx.lineTo(i, 34); ctx.stroke(); }
      break;
  }
  ctx.restore();
}

// ---------- hair & hats ----------
function drawHairBack(ctx: CanvasRenderingContext2D, c: CastMember) {
  const col = c.hairColor ?? '#6B3E1F';
  const { x, y, r } = HEAD;
  if (c.hair === 'long') {
    rr(ctx, x - r - 14, y - 40, 2 * r + 28, 230, 60); fillStroke(ctx, col);
  }
  if (c.hair === 'wig') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.ellipse(x + side * (r - 6), y - 10 + i * 52, 42, 30, 0, 0, Math.PI * 2); fillStroke(ctx, col === '#6B3E1F' ? '#EDE3CF' : col, 8);
      }
    }
  }
}

function drawHairFront(ctx: CanvasRenderingContext2D, c: CastMember) {
  const col = c.hairColor ?? '#6B3E1F';
  const { x, y, r } = HEAD;
  switch (c.hair ?? 'short') {
    case 'bald':
      ctx.beginPath(); ctx.ellipse(x - 70, y - 110, 26, 12, -0.6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
      break;
    case 'short':
    case 'long':
      ctx.beginPath(); ctx.arc(x, y, r + 4, Math.PI * 1.05, Math.PI * 1.95); ctx.quadraticCurveTo(x + 40, y - 90, x - 10, y - 70); ctx.quadraticCurveTo(x - 90, y - 60, x - r - 2, y - 20); ctx.closePath();
      fillStroke(ctx, col);
      break;
    case 'curly':
      for (let a = Math.PI * 1.02; a < Math.PI * 1.98; a += 0.2) {
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10), 42, 0, Math.PI * 2); fillStroke(ctx, col, 8);
      }
      break;
    case 'bun':
      ctx.beginPath(); ctx.arc(x, y - r - 10, 52, 0, Math.PI * 2); fillStroke(ctx, col);
      ctx.beginPath(); ctx.arc(x, y, r + 4, Math.PI * 1.08, Math.PI * 1.92); ctx.closePath(); fillStroke(ctx, col);
      break;
    case 'wig':
      ctx.beginPath(); ctx.arc(x, y, r + 6, Math.PI * 1.04, Math.PI * 1.96); ctx.quadraticCurveTo(x, y - 110, x - r - 4, y - 30); ctx.closePath();
      fillStroke(ctx, col === '#6B3E1F' ? '#EDE3CF' : col);
      break;
    case 'spiky':
      ctx.beginPath(); ctx.moveTo(x - r, y - 30);
      for (let i = 0; i <= 6; i++) { const px = x - r + (i * 2 * r) / 6; ctx.lineTo(px - r / 6, y - r - (i % 2 ? 10 : 60)); ctx.lineTo(px, y - r + 30); }
      ctx.lineTo(x + r, y - 30); ctx.closePath(); fillStroke(ctx, col);
      break;
  }
}

function drawHat(ctx: CanvasRenderingContext2D, c: CastMember) {
  const { x, y, r } = HEAD;
  const col = c.hatColor;
  switch (c.hat ?? 'none') {
    case 'cap':
      ctx.beginPath(); ctx.arc(x, y - 40, r - 2, Math.PI, 0); ctx.closePath(); fillStroke(ctx, col ?? '#4A5568');
      rr(ctx, x - r - 30, y - 52, 2 * r + 60, 28, 14); fillStroke(ctx, shade(col ?? '#4A5568', -25));
      rr(ctx, x - 40, y - 150, 80, 22, 6); fillStroke(ctx, '#2F855A', 6);
      break;
    case 'helmet':
      ctx.beginPath(); ctx.arc(x, y - 20, r + 14, Math.PI, 0); ctx.closePath(); fillStroke(ctx, col ?? '#5B6B3A');
      rr(ctx, x - r - 24, y - 34, 2 * r + 48, 30, 15); fillStroke(ctx, shade(col ?? '#5B6B3A', -30));
      ctx.lineWidth = 10; ctx.strokeStyle = shade(col ?? '#5B6B3A', 40); ctx.beginPath(); ctx.arc(x, y - 20, r - 10, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
      break;
    case 'captain':
      rr(ctx, x - r - 20, y - 150, 2 * r + 40, 90, 40); fillStroke(ctx, col ?? '#F7F7F2');
      rr(ctx, x - r + 10, y - 74, 2 * r - 20, 34, 12); fillStroke(ctx, '#1F2A44');
      ctx.beginPath(); ctx.arc(x, y - 108, 20, 0, Math.PI * 2); fillStroke(ctx, '#E8B923', 6);
      break;
    case 'tricorn':
      ctx.beginPath(); ctx.moveTo(x - r - 50, y - 70); ctx.quadraticCurveTo(x, y - 260, x + r + 50, y - 70); ctx.quadraticCurveTo(x, y - 110, x - r - 50, y - 70); ctx.closePath();
      fillStroke(ctx, col ?? '#1E2233');
      ctx.lineWidth = 9; ctx.strokeStyle = '#D4A93A'; ctx.beginPath(); ctx.moveTo(x - r - 36, y - 76); ctx.quadraticCurveTo(x, y - 118, x + r + 36, y - 76); ctx.stroke();
      break;
    case 'beanie':
      ctx.beginPath(); ctx.arc(x, y - 30, r + 4, Math.PI, 0); ctx.closePath(); fillStroke(ctx, col ?? '#C0392B');
      rr(ctx, x - r - 8, y - 56, 2 * r + 16, 40, 16); fillStroke(ctx, shade(col ?? '#C0392B', -30));
      break;
    case 'crown':
      ctx.beginPath(); ctx.moveTo(x - 110, y - 120); ctx.lineTo(x - 110, y - 220); ctx.lineTo(x - 55, y - 165); ctx.lineTo(x, y - 235); ctx.lineTo(x + 55, y - 165); ctx.lineTo(x + 110, y - 220); ctx.lineTo(x + 110, y - 120); ctx.closePath();
      fillStroke(ctx, col ?? '#F4C430');
      break;
    case 'tophat':
      rr(ctx, x - 100, y - 330, 200, 210, 10); fillStroke(ctx, col ?? '#1B1B1F');
      rr(ctx, x - r - 20, y - 135, 2 * r + 40, 30, 14); fillStroke(ctx, col ?? '#1B1B1F');
      ctx.fillStyle = '#B83232'; ctx.fillRect(x - 96, y - 170, 192, 26);
      break;
    case 'hardhat':
      ctx.beginPath(); ctx.arc(x, y - 30, r + 8, Math.PI, 0); ctx.closePath(); fillStroke(ctx, col ?? '#F2B705');
      rr(ctx, x - r - 34, y - 44, 2 * r + 68, 26, 13); fillStroke(ctx, shade(col ?? '#F2B705', -30));
      break;
  }
}

// ---------- face ----------
function eyes(ctx: CanvasRenderingContext2D, e: Expression, blink: boolean, glasses: boolean) {
  const L = { x: 196, y: 222 };
  const R = { x: 316, y: 222 };
  const closedArc = (p: { x: number; y: number }, up = true) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y + (up ? 10 : -6), 22, up ? Math.PI * 1.15 : Math.PI * 0.15, up ? Math.PI * 1.85 : Math.PI * 0.85);
    ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
  };
  const dot = (p: { x: number; y: number }, w = 15, h = 22) => { ctx.beginPath(); ctx.ellipse(p.x, p.y, w, h, 0, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill(); ctx.beginPath(); ctx.arc(p.x - w * 0.35, p.y - h * 0.4, Math.max(3, w * 0.32), 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); };
  const big = (p: { x: number; y: number }) => {
    ctx.beginPath(); ctx.arc(p.x, p.y, 38, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y + 4, 13, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
    ctx.beginPath(); ctx.arc(p.x - 5, p.y - 2, 4.5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  };
  const lid = (p: { x: number; y: number }) => {
    dot(p, 16, 18);
    ctx.fillStyle = '#F4F1EA'; ctx.fillRect(p.x - 22, p.y - 26, 44, 22);
    ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(p.x - 24, p.y - 4); ctx.lineTo(p.x + 24, p.y - 4); ctx.stroke();
  };
  const brow = (p: { x: number; y: number }, tilt: number, dy = -54) => {
    ctx.save(); ctx.translate(p.x, p.y + dy); ctx.rotate(tilt);
    rr(ctx, -30, -6, 60, 13, 6); ctx.fillStyle = INK; ctx.fill(); ctx.restore();
  };

  if (blink && e !== 'laugh' && e !== 'sleepy') { closedArc(L, false); closedArc(R, false); }
  else switch (e) {
    case 'laugh': closedArc(L); closedArc(R); break;
    case 'sleepy': closedArc(L, false); closedArc(R, false); break;
    case 'shocked': big(L); big(R); brow(L, -0.15, -68); brow(R, 0.15, -68); break;
    case 'smug': lid(L); lid(R); brow(L, 0.05, -50); brow(R, -0.25, -66); break;
    case 'angry': dot(L); dot(R); brow(L, 0.45, -46); brow(R, -0.45, -46); break;
    case 'sad': case 'worried': dot(L, 14, 18); dot(R, 14, 18); brow(L, -0.35); brow(R, 0.35); break;
    case 'wink': dot(L); closedArc(R); brow(L, 0, -58); break;
    case 'happy': dot(L, 15, 22); dot(R, 15, 22); brow(L, -0.1, -60); brow(R, 0.1, -60); break;
    default: dot(L); dot(R); brow(L, 0, -56); brow(R, 0, -56);
  }
  if (glasses) {
    ctx.lineWidth = 8; ctx.strokeStyle = INK;
    for (const p of [L, R]) { ctx.beginPath(); ctx.arc(p.x, p.y, 44, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(L.x + 44, L.y); ctx.lineTo(R.x - 44, R.y); ctx.stroke();
  }
}

function mouth(ctx: CanvasRenderingContext2D, e: Expression, open: number, mustache: boolean) {
  const mx = 256;
  const my = 300;
  ctx.lineCap = 'round';
  const openMouth = (w: number, h: number) => {
    ctx.beginPath(); ctx.ellipse(mx, my + 4, w, Math.max(6, h), 0, 0, Math.PI * 2); ctx.fillStyle = '#7A1F2B'; ctx.fill();
    ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
    if (h > 14) { ctx.beginPath(); ctx.ellipse(mx, my + 4 + h * 0.45, w * 0.55, h * 0.35, 0, 0, Math.PI * 2); ctx.fillStyle = '#E2566B'; ctx.fill(); }
  };
  const smile = (w: number, dip: number) => { ctx.beginPath(); ctx.moveTo(mx - w, my); ctx.quadraticCurveTo(mx, my + dip, mx + w, my); ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.stroke(); };

  if (open > 0.15) {
    const k = open;
    switch (e) {
      case 'laugh': case 'happy': {
        ctx.beginPath(); ctx.moveTo(mx - 58, my - 6); ctx.quadraticCurveTo(mx, my + 40 + 40 * k, mx + 58, my - 6); ctx.closePath();
        ctx.fillStyle = '#7A1F2B'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.fillRect(mx - 40, my - 4, 80, 12);
        break;
      }
      case 'shocked': openMouth(26, 22 + 18 * k); break;
      case 'angry': rr(ctx, mx - 48, my - 10, 96, 20 + 18 * k, 8); fillStroke(ctx, '#fff', 8); break;
      default: openMouth(34, 10 + 20 * k);
    }
  } else {
    switch (e) {
      case 'happy': smile(46, 40); break;
      case 'laugh': openMouth(48, 30); break;
      case 'shocked': openMouth(22, 24); break;
      case 'sad': case 'worried': smile(36, -24); break;
      case 'smug': ctx.beginPath(); ctx.moveTo(mx - 30, my + 4); ctx.quadraticCurveTo(mx + 20, my + 16, mx + 52, my - 14); ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.stroke(); break;
      case 'angry': rr(ctx, mx - 48, my - 10, 96, 24, 8); fillStroke(ctx, '#fff', 8); ctx.lineWidth = 4; for (let i = -24; i <= 24; i += 24) { ctx.beginPath(); ctx.moveTo(mx + i, my - 10); ctx.lineTo(mx + i, my + 14); ctx.stroke(); } break;
      case 'sleepy': smile(18, 4); break;
      default: smile(30, 14);
    }
  }
  if (mustache) {
    ctx.fillStyle = '#7B4A26'; ctx.strokeStyle = INK; ctx.lineWidth = 6;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(mx, my - 26); ctx.quadraticCurveTo(mx + s * 40, my - 44, mx + s * 66, my - 18); ctx.quadraticCurveTo(mx + s * 40, my - 18, mx, my - 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
}

// ---------- main ----------
export function drawCharacter(ctx: CanvasRenderingContext2D, c: CastMember, st: DrawState) {
  ctx.clearRect(0, 0, CW, CH);
  ctx.save();
  if (st.facing === -1) { ctx.translate(CW, 0); ctx.scale(-1, 1); }
  ctx.lineJoin = 'round';

  const outfit = c.outfit ?? '#F2C230';
  const accent = c.outfitAccent ?? shade(outfit, -60);
  ARM = c.arms === 'stick' ? { sleeve: null, hand: INK } : { sleeve: outfit, hand: c.hands ?? '#7A4E2D' };

  // legs + shoes
  ctx.lineCap = 'round';
  ctx.lineWidth = 15; ctx.strokeStyle = INK;
  ctx.beginPath(); ctx.moveTo(222, 600); ctx.lineTo(214, 752); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(290, 600); ctx.lineTo(298, 752); ctx.stroke();
  for (const sx of [204, 308]) {
    ctx.beginPath(); ctx.ellipse(sx, 760, 34, 18, 0, 0, Math.PI * 2); fillStroke(ctx, '#3B2A20', 7);
    ctx.beginPath(); ctx.ellipse(sx - 10, 754, 11, 5, -0.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
  }

  drawHairBack(ctx, c);

  // torso
  rr(ctx, 168, 380, 176, 236, 70);
  fillStroke(ctx, outfit);
  ctx.save();
  rr(ctx, 168, 380, 176, 236, 70); ctx.clip();
  if (c.stripes) { ctx.fillStyle = accent; for (let yy = 420; yy < 620; yy += 44) ctx.fillRect(160, yy, 200, 18); }
  ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(300, 380, 60, 240); // flat side shade
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(168, 380, 34, 240);  // rim light
  // fabric: seams, pocket, belt
  ctx.strokeStyle = shade(outfit, -40); ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.moveTo(256, 420); ctx.lineTo(256, 600); ctx.stroke();
  ctx.setLineDash([]);
  if (c.collar !== false && !c.tie) for (let by = 450; by <= 570; by += 40) { ctx.beginPath(); ctx.arc(256, by, 6, 0, Math.PI * 2); fillStroke(ctx, shade(outfit, -55), 3); }
  rr(ctx, 278, 452, 44, 40, 8); ctx.fillStyle = shade(outfit, -12); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = shade(outfit, -45); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(278, 466); ctx.lineTo(322, 466); ctx.stroke();
  if (c.belt) { ctx.fillStyle = '#3B2A20'; ctx.fillRect(160, 556, 200, 22); rr(ctx, 240, 552, 32, 30, 4); fillStroke(ctx, '#C9A14A', 4); }
  ctx.restore();
  // collar: two flaps at the neck
  if (c.collar !== false) {
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(256, 404); ctx.lineTo(256 + sd * 46, 392); ctx.lineTo(256 + sd * 34, 436); ctx.closePath();
      fillStroke(ctx, c.tie ? '#F4F1EA' : shade(outfit, 18), 5);
    }
  }
  if (c.tie) { ctx.beginPath(); ctx.moveTo(256, 400); ctx.lineTo(240, 430); ctx.lineTo(256, 520); ctx.lineTo(272, 430); ctx.closePath(); fillStroke(ctx, accent === shade(outfit, -60) ? '#C0392B' : accent, 5); }
  if (c.bling) {
    ctx.lineWidth = 9; ctx.strokeStyle = '#E8B923'; ctx.beginPath(); ctx.arc(256, 410, 70, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(256, 488, 26, 0, Math.PI * 2); fillStroke(ctx, '#F4C430', 6);
  }

  // arms (behind head only for armsUp; otherwise in front of torso)
  const h = handsFor(st.pose);
  arm(ctx, SHOULDER_L, h.l, h.bl);
  if (st.pose !== 'facepalm' && st.pose !== 'think') arm(ctx, SHOULDER_R, h.r, h.br);
  if (st.pose === 'hold') drawItem(ctx, st.item, 256, 500, 1);

  // head
  ctx.beginPath(); ctx.arc(HEAD.x, HEAD.y, HEAD.r, 0, Math.PI * 2);
  fillStroke(ctx, c.skin ?? '#F4F1EA', 12);
  // soft cel shade on head
  ctx.save(); ctx.beginPath(); ctx.arc(HEAD.x, HEAD.y, HEAD.r - 6, 0, Math.PI * 2); ctx.clip();
  ctx.beginPath(); ctx.arc(HEAD.x + 70, HEAD.y + 60, HEAD.r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(120,110,140,0.10)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(HEAD.x - 78, HEAD.y - 70, 46, 30, -0.6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
  ctx.restore();
  // ears
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(HEAD.x + sd * (HEAD.r - 4), HEAD.y + 30, 20, 30, 0, sd > 0 ? -Math.PI / 2 : Math.PI / 2, sd > 0 ? Math.PI / 2 : Math.PI * 1.5); fillStroke(ctx, c.skin ?? '#F4F1EA', 8); }
  // blush
  ctx.fillStyle = 'rgba(240,120,140,0.35)';
  ctx.beginPath(); ctx.ellipse(160, 284, 26, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(352, 284, 26, 14, 0, 0, Math.PI * 2); ctx.fill();

  drawHairFront(ctx, c);
  eyes(ctx, st.expression, st.blink, !!c.glasses);
  mouth(ctx, st.expression, st.mouthOpen, !!c.mustache);
  if (st.expression === 'worried') {
    ctx.beginPath(); ctx.moveTo(392, 150); ctx.quadraticCurveTo(372, 192, 392, 200); ctx.quadraticCurveTo(412, 192, 392, 150); ctx.fillStyle = '#7CC8F2'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
  }
  drawHat(ctx, c);

  // arms that go in front of the face
  if (st.pose === 'facepalm' || st.pose === 'think') arm(ctx, SHOULDER_R, h.r, h.br);
  if (st.pose !== 'hold' && st.item !== 'none') drawItem(ctx, st.item, h.r.x, h.r.y - 10, 0.85);

  ctx.restore();
}
