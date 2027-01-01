// The animated part of the header: twinkling and shooting stars with thin clouds at night,
// clouds and birds by day. CSS cannot be random, so each thing loops on its own period
// (none a multiple of another) and the combinations rarely repeat.
import { bitmap, disc, rect } from './draw.mjs';

const WIDTH = 680;
const FLIGHT_SECONDS = 1.1;

const CSS = '@keyframes drift{from{transform:translateX(-70px)}to{transform:translateX(690px)}}' +
  '.cloud{animation:drift linear infinite}' +
  '@keyframes twinkle{50%{opacity:.15}}.star{animation:twinkle ease-in-out infinite}' +
  '@keyframes flap{0%{opacity:1}50%{opacity:0}}.wing{animation:flap .5s step-end infinite}';

// A cloud that starts at x and keeps crossing the sky.
function cloud(x, y, seconds, colour) {
  const elapsed = (((x + 70) / 760) * seconds).toFixed(2);
  return `<g class="cloud" style="animation-duration:${seconds}s;animation-delay:-${elapsed}s">` +
    `${rect(8, y, 28, 8, colour)}${rect(0, y + 8, 52, 10, colour)}</g>`;
}

// Each flight is [second it starts, x, y]; the star is invisible the rest of the period.
function shootingStar(name, period, flights) {
  const percent = (second) => `${+((second / period) * 100).toFixed(3)}%`;
  const frames = flights.map(([at, x, y]) =>
    `${percent(at - 0.01)}{opacity:0;transform:translate(${x}px,${y}px)}` +
    `${percent(at)}{opacity:1;transform:translate(${x}px,${y}px)}` +
    `${percent(at + FLIGHT_SECONDS)}{opacity:0;transform:translate(${x - 140}px,${y + 70}px)}`).join('');
  let shape = rect(0, 0, 3, 3, '#fff');
  for (let i = 1; i <= 7; i++) shape += `<g opacity="${(1 - i / 8).toFixed(2)}">${rect(i * 4, -i * 2, 4, 2, '#f2f3fa')}</g>`;
  return `<style>@keyframes ${name}{0%{opacity:0}${frames}100%{opacity:0}}.${name}{animation:${name} ${period}s linear infinite}</style>` +
    `<g class="${name}" opacity="0">${shape}</g>`;
}

const WINGS = [
  ['x.....x', '.x...x.', '..x.x..', '...x...'],
  ['.......', '..xxx..', '.x.x.x.', 'x.....x'],
];

const bird = (x, y, colour) => WINGS.map((rows, i) =>
  `<g class="wing" style="animation-delay:-${i * 0.25}s">` +
  `${bitmap(rows.map((row) => [...row].map((c) => (c === 'x' ? colour : null))), x, y, 2)}</g>`).join('');

// A flight across the sky, bobbing a little, then a pause off screen.
function flock(name, { period, delay, from, to, y, birds }) {
  const stop = (percent, x, dy) => `${percent}%{transform:translate(${x}px,${y + dy}px)}`;
  const at = (fraction) => Math.round(from + (to - from) * fraction);
  const frames = stop(0, from, 0) + stop(15, at(0.25), -6) + stop(30, at(0.5), 2) + stop(45, at(0.75), -5) + stop(60, to, 0) + stop(100, to, 0);
  return `<style>@keyframes ${name}{${frames}}.${name}{animation:${name} ${period}s linear -${delay}s infinite}</style>` +
    `<g class="${name}">${birds.map(([dx, dy]) => bird(dx, dy, '#14233a')).join('')}</g>`;
}

function nightSky() {
  let out = '';
  for (let i = 0; i < 60; i++) {
    const star = rect(12 + ((i * 137) % 650), 10 + ((i * 53) % 86), 2, 2, i % 5 ? '#545a80' : '#f2f3fa');
    out += i % 3 ? star : `<g class="star" style="animation-duration:${2 + (i % 7) * 0.6}s;animation-delay:-${(i % 11) * 0.4}s">${star}</g>`;
  }
  return out + disc(596, 46, 22, '#f6e3b0') + disc(606, 40, 18, '#121428') +
    cloud(90, 40, 71, '#232747') + cloud(330, 16, 97, '#1d2040') + cloud(500, 74, 59, '#2a2e52') +
    shootingStar('shoot1', 11, [[1.5, 560, 14], [7.2, 300, 22]]) +
    shootingStar('shoot2', 17, [[4, 210, 12], [12.5, 640, 50]]) +
    shootingStar('shoot3', 29, [[9, 470, 30], [21, 150, 40]]);
}

function daySky() {
  return disc(596, 46, 24, '#ffd75e') +
    cloud(70, 34, 47, '#fff') + cloud(150, 20, 67, '#fff') + cloud(470, 28, 53, '#fff') + cloud(300, 8, 83, '#eaf7fd') +
    flock('flock1', { period: 19, delay: 3, from: -50, to: 700, y: 36, birds: [[0, 0], [-22, 12], [-26, -10]] }) +
    flock('flock2', { period: 31, delay: 24, from: 700, to: -50, y: 70, birds: [[0, 0]] });
}

// Clipped to the inside of the header frame, keeping the same coordinates.
export const sky = (day) =>
  `<style>${CSS}</style><svg x="4" y="4" width="${WIDTH - 8}" height="152" viewBox="4 4 ${WIDTH - 8} 152">` +
  `${day ? daySky() : nightSky()}</svg>`;
