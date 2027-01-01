// The animated snake: it eats the contribution calendar, lightest days first,
// then returns to where it started so the loop has no jump.
import { box, canvas, rect } from './draw.mjs';

export const LENGTH = 6;
const STEP_SECONDS = 0.1;
const CELL = 12;
const key = (x, y) => `${x},${y}`;

// Breadth-first search; returns the cells to walk (start excluded) or null.
function search(from, isGoal, blocked, columns) {
  const previous = new Map([[key(...from), null]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (head > 0 && isGoal(x, y)) {
      const path = [];
      for (let at = [x, y]; previous.get(key(...at)); at = previous.get(key(...at))) path.unshift(at);
      return path;
    }
    for (const [i, j] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const next = [x + i, y + j];
      const id = key(...next);
      // Row -1 is a free lane above the calendar, where the snake starts.
      if (next[0] < 0 || next[0] >= columns || next[1] < -1 || next[1] > 6 || previous.has(id) || blocked.has(id)) continue;
      previous.set(id, [x, y]);
      queue.push(next);
    }
  }
  return null;
}

// Returns one loop of head positions plus the step at which each day is eaten.
export function route(weeks) {
  const columns = Math.max(weeks.length, LENGTH);
  const food = new Map();
  weeks.forEach((week, x) => week.forEach(({ level, weekday }) => { if (level) food.set(key(x, weekday), level); }));

  const lane = Array.from({ length: LENGTH }, (_, i) => [i, -1]);
  const path = [lane.at(-1)];
  const eaten = new Map();
  // The cells the body will still occupy after the next step.
  const body = () => new Set([...lane.slice(0, -1), ...path].slice(1 - LENGTH).map((c) => key(...c)));
  const walk = (steps) => {
    for (const step of steps) {
      path.push(step);
      const id = key(...step);
      if (food.has(id)) {
        food.delete(id);
        eaten.set(id, path.length - 1);
      }
    }
  };
  for (let level = 1; level <= 4; level++) {
    while ([...food.values()].includes(level)) {
      const from = path.at(-1);
      const goal = (x, y) => food.get(key(x, y)) === level;
      walk(search(from, goal, body(), columns) ?? search(from, goal, new Set(), columns));
    }
  }
  // Home: come up into (0,-1) from below, then run right to the starting cell.
  const from = path.at(-1);
  const corner = (x, y) => x === 0 && y === 0;
  walk(search(from, corner, new Set([...body(), ...lane.map((c) => key(...c))]), columns)
    ?? search(from, corner, new Set(), columns) ?? []);
  walk(lane);
  path.pop(); // The last cell is the first one again.
  return { path, eaten };
}

export function snake(weeks, theme) {
  const { path, eaten } = route(weeks);
  const steps = path.length;
  const seconds = (steps * STEP_SECONDS).toFixed(2);
  const left = Math.round((680 - (weeks.length * CELL - 2)) / 2);
  const top = 20;
  const centre = ([x, y]) => [left + x * CELL + 5, top + y * CELL + 5];
  const percent = (i) => `${+((i / steps) * 100).toFixed(4)}%`;

  let move = '';
  let turn = '';
  let heading = null;
  for (let i = 0; i < steps; i++) {
    const here = path[i];
    const next = path[(i + 1) % steps];
    const dx = next[0] - here[0];
    const dy = next[1] - here[1];
    const angle = dx === 1 ? 0 : dy === 1 ? 90 : dx === -1 ? 180 : 270;
    // Movement is linear between keyframes, so only corners need one.
    if (angle !== heading) {
      const [x, y] = centre(here);
      move += `${percent(i)}{transform:translate(${x}px,${y}px)}`;
      turn += `${percent(i)}{transform:rotate(${angle}deg)}`;
      heading = angle;
    }
  }
  const [x0, y0] = centre(path[0]);
  move += `100%{transform:translate(${x0}px,${y0}px)}`;

  let css = `@keyframes m{${move}}@keyframes t{${turn}}` +
    `.s{animation:m ${seconds}s linear infinite}.h{animation:t ${seconds}s step-end infinite}`;
  let cells = '';
  weeks.forEach((week, x) => week.forEach(({ level, weekday }) => {
    const step = eaten.get(key(x, weekday));
    const id = `c${x}_${weekday}`;
    const [cx, cy] = centre([x, weekday]);
    cells += `<rect${step === undefined ? '' : ` class="${id}"`} x="${cx - 5}" y="${cy - 5}" width="10" height="10" fill="${theme.levels[level]}"/>`;
    if (step !== undefined) {
      css += `@keyframes ${id}{0%{fill:${theme.levels[level]}}${percent(step)},100%{fill:${theme.levels[0]}}}` +
        `.${id}{animation:${id} ${seconds}s step-end infinite}`;
    }
  }));

  // Segment k runs the same animation as the head, k steps behind.
  const delay = (k) => `style="animation-delay:-${(((steps - k) % steps) * STEP_SECONDS).toFixed(2)}s"`;
  let body = '';
  for (let k = LENGTH - 1; k > 0; k--) {
    body += `<g class="s" ${delay(k)}>${rect(-5, -5, 10, 10, theme.snake[k % 2])}</g>`;
  }
  const head = `<g class="s" ${delay(0)}><g class="h">${rect(-6, -6, 12, 12, theme.snake[0])}` +
    `${rect(1, -4, 3, 3, '#11121f')}${rect(6, -1, 4, 2, '#e0607e')}</g></g>`;

  const days = weeks.flat().filter((d) => d.level).length;
  const svg = canvas(680, 112, `Animated snake eating ${days} days of contributions`);
  svg.add(`<style>${css}</style>`, box(0, 0, 680, 112, theme.bg, theme.line), cells, body, head);
  return svg.toString();
}
