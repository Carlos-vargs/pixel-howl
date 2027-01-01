#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { card, header, tiles } from './cards.mjs';
import { THEMES } from './draw.mjs';
import { fetchStats, fetchUtcOffset } from './github.mjs';
import { snake } from './snake.mjs';

export const themeAt = (date, offset) => {
  const hour = new Date(date.getTime() + offset * 3_600_000).getUTCHours();
  return hour >= 6 && hour < 18 ? 'day' : 'night';
};

// Level = full years on GitHub; the bar is the way to the next anniversary.
export function seniority(createdAt, now) {
  const anniversary = (years) => {
    const date = new Date(createdAt);
    date.setUTCFullYear(date.getUTCFullYear() + years);
    return date;
  };
  let level = now.getUTCFullYear() - new Date(createdAt).getUTCFullYear();
  if (anniversary(level) > now) level--;
  return { level, progress: (now - anniversary(level)) / (anniversary(level + 1) - anniversary(level)) };
}

export function topLanguages(languages, hidden = []) {
  const shown = languages.filter((l) => !hidden.includes(l.name)).sort((a, b) => b.size - a.size);
  const total = shown.reduce((sum, l) => sum + l.size, 0);
  return shown.slice(0, 3).map((l) => ({ name: l.name, percent: Math.round((l.size / total) * 100) }));
}

export function render({ config, art, data, user, offset, theme, now }) {
  const colours = THEMES[theme];
  if (!colours) throw new Error(`Unknown theme "${theme}": use day or night`);
  const files = {
    'header.svg': header({ title: config.title ?? `Hi, I'm ${user}`, tagline: config.tagline ?? '', offset }, colours),
    'card.svg': card({
      name: user,
      companion: config.companion,
      art,
      ...seniority(data.createdAt, now),
      stats: [['Commits', data.commits], ['Pull requests', data.pullRequests], ['Issues', data.issues], ['Stars', data.stars]],
      languages: topLanguages(data.languages, config.hideLanguages),
    }, colours),
    'snake.svg': snake(data.calendar, colours),
  };
  if (config.ai?.length) files['ai.svg'] = tiles('AI tools', config.ai, 'teal', colours);
  if (config.stack?.length) files['stack.svg'] = tiles('Stack', config.stack, 'violet', colours);
  return files;
}

async function main() {
  const { values } = parseArgs({
    options: {
      user: { type: 'string', default: process.env.PIXEL_HOWL_USER },
      config: { type: 'string', default: process.env.PIXEL_HOWL_CONFIG || '.github/pixel-howl/config.json' },
      out: { type: 'string', default: process.env.PIXEL_HOWL_OUT || 'dist' },
      theme: { type: 'string' },
      data: { type: 'string' },
    },
  });
  const { user } = values;
  if (!user) throw new Error('Missing --user (or PIXEL_HOWL_USER)');
  const config = JSON.parse(readFileSync(values.config, 'utf8'));
  // The art path is relative to the config file.
  const art = config.art ? JSON.parse(readFileSync(resolve(dirname(values.config), config.art), 'utf8')) : null;
  const token = process.env.GITHUB_TOKEN;
  if (!values.data && !token) throw new Error('Missing GITHUB_TOKEN');

  const data = values.data ? JSON.parse(readFileSync(values.data, 'utf8')) : await fetchStats({ user, token });
  const offset = (values.data ? null : await fetchUtcOffset({ user })) ?? config.utcOffset ?? 0;
  const now = new Date();
  const theme = values.theme ?? themeAt(now, offset);

  const files = render({ config, art, data, user, offset, theme, now });
  mkdirSync(values.out, { recursive: true });
  for (const [name, svg] of Object.entries(files)) writeFileSync(join(values.out, name), svg);
  console.log(`${Object.keys(files).join(', ')} written to ${values.out} (${theme}, UTC offset ${offset})`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
