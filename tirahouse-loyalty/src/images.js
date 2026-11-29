import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { config } from './config.js';

// All card artwork is drawn as SVG (no text, so no font dependency) and rendered to PNG.
// Drop your own PNGs into brand/ (icon.png, logo.png, google-logo.png) to override.

const cache = new Map();

function render(svg, width) {
  const key = `${width}:${svg}`;
  if (cache.has(key)) return cache.get(key);
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } }).render().asPng();
  if (cache.size > 500) cache.clear();
  cache.set(key, png);
  return png;
}

function override(file) {
  const p = path.join(config.root, 'brand', file);
  return fs.existsSync(p) ? fs.readFileSync(p) : null;
}

// A tiramisu slice drawn in a 100x100 box.
function slice({ x = 0, y = 0, size = 100, dusted = true }) {
  const s = size / 100;
  const b = config.brand;
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M18 34 L82 34 L82 80 Q82 84 78 84 L22 84 Q18 84 18 80 Z" fill="#C8925A"/>
    <rect x="18" y="70" width="64" height="9" fill="#E9D3B4"/>
    <rect x="18" y="58" width="64" height="12" fill="#8A5634"/>
    <rect x="18" y="47" width="64" height="11" fill="#F7ECDD"/>
    <path d="M18 34 Q18 28 24 28 L76 28 Q82 28 82 34 L82 47 L18 47 Z" fill="#5B341F"/>
    ${dusted ? `<g fill="#3A2013" opacity=".7"><circle cx="30" cy="35" r="2"/><circle cx="44" cy="39" r="1.6"/><circle cx="58" cy="34" r="2.2"/><circle cx="70" cy="40" r="1.6"/><circle cx="37" cy="43" r="1.3"/><circle cx="64" cy="44" r="1.3"/></g>` : ''}
    <path d="M18 34 L82 34" stroke="${b.foreground}" stroke-opacity=".25" stroke-width="1"/>
  </g>`;
}

function gift({ cx, cy, r, color }) {
  const w = r * 0.9;
  return `<g fill="none" stroke="${color}" stroke-width="${r * 0.08}" stroke-linejoin="round" opacity=".55">
    <rect x="${cx - w / 2}" y="${cy - w * 0.15}" width="${w}" height="${w * 0.62}" rx="${r * 0.06}"/>
    <rect x="${cx - w * 0.58}" y="${cy - w * 0.38}" width="${w * 1.16}" height="${w * 0.23}" rx="${r * 0.05}"/>
    <path d="M${cx} ${cy - w * 0.38} V${cy + w * 0.47}"/>
    <path d="M${cx} ${cy - w * 0.38} C${cx - w * 0.5} ${cy - w * 0.85} ${cx - w * 0.55} ${cy - w * 0.35} ${cx} ${cy - w * 0.38} C${cx + w * 0.55} ${cy - w * 0.35} ${cx + w * 0.5} ${cy - w * 0.85} ${cx} ${cy - w * 0.38}"/>
  </g>`;
}

/** Stamp strip: `filled` real stamps, `pending` welcome stamps (shown lighter), out of `total`. */
export function stripSvg({ filled, pending = 0, total, width = 375, height = 123 }) {
  const b = config.brand;
  const rows = total <= 6 ? 1 : total <= 20 ? 2 : 3;
  const cols = Math.ceil(total / rows);
  const padX = width * 0.05;
  const padY = height * 0.1;
  const cellW = (width - padX * 2) / cols;
  const cellH = (height - padY * 2) / rows;
  const r = Math.min(cellW, cellH) * 0.4;
  let out = '';
  for (let i = 0; i < total; i++) {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? total - cols * (rows - 1) : cols;
    const col = i % cols;
    const offset = ((cols - inRow) * cellW) / 2;
    const cx = padX + offset + cellW * (col + 0.5);
    const cy = padY + cellH * (row + 0.5);
    if (i < filled) {
      out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${b.foreground}"/>`;
      out += slice({ x: cx - r * 0.95, y: cy - r * 1.02, size: r * 1.9 });
    } else if (i < filled + pending) {
      out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${b.accent}" fill-opacity=".35" stroke="${b.foreground}" stroke-width="${r * 0.06}" stroke-dasharray="${r * 0.18} ${r * 0.12}"/>`;
      out += `<g opacity=".75">${slice({ x: cx - r * 0.95, y: cy - r * 1.02, size: r * 1.9, dusted: false })}</g>`;
    } else {
      out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${b.foreground}" fill-opacity=".06" stroke="${b.foreground}" stroke-opacity=".4" stroke-width="${r * 0.05}" stroke-dasharray="${r * 0.16} ${r * 0.12}"/>`;
      if (i === total - 1) out += gift({ cx, cy, r, color: b.foreground });
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <defs><radialGradient id="g" cx="20%" cy="0%" r="120%"><stop offset="0" stop-color="#ffffff" stop-opacity=".08"/><stop offset="1" stop-color="#000000" stop-opacity=".12"/></radialGradient></defs>
    <rect width="100%" height="100%" fill="${b.background}"/><rect width="100%" height="100%" fill="url(#g)"/>${out}</svg>`;
}

export function stripPng({ filled, pending, total, scale = 2 }) {
  return render(stripSvg({ filled, pending, total }), 375 * scale);
}

// Google hero image: 1032x336 recommended.
export function heroPng({ filled, pending, total }) {
  return render(stripSvg({ filled, pending, total, width: 375, height: 122 }), 1032);
}

function markSvg({ size, background }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">
    ${background ? `<rect width="100" height="100" fill="${config.brand.background}"/>` : ''}
    ${slice({ x: 12, y: 8, size: 76 })}</svg>`;
}

export function iconPng(scale = 1) {
  return override('icon.png') || render(markSvg({ size: 29, background: true }), 29 * scale);
}

export function logoPng(scale = 1) {
  if (override('logo.png')) return override('logo.png');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 50" width="160" height="50">${slice({ x: 0, y: 1, size: 48 })}</svg>`;
  return render(svg, 160 * scale);
}

export function googleLogoPng() {
  return override('google-logo.png') || render(markSvg({ size: 660, background: true }), 660);
}

export function brandMarkSvg() {
  return markSvg({ size: 100, background: false });
}
