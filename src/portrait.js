// Engraved-poster portrait plates, generated as SVG from each hero's palette.
// These are stylised stand-ins, not likenesses. To use a licensed photograph instead,
// drop public/portraits/<slug>.jpg in place and set `photo` + `credit` on the hero in src/data/heroes.js.
import { esc } from './html.js';

const HAIR = {
  beard: 'M92 150 C88 92 120 70 152 70 C190 70 214 96 210 150 C204 122 188 104 150 104 C116 104 100 122 92 150 Z',
  swept: 'M90 148 C82 96 116 62 160 66 C196 70 218 98 212 140 C200 112 176 96 140 100 C120 102 104 118 90 148 Z',
  rudhra: 'M86 210 C70 120 104 64 152 64 C204 64 232 120 216 214 C210 170 204 126 186 108 C164 98 136 98 116 108 C98 126 92 170 86 210 Z',
  short: 'M94 140 C92 96 120 76 152 76 C186 76 210 96 208 140 C198 118 180 106 150 106 C122 106 104 118 94 140 Z',
  neat: 'M94 144 C90 98 118 74 152 74 C184 74 212 94 208 144 C200 116 178 102 130 106 C112 110 100 124 94 144 Z',
  long: 'M88 196 C76 118 108 66 152 66 C198 66 228 118 214 196 C208 156 200 124 184 110 C164 100 138 100 118 110 C102 124 94 156 88 196 Z',
};

export function portraitSvg(hero) {
  const { base, deep, light } = hero.palette;
  const id = hero.slug.replace(/[^a-z0-9]/g, '');
  const rays = Array.from({ length: 28 }, (_, i) => {
    const a1 = (i / 28) * Math.PI * 2, a2 = ((i + 0.5) / 28) * Math.PI * 2, r = 520;
    const p = (a) => `${(150 + Math.cos(a) * r).toFixed(1)},${(170 + Math.sin(a) * r).toFixed(1)}`;
    return `<polygon points="150,170 ${p(a1)} ${p(a2)}"/>`;
  }).join('');
  const beard = hero.motif === 'beard' || hero.motif === 'rudhra'
    ? `<path d="M104 182 C108 236 130 252 150 252 C172 252 194 236 198 182 C190 214 174 226 150 226 C128 226 112 214 104 182 Z" fill="${deep}"/>`
    : '';
  const trident = hero.motif === 'rudhra'
    ? `<g stroke="${deep}" stroke-width="3" fill="none" opacity=".75"><path d="M246 400 L246 60"/><path d="M226 92 C226 70 236 62 246 52 C256 62 266 70 266 92"/><path d="M246 52 L246 40"/></g>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" role="img" aria-label="${esc(hero.name)} — engraved poster plate">
<defs>
  <pattern id="h${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${deep}" stroke-width="1.6"/></pattern>
  <pattern id="x${id}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><line x1="0" y1="0" x2="0" y2="4" stroke="${deep}" stroke-width="1.1"/><line x1="0" y1="0" x2="4" y2="0" stroke="${deep}" stroke-width=".6"/></pattern>
  <pattern id="d${id}" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.1" fill="${deep}" opacity=".35"/></pattern>
  <radialGradient id="g${id}" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${base}"/></radialGradient>
  <clipPath id="c${id}"><rect x="150" y="90" width="80" height="200"/></clipPath>
  <filter id="n${id}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .22 0"/></filter>
</defs>
<rect width="300" height="400" fill="url(#g${id})"/>
<g fill="${deep}" opacity=".12">${rays}</g>
<rect width="300" height="400" fill="url(#d${id})"/>
${trident}
<path d="M14 400 C30 306 92 284 150 284 C208 284 270 306 286 400 Z" fill="${base}"/>
<path d="M14 400 C30 306 92 284 150 284 C208 284 270 306 286 400 Z" fill="url(#h${id})"/>
<path d="M128 236 L128 292 C140 302 160 302 172 292 L172 236 Z" fill="${deep}"/>
<ellipse cx="150" cy="168" rx="56" ry="72" fill="${deep}"/>
<ellipse cx="150" cy="168" rx="56" ry="72" fill="url(#x${id})" opacity=".35"/>
<path d="M198 120 C212 146 212 194 192 222 C182 236 168 244 154 246" stroke="${light}" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".9"/>
<path d="M206 150 C208 176 202 200 190 216" stroke="${light}" stroke-width="1.4" fill="none" opacity=".7"/>
<path d="M172 250 C180 262 178 280 172 292" stroke="${light}" stroke-width="2" fill="none" opacity=".6"/>
${beard}
<path d="${HAIR[hero.motif] || HAIR.short}" fill="${deep}"/>
<path d="${HAIR[hero.motif] || HAIR.short}" fill="url(#h${id})" opacity=".5"/>
<rect x="0" y="352" width="300" height="48" fill="${deep}"/>
<text x="150" y="384" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="22" font-weight="700" letter-spacing="2" fill="${light}">${esc(hero.name.toUpperCase())}</text>
<rect width="300" height="400" filter="url(#n${id})"/>
</svg>`;
}
