import { bitmap, box, canvas, disc, logo, rect, textWidth } from './draw.mjs';

const SUN = ['...x...', '.x...x.', '..xxx..', 'x.xxx.x', '..xxx..', '.x...x.', '...x...'];
const MOON = ['..xxx..', '.xxx...', 'xxx....', 'xxx....', 'xxx....', '.xxx...', '..xxx..'];
const icon = (rows, colour, x, y) => bitmap(rows.map((r) => [...r].map((c) => (c === 'x' ? colour : null))), x, y, 2);

export const utcLabel = (offset) => `UTC${offset < 0 ? '-' : '+'}${Math.abs(offset)}`;

export function header({ title, tagline, offset }, theme) {
  const day = theme.name === 'day';
  const svg = canvas(680, 160, `${title}. ${tagline}`);
  svg.add(box(0, 0, 680, 160, day ? '#8fd0f2' : '#121428', theme.line));
  if (day) {
    svg.add(disc(596, 46, 24, '#ffd75e'));
    for (const [x, y] of [[70, 34], [150, 20], [470, 28]]) svg.add(rect(x + 8, y, 28, 8, '#fff'), rect(x, y + 8, 52, 10, '#fff'));
  } else {
    for (let i = 0; i < 60; i++) svg.add(rect(12 + ((i * 137) % 650), 10 + ((i * 53) % 86), 2, 2, i % 5 ? '#545a80' : '#f2f3fa'));
    svg.add(disc(596, 46, 22, '#f6e3b0'), disc(606, 40, 18, '#121428'));
  }
  for (let x = 4; x < 676; x += 4) {
    const back = 26 + Math.round(Math.abs((x % 220) - 110) / 6) * 2;
    const front = 10 + Math.round(Math.abs(((x + 90) % 160) - 80) / 8) * 2;
    svg.add(rect(x, 156 - back, 4, back, day ? '#5fae7a' : '#23264a'), rect(x, 156 - front, 4, front, day ? '#3f8f5c' : '#2f3462'));
  }
  svg.text(340, 62, title, { size: 34, fill: theme.ink, anchor: 'middle', max: 420 });
  svg.text(340, 88, tagline, { size: 16, fill: day ? '#175a50' : theme.teal, anchor: 'middle', max: 600 });
  const badge = day ? '#6b4d00' : theme.violet;
  const label = `${day ? 'Day' : 'Night'} · ${utcLabel(offset)}`;
  const start = 340 - (22 + textWidth(label, 14)) / 2; // icon and text, centred together
  svg.add(box(258, 100, 164, 28, day ? '#fff4cc' : theme.panel, day ? '#d9a625' : theme.violet), icon(day ? SUN : MOON, badge, Math.round(start), 107));
  svg.text(start + 22, 119, label, { size: 14, fill: badge });
  return svg.toString();
}

const number = (n) => n.toLocaleString('en-US');

export function card({ name, companion, art, level, progress, stats, languages }, theme) {
  const summary = stats.map(([label, value]) => `${label} ${number(value)}`)
    .concat(languages.map((l) => `${l.name} ${l.percent}%`)).join(', ');
  const svg = canvas(680, 282, `${name}, level ${level}. ${summary}`);
  svg.add(box(0, 0, 680, 282, theme.bg, theme.line));
  const left = art ? 262 : 24;
  const width = 660 - left;
  if (art) {
    svg.add(box(14, 14, 228, 254, theme.panel, theme.line));
    const rows = art.rows.map((row) => row.map((i) => art.palette[i] ?? null));
    const scale = Math.min(2, 200 / art.width, 248 / art.height);
    svg.add(bitmap(rows, 128 - (art.width * scale) / 2, 265 - art.height * scale, scale));
  }
  svg.text(left, 42, name, { size: 22, fill: theme.ink, max: width - 80 });
  svg.text(660, 42, `LV ${level}`, { size: 16, fill: theme.gold, anchor: 'end' });
  const years = `${level} ${level === 1 ? 'year' : 'years'} on GitHub`;
  svg.text(left, 64, companion ? `Companion: ${companion} · ${years}` : years, { size: 13, fill: theme.muted, max: width });
  svg.add(rect(left, 76, width, 8, theme.track), rect(left, 76, Math.round(width * progress), 8, theme.teal));
  const cell = (width - 8) / 2;
  stats.forEach(([label, value], i) => {
    const x = left + (i % 2) * (cell + 8);
    const y = 98 + Math.floor(i / 2) * 46;
    svg.add(box(x, y, cell, 40, theme.panel, theme.line));
    svg.text(x + 12, y + 25, label, { size: 13, fill: theme.muted });
    svg.text(x + cell - 12, y + 26, number(value), { size: 17, fill: theme.ink, anchor: 'end' });
  });
  const bar = width - 138;
  languages.forEach((language, i) => {
    const y = 200 + i * 22;
    svg.text(left, y + 9, language.name, { size: 13, fill: theme.ink, max: 82 });
    svg.add(rect(left + 88, y, bar, 8, theme.track), rect(left + 88, y, Math.round((bar * language.percent) / 200) * 2, 8, theme.bars[i % 3]));
    svg.text(660, y + 9, `${language.percent}%`, { size: 14, fill: theme.muted, anchor: 'end' });
  });
  return svg.toString();
}

// A titled grid of logo tiles, used for both the AI tools and the stack.
export function tiles(title, items, accent, theme) {
  const columns = Math.min(items.length, 6);
  const rows = Math.ceil(items.length / columns);
  const height = 36 + rows * 44;
  const width = (654 - (columns - 1) * 5) / columns;
  const svg = canvas(680, height, `${title}: ${items.map((i) => i.label).join(', ')}`);
  svg.add(box(0, 0, 680, height, theme.bg, theme.line));
  svg.text(16, 22, title, { size: 16, fill: theme[accent] });
  items.forEach(({ icon: name, label }, n) => {
    const x = 13 + (n % columns) * (width + 5);
    const y = 30 + Math.floor(n / columns) * 44;
    svg.add(box(x, y, width, 40, theme.panel, theme.line), rect(x + 6, y + 6, 28, 28, '#eef0f8'), logo(name, x + 8, y + 8, 1.5));
    svg.text(x + 40, y + 25, label, { size: 11, fill: theme.ink, max: width - 44 });
  });
  return svg.toString();
}
