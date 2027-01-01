import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchStats, fetchUtcOffset } from '../src/github.mjs';
import { render, seniority, themeAt, topLanguages } from '../src/index.mjs';
import { route } from '../src/snake.mjs';

// A deterministic calendar: 53 weeks, roughly a third of the days active, partial last week.
const calendar = (density = 3) => Array.from({ length: 53 }, (_, x) =>
  Array.from({ length: x === 52 ? 4 : 7 }, (_, weekday) => ({ weekday, level: (x * 7 + weekday * 5) % density ? 0 : 1 + ((x + weekday) % 4) })));

const data = {
  createdAt: '2021-02-26T00:00:00Z', commits: 1675, pullRequests: 46, issues: 38, stars: 62,
  languages: [{ name: 'PHP', size: 30 }, { name: 'HTML', size: 900 }, { name: 'TypeScript', size: 70 }],
  calendar: calendar(),
};

test('the snake walks one cell at a time, eats every active day and closes the loop', () => {
  for (const weeks of [calendar(), calendar(1), calendar(1000), []]) {
    const { path, eaten } = route(weeks);
    path.forEach(([x, y], i) => {
      const [nx, ny] = path[(i + 1) % path.length];
      assert.equal(Math.abs(nx - x) + Math.abs(ny - y), 1, `jump at step ${i}`);
      assert.ok(y >= -1 && y <= 6 && x >= 0);
    });
    const active = weeks.flatMap((week, x) => week.filter((d) => d.level).map((d) => `${x},${d.weekday}`));
    assert.deepEqual([...eaten.keys()].sort(), active.sort());
    for (const [cell, step] of eaten) assert.equal(path[step].join(), cell);
  }
});

test('day is from 6:00 to 17:59 in the profile time zone', () => {
  const at = (iso) => themeAt(new Date(iso), -6);
  assert.equal(at('2027-01-01T11:59:00Z'), 'night');
  assert.equal(at('2027-01-01T12:00:00Z'), 'day');
  assert.equal(at('2027-01-01T23:59:00Z'), 'day');
  assert.equal(at('2027-01-02T00:00:00Z'), 'night');
});

test('level counts full years', () => {
  assert.equal(seniority('2021-02-26T00:00:00Z', new Date('2026-02-25T00:00:00Z')).level, 4);
  assert.equal(seniority('2021-02-26T00:00:00Z', new Date('2026-02-26T00:00:00Z')).level, 5);
  assert.equal(seniority('2021-02-26T00:00:00Z', new Date('2026-02-26T00:00:00Z')).progress, 0);
});

test('hidden languages do not count towards the percentages', () => {
  assert.deepEqual(topLanguages(data.languages, ['HTML']), [{ name: 'TypeScript', percent: 70 }, { name: 'PHP', percent: 30 }]);
  assert.deepEqual(topLanguages([]), []);
});

test('renders self-contained SVG files', () => {
  const config = { title: 'Hi <&>', ai: [{ icon: 'mcp', label: 'MCP' }], stack: [{ icon: 'php', label: 'PHP' }] };
  const files = render({ config, art: null, data, user: 'octocat', offset: -6, theme: 'night', now: new Date('2027-01-01') });
  assert.deepEqual(Object.keys(files).sort(), ['ai.svg', 'card.svg', 'header.svg', 'snake.svg', 'stack.svg']);
  for (const svg of Object.values(files)) {
    assert.doesNotMatch(svg, /NaN|undefined|<image|<script|<text|href="(?!#)|url\(/);
  }
  assert.match(files['header.svg'], /Hi &#60;&#38;&#62;/);
});

test('the header sky is animated in both themes, with keyframes in order', () => {
  for (const theme of ['day', 'night']) {
    const { 'header.svg': svg } = render({ config: {}, art: null, data, user: 'a', offset: 0, now: new Date(), theme });
    assert.match(svg, /class="cloud"/);
    assert.match(svg, theme === 'day' ? /class="wing"/ : /class="shoot1"/);
    for (const [, frames] of svg.matchAll(/@keyframes shoot\d\{((?:[\d.]+%\{[^}]*\})+)\}/g)) {
      const stops = [...frames.matchAll(/([\d.]+)%/g)].map((m) => Number(m[1]));
      assert.deepEqual(stops, [...stops].sort((x, y) => x - y));
      assert.ok(stops.at(-1) <= 100);
    }
  }
});

test('an unknown icon or theme fails with a clear message', () => {
  const input = { art: null, data, user: 'a', offset: 0, now: new Date(), theme: 'day' };
  assert.throws(() => render({ ...input, config: { ai: [{ icon: 'nope', label: 'x' }] } }), /Unknown icon "nope"/);
  assert.throws(() => render({ ...input, config: {}, theme: 'dusk' }), /Unknown theme/);
});

test('stats add up every page of repositories', async () => {
  const page = (endCursor, stars, size) => ({
    data: { user: {
      createdAt: data.createdAt, pullRequests: { totalCount: 2 }, issues: { totalCount: 3 },
      contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: [{ contributionLevel: 'FOURTH_QUARTILE', weekday: 0 }] }] } },
      repositories: {
        pageInfo: { hasNextPage: Boolean(endCursor), endCursor },
        nodes: [{ stargazerCount: stars, languages: { edges: [{ size, node: { name: 'PHP' } }] } }],
      },
    } },
  });
  const fetch = async (url, { body }) => {
    const answer = url.includes('/search/commits') ? { total_count: 9 }
      : JSON.parse(body).variables.after ? page(null, 2, 20) : page('next', 1, 10);
    return { ok: true, json: async () => answer };
  };
  assert.deepEqual(await fetchStats({ user: 'a', token: 't', fetch }), {
    createdAt: data.createdAt, commits: 9, pullRequests: 2, issues: 3, stars: 3,
    languages: [{ name: 'PHP', size: 30 }], calendar: [[{ level: 4, weekday: 0 }]],
  });
});

test('an API error stops the run, so the published images stay as they were', async () => {
  const fetch = async () => ({ ok: false, status: 403 });
  await assert.rejects(fetchStats({ user: 'a', token: 't', fetch }), /403/);
});

test('reads the time zone from the profile page', async () => {
  const page = (html) => async () => ({ ok: true, text: async () => html });
  assert.equal(await fetchUtcOffset({ user: 'a', fetch: page('<profile-timezone data-hours-ahead-of-utc="-6.0">') }), -6);
  assert.equal(await fetchUtcOffset({ user: 'a', fetch: page('<html>') }), null);
});
