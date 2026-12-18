// Procedural surface textures (Canvas2D -> THREE.CanvasTexture), cached. They add the
// material detail - plaster grain, brick courses, cobblestones, roof tiles, wood grain - that
// keeps the sets from looking low-poly, without shipping any image files.
import * as THREE from 'three';
import { rng } from './util3d';

const cache = new Map<string, THREE.CanvasTexture>();

function make(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, repeat: [number, number] = [1, 1], srgb = true) {
  const k = `${key}|${repeat.join('x')}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  draw(g, rng(key.length * 7919 + w));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(k, t);
  return t;
}

const shade = (hex: string, amt: number) => {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return `#${c.getHexString()}`;
};

function speckle(g: CanvasRenderingContext2D, r: () => number, w: number, h: number, n: number, base: string, spread = 0.06) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = shade(base, (r() - 0.5) * spread);
    g.globalAlpha = 0.35 + r() * 0.4;
    const s = 1 + r() * 3;
    g.fillRect(r() * w, r() * h, s, s);
  }
  g.globalAlpha = 1;
}

/** Painted plaster with grain, soft stains near the ground and faint vertical streaks. */
export const plaster = (color: string, repeat: [number, number] = [1, 1]) =>
  make(`plaster-${color}`, 256, 256, (g, r) => {
    g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    speckle(g, r, 256, 256, 2200, color, 0.08);
    for (let i = 0; i < 10; i++) {
      const x = r() * 256;
      const grd = g.createLinearGradient(x, 0, x, 256);
      grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(60,40,20,0.10)');
      g.fillStyle = grd; g.fillRect(x, 0, 6 + r() * 14, 256);
    }
  }, repeat);

/** Running-bond brick with mortar lines and per-brick color variation. */
export const brick = (color: string, repeat: [number, number] = [1, 1]) =>
  make(`brick-${color}`, 256, 256, (g, r) => {
    g.fillStyle = '#CFC6B8'; g.fillRect(0, 0, 256, 256);
    const bh = 16; const bw = 42;
    for (let row = 0; row < 256 / bh; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let x = -bw; x < 256 + bw; x += bw) {
        g.fillStyle = shade(color, (r() - 0.5) * 0.12);
        g.fillRect(x + off + 1.5, row * bh + 1.5, bw - 3, bh - 3);
      }
    }
    speckle(g, r, 256, 256, 1200, color, 0.1);
  }, repeat);

/** Rounded cobblestones for old-town roads. */
export const cobble = (color: string, repeat: [number, number] = [1, 1]) =>
  make(`cobble-${color}`, 256, 256, (g, r) => {
    g.fillStyle = shade(color, -0.12); g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 18) {
      for (let x = (y / 18) % 2 ? -9 : 0; x < 256; x += 18) {
        g.fillStyle = shade(color, (r() - 0.5) * 0.14);
        g.beginPath(); g.ellipse(x + 9, y + 9, 7.5 + r(), 7 + r(), r(), 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.beginPath(); g.ellipse(x + 7, y + 6, 3, 2, 0, 0, Math.PI * 2); g.fill();
      }
    }
  }, repeat);

/** Square paving slabs for sidewalks. */
export const paving = (color: string, repeat: [number, number] = [1, 1]) =>
  make(`paving-${color}`, 256, 256, (g, r) => {
    g.fillStyle = shade(color, -0.1); g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) {
      g.fillStyle = shade(color, (r() - 0.5) * 0.06); g.fillRect(x + 2, y + 2, 60, 60);
    }
    speckle(g, r, 256, 256, 1500, color, 0.08);
  }, repeat);

/** Clay roof tiles (rows of overlapping scallops). */
export const roofTiles = (color: string, repeat: [number, number] = [1, 1]) =>
  make(`roof-${color}`, 256, 256, (g, r) => {
    g.fillStyle = shade(color, -0.15); g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 20) {
      for (let x = (y / 20) % 2 ? -16 : 0; x < 256; x += 32) {
        g.fillStyle = shade(color, (r() - 0.5) * 0.12);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 32, y); g.lineTo(x + 32, y + 14); g.quadraticCurveTo(x + 16, y + 26, x, y + 14); g.closePath(); g.fill();
      }
    }
  }, repeat);

/** Wood planks with grain lines. */
export const wood = (color: string, repeat: [number, number] = [1, 1]) =>
  make(`wood-${color}`, 256, 256, (g, r) => {
    g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      g.fillStyle = shade(color, (r() - 0.5) * 0.1); g.fillRect(0, y + 1, 256, 30);
      g.strokeStyle = shade(color, -0.12); g.lineWidth = 1;
      for (let k = 0; k < 4; k++) { g.beginPath(); const yy = y + 4 + r() * 24; g.moveTo(0, yy); g.bezierCurveTo(80, yy + (r() - 0.5) * 6, 170, yy + (r() - 0.5) * 6, 256, yy); g.stroke(); }
      g.fillStyle = shade(color, -0.25); g.fillRect(0, y, 256, 1.5);
    }
  }, repeat);

/** Packed earth / mud with pebbles. */
export const dirt = (color: string, repeat: [number, number] = [1, 1]) =>
  make(`dirt-${color}`, 256, 256, (g, r) => {
    g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    speckle(g, r, 256, 256, 4000, color, 0.16);
    for (let i = 0; i < 60; i++) { g.fillStyle = shade(color, 0.1 + r() * 0.1); g.beginPath(); g.ellipse(r() * 256, r() * 256, 1 + r() * 2.5, 1 + r() * 2, r(), 0, Math.PI * 2); g.fill(); }
  }, repeat);

/** Grayscale roughness variation (puddles shine when wet). */
export const puddles = (repeat: [number, number] = [1, 1]) =>
  make('puddles', 256, 256, (g, r) => {
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 22; i++) {
      const x = r() * 256; const y = r() * 256; const rad = 10 + r() * 34;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, '#101010'); grd.addColorStop(1, 'rgba(216,216,216,0)');
      g.fillStyle = grd; g.beginPath(); g.ellipse(x, y, rad, rad * 0.6, r(), 0, Math.PI * 2); g.fill();
    }
  }, repeat, false);
