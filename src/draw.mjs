// Drawing primitives. Everything ends up as plain SVG shapes: no fonts, images or
// scripts are loaded, so the files render the same from any host.
import { readFileSync } from 'node:fs';

const asset = (name) => JSON.parse(readFileSync(new URL(`../assets/${name}`, import.meta.url), 'utf8'));
const GLYPHS = asset('glyphs.json');
export const LOGOS = asset('logos.json');

export const THEMES = {
  day: {
    name: 'day', bg: '#fdfaf0', line: '#c9b98f', panel: '#f1ead6', track: '#e6dfc8',
    ink: '#14233a', muted: '#5c6178', gold: '#9a6a00', teal: '#17766a', violet: '#6a4fc0',
    levels: ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'],
    snake: ['#9a6a00', '#d9a625'], bars: ['#4a8fe0', '#6a4fc0', '#d9a625'],
  },
  night: {
    name: 'night', bg: '#16182a', line: '#343857', panel: '#20233b', track: '#343857',
    ink: '#f2f3fa', muted: '#9ca1c0', gold: '#f2c66d', teal: '#7dd3c7', violet: '#b4a0ee',
    levels: ['#26264a', '#1f5c3a', '#2f8250', '#3aa65a', '#5ee27a'],
    snake: ['#f2c66d', '#d9a625'], bars: ['#4a8fe0', '#b4a0ee', '#f2c66d'],
  },
};

const round = (n) => Math.round(n * 100) / 100;
export const escape = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export const rect = (x, y, w, h, fill) =>
  `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" fill="${fill}"/>`;

// A panel with stepped pixel corners.
export const box = (x, y, w, h, fill, line) =>
  rect(x + 6, y, w - 12, h, line) + rect(x + 2, y + 2, w - 4, h - 4, line) + rect(x, y + 6, w, h - 12, line) +
  rect(x + 6, y + 2, w - 12, h - 4, fill) + rect(x + 4, y + 4, w - 8, h - 8, fill) + rect(x + 2, y + 6, w - 4, h - 12, fill);

export function disc(cx, cy, radius, fill) {
  let out = '';
  for (let y = -radius; y < radius; y += 2) {
    const half = Math.round(Math.sqrt(radius * radius - (y + 1) ** 2) / 2) * 2;
    out += rect(cx - half, cy + y, half * 2, 2, fill);
  }
  return out;
}

// Rows of colours (null = transparent) drawn as one path per colour.
export function bitmap(rows, x, y, scale) {
  const paths = new Map();
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length;) {
      const colour = row[i];
      let end = i + 1;
      while (end < row.length && row[end] === colour) end++;
      if (colour) paths.set(colour, `${paths.get(colour) ?? ''}M${i} ${j}h${end - i}v1h${i - end}z`);
      i = end;
    }
  });
  const body = [...paths].map(([colour, d]) => `<path fill="${colour}" d="${d}"/>`).join('');
  return `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
}

export const logo = (name, x, y, scale) => {
  const pixels = LOGOS[name];
  if (!pixels) throw new Error(`Unknown icon "${name}". Available: ${Object.keys(LOGOS).join(', ')}`);
  return bitmap(Array.from({ length: 16 }, (_, j) => pixels.slice(j * 16, j * 16 + 16)), x, y, scale);
};

const glyph = (ch) => GLYPHS[ch] ?? GLYPHS['?'];
export const textWidth = (str, size) => [...str].reduce((sum, ch) => sum + glyph(ch).w, 0) * size;

// One document: collects the glyphs it uses into <defs>.
export function canvas(width, height, title) {
  const used = new Map();
  const parts = [];
  return {
    add: (...markup) => parts.push(...markup),
    text(x, y, value, { size = 13, fill, anchor = 'start', max } = {}) {
      const str = String(value);
      if (max && textWidth(str, size) > max) size *= max / textWidth(str, size);
      let cursor = x - textWidth(str, size) * ({ start: 0, middle: 0.5, end: 1 })[anchor];
      // Not crispEdges: snapping small glyphs to whole pixels turns a 3 into an 8.
      let out = `<g fill="${fill}" shape-rendering="geometricPrecision">`;
      for (const ch of str) {
        const g = glyph(ch);
        const id = `g${ch.codePointAt(0)}`;
        if (g.d) {
          used.set(id, g.d);
          const k = Math.round(g.s * size * 1e6) / 1e6;
          out += `<use href="#${id}" transform="translate(${round(cursor)} ${round(y)}) scale(${k} ${-k})"/>`;
        }
        cursor += g.w * size;
      }
      parts.push(`${out}</g>`);
    },
    toString() {
      const defs = [...used].map(([id, d]) => `<path id="${id}" d="${d}"/>`).join('');
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" ` +
        `role="img" shape-rendering="crispEdges"><title>${escape(title)}</title><defs>${defs}</defs>${parts.join('')}</svg>\n`;
    },
  };
}
