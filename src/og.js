// 1200×630 social preview cards rendered to PNG (X/WhatsApp do not accept SVG previews).
import { Resvg } from '@resvg/resvg-js';
import { esc } from './html.js';
import { portraitSvg } from './portrait.js';

const cache = new Map();
const PAPER = '#efe4cf', INK = '#1d1712', TERRA = '#a4553a';

function inner(svg) { return svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, ''); }
function plate(hero, x, y, scale) {
  if (!hero.palette) return '';
  return `<g transform="translate(${x} ${y}) scale(${scale})">${inner(portraitSvg(hero))}</g>`;
}

function card({ kicker, title, sub, heroes = [] }) {
  const plates = heroes.map((h, i) => plate(h, heroes.length === 1 ? 820 : 640 + i * 270, 90, 1.12)).join('');
  const lines = wrap(title, heroes.length ? 22 : 30);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="${PAPER}"/>
<rect x="24" y="24" width="1152" height="582" fill="none" stroke="${INK}" stroke-width="3"/>
<rect x="34" y="34" width="1132" height="562" fill="none" stroke="${INK}" stroke-width="1"/>
${plates}
<text x="70" y="120" font-family="DejaVu Sans, Helvetica, Arial" font-size="26" letter-spacing="4" fill="${TERRA}">${esc(kicker.toUpperCase())}</text>
${lines.map((l, i) => `<text x="70" y="${210 + i * 78}" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="70" fill="${INK}">${esc(l)}</text>`).join('')}
<text x="70" y="${230 + lines.length * 78}" font-family="Georgia, serif" font-style="italic" font-size="32" fill="${INK}">${esc(sub)}</text>
<text x="70" y="560" font-family="Georgia, serif" font-weight="700" font-size="34" fill="${INK}">United TFI</text>
<text x="270" y="560" font-family="Georgia, serif" font-style="italic" font-size="28" fill="${TERRA}">TFI Baagundali.</text>
</svg>`;
}

function wrap(text, n) {
  const words = text.split(' '), out = [];
  let line = '';
  for (const w of words) { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }
  if (line) out.push(line);
  return out.slice(0, 4);
}

export function ogPng(key, spec) {
  if (cache.has(key)) return cache.get(key);
  const png = new Resvg(card(spec), { font: { loadSystemFonts: true }, fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  if (cache.size > 500) cache.clear();
  cache.set(key, png);
  return png;
}
