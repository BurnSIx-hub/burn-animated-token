/** Finds a finger in the picture by the line drawn along it, and paints what is under the fingers. */
import { FINGERS, HALF, colours as shares } from "./fingers.mjs";

const PLACES = 28; // where the width of a finger is measured
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const minus = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];

/** A drawn line as three joints: the bend is where it goes farthest from the straight way. */
export function joints(line) {
  const root = line[0], tip = line.at(-1), way = minus(tip, root), length = Math.hypot(...way) || 1;
  const walk = [0];
  for (let i = 1; i < line.length; i++) walk.push(walk[i - 1] + Math.hypot(...minus(line[i], line[i - 1])));
  const middle = () => { // a straight finger bends a little before its middle
    const to = 0.48 * walk.at(-1), i = Math.max(1, walk.findIndex((v) => v >= to)), k = (to - walk[i - 1]) / (walk[i] - walk[i - 1] || 1);
    return line[i - 1].map((v, n) => v + (line[i][n] - v) * k);
  };
  let bend = null, most = 0.07 * length;
  line.forEach((p, i) => {
    if (walk[i] < 0.25 * walk.at(-1) || walk[i] > 0.75 * walk.at(-1)) return;
    const [x, y] = minus(p, root), away = Math.abs(x * way[1] - y * way[0]) / length;
    if (away > most) [bend, most] = [p, away];
  });
  return Object.fromEntries(Object.entries({ root, bend: bend ?? middle(), tip }).map(([key, p]) => [key, p.map((v) => Math.round(v * 10) / 10)]));
}

export const length = ({ root, bend, tip }) => Math.hypot(...minus(bend, root)) + Math.hypot(...minus(tip, bend));

const differ = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], 0.7 * (a[3] - b[3]));

/** Colours of the fingers, taken along their lines. Odd ones are left out: the line may have been drawn over the edge. */
function palette(pixels, parts) {
  const all = parts.flatMap(({ root, bend, tip }) => [[root, bend], [bend, tip]].flatMap(([a, b]) => Array.from({ length: 12 }, (_, i) => pixels.at(a.map((v, n) => v + (b[n] - v) * (i + 0.5) / 12)))));
  return all.filter((one) => all.filter((other) => differ(one, other) < 0.1).length > all.length * 0.06);
}

/** Where the colours of the fingers end and the rest begins: the value that parts them best. */
function border(values) {
  const bins = new Float32Array(48), sum = values.length;
  for (const v of values) bins[Math.min(47, Math.floor(v * 96))]++;
  const mean = bins.reduce((a, n, i) => a + n * i, 0) / sum;
  let best = 0, at = 12, count = 0, part = 0;
  for (let i = 0; i < 47; i++) {
    count += bins[i]; part += bins[i] * i;
    if (!count || count === sum) continue;
    const between = (mean * count - part) ** 2 / (count * (sum - count));
    if (between > best) [best, at] = [between, i + 1];
  }
  return clamp(at / 96, 0.05, 0.16);
}

/** Half of the width on both sides along the finger, and how far it goes beyond the end of the line. */
function measure(pixels, part, others, colours) {
  const { root, bend, tip } = part, all = length(part), first = Math.hypot(...minus(bend, root)), step = Math.max(0.5, all / 200), steps = Math.ceil(0.25 * all / step), usual = 0.075 * all;
  const place = (s) => {
    const on = s * all, [a, b, k] = on < first ? [root, bend, on / first] : [bend, tip, (on - first) / (all - first)], way = minus(b, a), l = Math.hypot(...way) || 1;
    return { p: [a[0] + way[0] * k, a[1] + way[1] * k], way: [way[0] / l, way[1] / l] };
  };
  const strange = (p) => Math.min(0.5, ...colours.map((one) => differ(one, pixels.at(p))));
  const ray = ({ p, way }) => Array.from({ length: steps }, (_, j) => { // null where another finger is closer
    const q = [p[0] + way[0] * j * step, p[1] + way[1] * j * step];
    return others.some((other) => bones(other, q) < j * step) ? null : strange(q);
  });
  const rays = [-1, 1].map((side) => Array.from({ length: PLACES }, (_, i) => { const { p, way } = place((i + 0.5) / PLACES); return ray({ p, way: [-way[1] * side, way[0] * side] }); })), front = ray(place(1));
  const known = [...rays.flat(2), ...front].filter((v) => v !== null), edge = border(known.length ? known : [0]);
  // As much of the finger as there is, and as little of the rest
  const worth = (row) => {
    const out = new Float32Array(row.length);
    let sum = 0;
    row.forEach((v, j) => {
      sum += v === null ? -0.3 : Math.max(edge - v, -0.15);
      out[j] = sum - (j * step < 0.025 * all ? 9 : 0) - 0.008 * ((j * step - usual) / usual) ** 2;
    });
    return out;
  };
  const sides = rays.map((side) => {
    // The best line of all along the finger: its edge does not jump
    const rows = side.map(worth), cost = rows.map(() => new Float32Array(steps)), from = rows.map(() => new Int16Array(steps));
    for (let i = 0; i < PLACES; i++) for (let j = 0; j < steps; j++) {
      let best = i ? -Infinity : 0, where = j;
      if (i) for (let d = -4; d <= 4; d++) {
        const v = (cost[i - 1][j + d] ?? -Infinity) - 0.05 * Math.abs(d);
        if (v > best) [best, where] = [v, j + d];
      }
      cost[i][j] = best + rows[i][j];
      from[i][j] = where;
    }
    const wide = new Float32Array(PLACES);
    let j = cost.at(-1).indexOf(Math.max(...cost.at(-1)));
    for (let i = PLACES - 1; i >= 0; i--) { wide[i] = (j + 0.5) * step; j = from[i][j]; }
    return wide.map((_, i) => (wide[Math.max(i - 1, 0)] + 2 * wide[i] + wide[Math.min(i + 1, PLACES - 1)]) / 4);
  });
  const ends = worth(front), round = 0.7 * (sides[0].at(-1) + sides[1].at(-1)); // a tip is no longer than it is wide
  return { ...part, sides, limit: edge, first: first / all, ahead: Math.min((ends.indexOf(Math.max(...ends)) + 0.5) * step, round) };
}

/** Distance from a point to the line of a finger. */
function bones({ root, bend, tip }, p) {
  return Math.min(...[[root, bend], [bend, tip]].map(([a, b]) => {
    const way = minus(b, a), k = clamp(dot(minus(p, a), way) / dot(way, way), 0, 1);
    return Math.hypot(p[0] - a[0] - way[0] * k, p[1] - a[1] - way[1] * k);
  }));
}

/** Distance from a point to the edge of the finger, less than nothing inside, and the place along it: 0 at the knuckle, 1 at the joint, 2 at the tip. */
function distance({ root, bend, tip, sides, first, ahead }, p) {
  const u = minus(bend, root), v = minus(tip, bend), s = dot(minus(p, root), u) / dot(u, u), t = dot(minus(p, bend), v) / dot(v, v);
  const away = (a, way, k) => { k = clamp(k, 0, 1); return Math.hypot(p[0] - a[0] - way[0] * k, p[1] - a[1] - way[1] * k); };
  const one = away(root, u, s) <= away(bend, v, t), [a, way, k] = one ? [root, u, s] : [bend, v, t], l = Math.hypot(...way), [x, y] = minus(p, a);
  const across = (way[0] * y - way[1] * x) / l, wide = sides[across < 0 ? 0 : 1], where = clamp((one ? clamp(s, 0, 1) * first : first + clamp(t, 0, 1) * (1 - first)) * PLACES - 0.5, 0, PLACES - 1.001);
  const i = Math.floor(where), half = wide[i] + (wide[i + 1] - wide[i]) * (where - i), along = one ? Math.min(k, 1) : 1 + Math.max(k, 0);
  if (!one && k > 1) {
    const beyond = (k - 1) * l, far = Math.hypot(beyond / ahead, across / half); // half an ellipse
    return [far < 0.01 ? -Math.min(ahead, half) : (far - 1) * far / Math.hypot(beyond / ahead ** 2, across / half ** 2), along];
  }
  return [(one && k < 0 ? Math.abs(across) : away(a, way, k)) - half, along];
}

/** Gaussian blur of colours in a square, four numbers each. */
function blur(from, side, sigma) {
  const r = Math.ceil(sigma * 2.5), kernel = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))), sum = kernel.reduce((a, b) => a + b);
  const pass = (source, step, line) => {
    const to = new Float32Array(source.length);
    for (let l = 0; l < side; l++) for (let i = 0; i < side; i++) for (let c = 0; c < 4; c++) {
      let v = 0;
      for (let k = -r; k <= r; k++) v += kernel[k + r] * source[(l * line + clamp(i + k, 0, side - 1) * step) * 4 + c];
      to[(l * line + i * step) * 4 + c] = v / sum;
    }
    return to;
  };
  return pass(pass(from, 1, side), side, 1);
}

/**
 * Study the fingers.
 * @param {Pixels} pixels  The whole picture
 * @param {{root: number[], bend: number[], tip: number[]}[]} parts
 * @returns {{box: number[], edge: number, map: Uint8ClampedArray}}  Where the map lies in the picture, how thick the outline of a finger is, and the map with premultiplied colours
 */
export function study(pixels, parts) {
  const colours = palette(pixels, parts), own = shares(parts);
  const fingers = parts.slice(0, FINGERS).map((part) => measure(pixels, part, parts.filter((other) => other !== part), colours)), points = parts.flatMap(({ root, bend, tip }) => [root, bend, tip]);
  const wide = fingers.reduce((sum, { sides }) => sum + sides[0].reduce((a, b) => a + b) + sides[1].reduce((a, b) => a + b), 0) / PLACES / fingers.length, edge = clamp(0.18 * wide, 0.6, 100);
  const most = Math.max(...parts.map(length)), [xs, ys] = [0, 1].map((n) => points.map((p) => p[n])), low = [Math.min(...xs), Math.min(...ys)], high = [Math.max(...xs), Math.max(...ys)];
  const side = Math.max(high[0] - low[0], high[1] - low[1]) + 0.9 * most, unit = Math.max(1, side / (HALF - 10)), span = Math.min(HALF - 8, Math.ceil(side / unit)), gap = (HALF - span) >> 1;
  const box = [...[0, 1].map((n) => Math.round((low[n] + high[n]) / 2 - unit * HALF / 2)), Math.round(unit * 1000) / 1000], k = box[2];
  const count = span * span, floor = new Float32Array(count * 4), masks = new Float32Array(count * 3), hole = new Uint8Array(count), good = new Uint8Array(count), holes = [];
  for (let y = 0, i = 0; y < span; y++) for (let x = 0; x < span; x++, i++) {
    const p = [box[0] + (x + gap + 0.5) * k, box[1] + (y + gap + 0.5) * k], all = fingers.map((finger) => distance(finger, p));
    floor.set(pixels.at(p), i * 4);
    let near = 0;
    all.forEach(([d, along], n) => {
      if (d < all[near][0]) near = n;
      let depth = 0.9 * edge - d; // its painted outline goes with the finger, but nothing of its neighbours
      all.forEach(([other], m) => { if (m !== n) depth = Math.min(depth, other + 0.2 * edge); });
      masks[i * 3 + own[n]] = Math.max(masks[i * 3 + own[n]], clamp(0.5 + depth / (6 * edge), 0, 1));
    });
    const [d, along] = all[near], next = Math.min(...all.filter((_, n) => n !== near).map(([other]) => other));
    // Nothing at all beside a finger is nothing under it too
    if (floor[i * 4 + 3] < 0.6 && d > 1.4 * edge) { good[i] = 1; continue; }
    // Beside a knuckle there may be the skin of the hand: it stays, and shows when the finger goes up
    if (d > 0.3 * edge && d < 5 * edge && along < 0.9 && colours.some((one) => differ(one, pixels.at(p)) < fingers[near].limit)) good[i] = 2;
    else if (d < 3.7 * edge && along < 0.7 && next < 2.5 * edge) continue; // where fingers part there is skin under them too
    else if ((d < 3.7 * edge && along > 0.05) || (d + next < 7 * edge && along > 0.4)) { hole[i] = 1; holes.push(i); }
    else if (d > 4.2 * edge && all.every(([, a]) => a > 0.05)) good[i] = 1; // behind the knuckles there is the hand
  }
  // Under the fingers: what is around, the nearest counts most
  const filled = floor.slice(), reach = Math.ceil(0.7 * most / k), skin = 1.6 * edge / k, // skin only spreads to its very edge
    turns = Array.from({ length: 48 }, (_, i) => [Math.cos(i * Math.PI / 24), Math.sin(i * Math.PI / 24)]);
  for (const i of holes) {
    const x = i % span, y = (i / span) | 0, sum = [0, 0, 0, 0];
    let weight = 0;
    for (const [a, b] of turns) for (let s = 1.5; s < reach; s += 1.5) {
      const X = Math.round(x + a * s), Y = Math.round(y + b * s);
      if (X < 0 || Y < 0 || X >= span || Y >= span) break;
      const at = Y * span + X;
      if (!good[at] || (good[at] === 2 && s > skin)) continue;
      const w = s ** -2.2;
      for (let c = 0; c < 4; c++) sum[c] += floor[at * 4 + c] * w;
      weight += w;
      break;
    }
    if (weight) for (let c = 0; c < 4; c++) filled[i * 4 + c] = sum[c] / weight;
  }
  const smooth = blur(filled, span, Math.max(0.6, 0.15 * wide / k)), map = new Uint8ClampedArray(HALF * HALF * 8);
  for (let i = 0; i < count; i++) {
    const left = ((((i / span) | 0) + gap) * HALF * 2 + i % span + gap) * 4, from = hole[i] ? smooth : floor;
    for (let c = 0; c < 4; c++) map[left + c] = 255 * from[i * 4 + c];
    for (let c = 0; c < 3; c++) map[left + HALF * 4 + c] = 255 * masks[i * 3 + c];
    map[left + HALF * 4 + 3] = 255;
  }
  return { box, edge: Math.round(edge * 100) / 100, map };
}
