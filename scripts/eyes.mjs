/** Studies an open eye so that it can be closed: colours of the lid, lashes, hair over the eye. No Foundry here: plain numbers in, plain numbers out. */

import { ABOVE, LEFT, SHEET, ZOOM, frame } from "./blink.mjs";

const N = SHEET * SHEET;
const INK = 0.04; // lashes are almost black, dark hair is lighter than them by more than this
const FUR = [0.045, 0.065]; // how rough the skin under the eye is: on fur the lashes cannot be told from the strokes
const NEAR = 0.35; // how much less clear than the crease the edge of a lid may be
const EVEN = 0.36; // spread of brightness, in shares of it: skin of the lid 0.2–0.3, inside of an eye mostly 0.4–1
const SHAKE = 0.05; // how far off the hand may be, in widths of the eye
const DOT = ZOOM / 45; // pixels of the sheet in a "dot" of the search for a lock

const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bright = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const arch = (s, top) => 1 - (s < top ? (top - s) / top : (s - top) / (1 - top)) ** 2;
const middle = (list, share = 0.5) => list.length ? Float32Array.from(list).sort()[Math.min(list.length - 1, Math.floor(list.length * share))] : 0;

/** A picture as numbers. `unit` is how many of its pixels there are in a unit of the .live.json file. */
export class Pixels {
  constructor({ data, width, height }, unit) { Object.assign(this, { data, width, height, unit }); }

  /** Premultiplied colour, 0–1, at a point given in units. */
  at([x, y]) {
    const { data, width, height, unit } = this, out = [0, 0, 0, 0];
    x = clamp(x * unit - 0.5, 0, width - 1.001); y = clamp(y * unit - 0.5, 0, height - 1.001);
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    for (const [at, k] of [[j * width + i, (1 - u) * (1 - v)], [j * width + i + 1, u * (1 - v)], [(j + 1) * width + i, (1 - u) * v], [(j + 1) * width + i + 1, u * v]]) {
      const a = data[at * 4 + 3] / 255 * k;
      for (let c = 0; c < 3; c++) out[c] += data[at * 4 + c] / 255 * a;
      out[3] += a;
    }
    return out;
  }
}

/** Gaussian blur of a sheet with rows of a given length. */
function soft(from, sigma, side = SHEET) {
  const r = Math.max(1, Math.ceil(sigma * 3)), kernel = Float32Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const all = kernel.reduce((a, b) => a + b), rows = from.length / side;
  const pass = (source, lines, length, line, step) => {
    const to = new Float32Array(source.length), row = new Float32Array(length + 2 * r);
    for (let l = 0; l < lines; l++) {
      for (let i = 0; i < row.length; i++) row[i] = source[l * line + clamp(i - r, 0, length - 1) * step];
      for (let i = 0; i < length; i++) {
        let sum = 0;
        for (let k = 0; k <= 2 * r; k++) sum += kernel[k] * row[i + k];
        to[l * line + i * step] = sum / all;
      }
    }
    return to;
  };
  return pass(pass(from, rows, side, side, 1), side, rows, 1, side);
}

/** The largest value in a disc around each pixel, or the smallest. */
function widest(from, r, sign = 1) {
  const reach = (r + 0.3) ** 2, out = new Float32Array(N).fill(-Infinity), rows = Array.from({ length: 2 * r + 1 }, (_, i) => Math.floor(Math.sqrt(reach - (i - r) ** 2)));
  const wide = new Float32Array(N); // the largest value within k pixels of the row, k grows
  for (let i = 0; i < N; i++) wide[i] = from[i] * sign;
  for (let k = 0; k <= r; k++) {
    if (k) for (let i = 0; i < N; i++) {
      const x = i % SHEET;
      if (x >= k && from[i - k] * sign > wide[i]) wide[i] = from[i - k] * sign;
      if (x + k < SHEET && from[i + k] * sign > wide[i]) wide[i] = from[i + k] * sign;
    }
    for (let n = 0; n < rows.length; n++) {
      if (rows[n] !== k) continue;
      const shift = (n - r) * SHEET;
      for (let i = Math.max(0, -shift), end = Math.min(N, N - shift); i < end; i++) if (wide[i + shift] > out[i]) out[i] = wide[i + shift];
    }
  }
  if (sign < 0) for (let i = 0; i < N; i++) out[i] = -out[i];
  return out;
}

/** Everything of `mask` that touches the seed. */
function touching(seed, mask) {
  const out = new Uint8Array(N), list = [];
  for (let i = 0; i < N; i++) if (seed[i] && mask[i]) { out[i] = 1; list.push(i); }
  while (list.length) {
    const i = list.pop(), x = i % SHEET;
    for (let dy = -SHEET; dy <= SHEET; dy += SHEET) for (let dx = -1; dx <= 1; dx++) {
      const j = i + dy + dx;
      if (j < 0 || j >= N || x + dx < 0 || x + dx >= SHEET || out[j] || !mask[j]) continue;
      out[j] = 1;
      list.push(j);
    }
  }
  return out;
}

/** The eye turned level, all sizes in shares of its width. */
class Sheet {
  constructor(pixels, eye) {
    this.f = frame(eye);
    this.top = this.f.hu - ABOVE;
    this.colour = [0, 1, 2, 3].map(() => new Float32Array(N));
    const fine = Math.max(1, Math.min(4, Math.ceil(this.f.w * pixels.unit / ZOOM))); // a large eye is averaged, not thinned out
    for (let i = 0; i < N; i++) for (let k = 0; k < fine * fine; k++) {
      const s = LEFT + (i % SHEET + (k % fine + 0.5) / fine) / ZOOM, h = this.top + (Math.floor(i / SHEET) + (Math.floor(k / fine) + 0.5) / fine) / ZOOM;
      const c = pixels.at(this.f.from(s, h));
      for (let n = 0; n < 4; n++) this.colour[n][i] += c[n] / (fine * fine);
    }
    this.light = this.bright(this.colour);
  }

  bright([r, g, b]) { return r.map((v, i) => 0.3 * v + 0.59 * g[i] + 0.11 * b[i]); }
  s(i) { return LEFT + (i % SHEET + 0.5) / ZOOM; }
  h(i) { return this.top + (Math.floor(i / SHEET) + 0.5) / ZOOM; }
  upper(s) { return this.f.hu * arch(clamp(s, 1e-4, 1 - 1e-4), this.f.su); }
  lower(s) { return this.f.hl * arch(clamp(s, 1e-4, 1 - 1e-4), this.f.sl); }

  /** A value between the pixels, x and y are pixels of the sheet. */
  read(from, x, y) {
    x = clamp(x - 0.5, 0, SHEET - 1.001); y = clamp(y - 0.5, 0, SHEET - 1.001);
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, at = j * SHEET + i;
    return (from[at] * (1 - u) + from[at + 1] * u) * (1 - v) + (from[at + SHEET] * (1 - u) + from[at + SHEET + 1] * u) * v;
  }

  /** Average of the pixels of a strip along a lid whose brightness is between two shares of all. */
  take(s0, s1, h0, h1, line, from, to) {
    const list = [];
    for (let a = 0; a < 24; a++) for (let b = 0; b < 12; b++) {
      const s = s0 + (s1 - s0) * a / 23, h = line.call(this, s) + h0 + (h1 - h0) * b / 11, x = (s - LEFT) * ZOOM, y = (h - this.top) * ZOOM;
      if (this.read(this.colour[3], x, y) > 0.6) list.push([0, 1, 2].map((n) => this.read(this.colour[n], x, y)));
    }
    return mean(list.sort((a, b) => bright(a) - bright(b)).slice(Math.floor(list.length * from), Math.max(1, Math.floor(list.length * to))));
  }
}

const mean = (list) => [0, 1, 2].map((n) => list.length ? list.reduce((sum, c) => sum + c[n], 0) / list.length : 0.5);

/**
 * Everything the shader needs to close one eye.
 * @param {Pixels} pixels
 * @param {{inner, outer, top, bottom: number[], lid: number, strands: number[][][]}} eye
 * @returns {{colours: object, folds: (lid: number) => object, grain: number, skin: Float32Array[], hide: Float32Array, lash: Float32Array, strand: Float32Array}}
 */
export function study(pixels, eye) {
  const sheet = new Sheet(pixels, eye), { colour, light } = sheet, { upper, lower } = sheet;
  const colours = {
    cheek: sheet.take(0.1, 0.45, 0.16, 0.34, lower, 0.45, 0.85), cheekOut: sheet.take(0.55, 0.9, 0.16, 0.34, lower, 0.45, 0.85),
    ...folds(eye.lid),
    lash: sheet.take(0.2, 0.8, -0.09, 0.03, upper, 0.02, 0.22)
  };
  const strand = new Float32Array(N), { fur, ...masks } = lashes();
  for (const line of eye.strands) lock(sheet, line).forEach((v, i) => { strand[i] = Math.max(strand[i], v); });
  // Smooth skin needs almost no strokes on the lid, and a scar or a tear under the eye must not be repeated there
  return { ...masks, colours, folds, ...ball(), strand, fur, grain: 0.25 + 0.75 * ramp(0.03, 0.065, fur) };

  /**
   * The coloured part of the eye. Its circle is looked for by its left and right edges, where it meets the white:
   * from above and below it is often covered by the lids.
   * @returns {{iris: number[]|null, white: number}}  Middle and radius in widths of the eye, nothing if there is no clear answer.
   *   `white` is how light the white of the eye is
   */
  function ball() {
    const seen = [], { hu, hl } = sheet.f, high = hl - hu;
    for (let i = 0; i < N; i++) {
      const s = sheet.s(i), h = sheet.h(i);
      if (s < 0.04 || s > 0.96 || h < upper.call(sheet, s) + 0.02 || h > lower.call(sheet, s) - 0.02) continue;
      const c = colour.map((one) => one[i]), pure = Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
      seen.push([s, h, light[i] - 0.6 * pure, light[i] - 0.3 * pure]);
    }
    const white = Math.max(0.05, middle(seen.map((p) => p[3]), 0.85)), list = seen.map((p) => p[2]), dark = middle(list, 0.08), wide = middle(list, 0.92) - dark;
    if (seen.length < 60 || wide < 0.2) return { iris: null, white };
    for (const p of seen) p[2] = clamp((p[2] - dark) / wide);
    const gain = (s, h, r) => {
      const sum = [0, 0, 0, 0], count = [0, 0, 0, 0]; // inside and outside of the edge, on the left and on the right
      let core = 0, all = 0;
      for (const [x, y, v] of seen) {
        const d = Math.hypot(x - s, y - h) / r;
        if (d < 0.96) { core += v; all++; }
        if (d < 0.72 || d > 1.32 || (d > 0.96 && d < 1.04) || Math.abs(x - s) < 0.55 * d * r) continue;
        const at = (d > 1 ? 1 : 0) + (x < s ? 0 : 2);
        sum[at] += v;
        count[at]++;
      }
      const steps = [0, 2].filter((k) => count[k] > 5 && count[k + 1] > 5).map((k) => sum[k + 1] / count[k + 1] - sum[k] / count[k]);
      if (!steps.length || !all) return -1;
      const least = Math.min(...steps), even = steps.reduce((x, y) => x + y) / steps.length;
      return Math.min(even, least + 0.25) - (steps.length < 2 ? 0.12 : 0) + 0.25 * (0.6 - core / all) - 0.6 * Math.abs(h - (hu + hl) / 2) / high;
    };
    let best = null, most = 0.15;
    const least = Math.max(0.14, 0.36 * high), largest = Math.min(0.32, 1.05 * high);
    const look = (s, h, r) => {
      if (s < 0.2 || s > 0.8 || r < least - 0.001 || r > largest + 0.001) return;
      const now = gain(s, h, r);
      if (now > most) { most = now; best = [s, h, r]; }
    };
    for (let r = least; r <= largest + 0.001; r += 0.03) for (let s = 0.22; s < 0.79; s += 0.04) for (let k = -2; k <= 2; k++) look(s, (hu + hl) / 2 + k * high * 0.1, r);
    if (best) for (const step of [0.02, 0.01]) {
      const [s, h, r] = best;
      for (let n = 0; n < 27; n++) look(s + (n % 3 - 1) * step, h + (Math.floor(n / 3) % 3 - 1) * step, r + (Math.floor(n / 9) - 1) * step * 0.75);
    }
    return { iris: most > 0.36 ? best : null, white };
  }

  /** The height of the lid changes only the colours of its fold. */
  function folds(lid) {
    const take = (s0, s1) => sheet.take(s0, s1, -lid - 0.06, -lid + 0.02, upper, 0.25, 0.75);
    return { fold: take(0.2, 0.5), foldOut: take(0.5, 0.8) };
  }

  function lashes() {
    // The skin without lashes: thin dark lines are closed over, near the outer corner, where lashes are long, thicker ones too
    const closed = (r) => [0, 1, 2].map((n) => {
      const near = soft(widest(widest(colour[n], r), r, -1), r * 0.45);
      return near.map((v, i) => Math.max(v, colour[n][i]));
    });
    const fine = closed(Math.round(ZOOM * 0.075)), wide = closed(Math.round(ZOOM * 0.17));
    const s = new Float32Array(N), d = new Float32Array(N), near = new Float32Array(N), below = new Float32Array(N), ends = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      s[i] = sheet.s(i);
      d[i] = sheet.h(i) - sheet.upper(s[i]);
      near[i] = 1 - ramp(0.02, 0.4, 1 - s[i]);
      below[i] = ramp(0.07, 0.02, d[i]);
      ends[i] = ramp(-0.32, -0.22, s[i]) * ramp(1.32, 1.22, s[i]) * ramp(-0.02, 0.08, s[i]);
    }
    const skin = fine.map((c, n) => c.map((v, i) => v + (wide[n][i] - v) * near[i])), clear = sheet.bright(skin), thin = sheet.bright(fine);
    // The colour of lashes is that of the darkest pixels at the edge of the lid
    const edge = [];
    for (let i = 0; i < N; i++) if (Math.abs(d[i]) < 0.05 && s[i] > 0.15 && s[i] < 0.85) edge.push(i);
    edge.sort((a, b) => light[a] - light[b]);
    const dark = mean(edge.slice(0, Math.max(1, Math.round(edge.length * 0.12))).map((i) => colour.map((c) => c[i])));
    colours.lash = colours.lash.map((v, n) => Math.min(v, dark[n]));
    const ink = bright(colours.lash), depth = (from, i) => (from[i] - light[i]) / Math.max(from[i] - ink, 0.08);

    // Hairs that ride on the lid: what is dark and grows from its edge
    let lash = Float32Array.from(light, (_, i) => {
      const far = 0.055 + 0.2 * near[i];
      return clamp(depth(thin, i) * 1.35 - 0.18) * ramp(-far - 0.03, -far + 0.03, d[i]) * below[i] * ends[i];
    });
    const root = lash.map((v, i) => Math.abs(d[i]) < 0.06 && s[i] > -0.06 && s[i] < 1.06 && v > 0.2 ? 1 : 0);
    const grown = soft(Float32Array.from(touching(root, lash.map((v, i) => v > 0.12 || root[i] ? 1 : 0))), 0.9);
    lash = lash.map((v, i) => v * clamp(grown[i]));
    for (const piece of pieces(lash.map((v, i) => v > 0.2 && d[i] < -0.055 ? 1 : 0))) { // the crease runs above the edge and hardly touches it
      const columns = new Set(piece.map((i) => i % SHEET)), touch = new Set(piece.filter((i) => d[i] > -0.085).map((i) => i % SHEET));
      if (columns.size < 0.1 * ZOOM || touch.size >= 0.35 * columns.size || middle(piece.map((i) => 1 - s[i])) <= 0.05) continue;
      const crease = new Float32Array(N);
      for (const i of piece) crease[i] = 1;
      soft(crease, 1.4).forEach((v, i) => { if (v > 0.12) lash[i] = 0; });
    }

    // What to cover with clean skin when the lid goes down
    let hide = soft(Float32Array.from(light, (_, i) => {
      const far = 0.055 + 0.2 * near[i];
      return clamp(depth(clear, i) * 3 - 0.15) * ramp(-far - 0.05, -far + 0.05, d[i]) * below[i] * ends[i] * (0.25 + 0.75 * near[i]);
    }), ZOOM * 0.012);

    // Dark hair at the temple goes on beyond the eye and is thicker than a lash: it stays
    const r = Math.round(ZOOM * 0.035), black = soft(Float32Array.from(light, (v) => v < ink + INK ? 1 : 0), ZOOM * 0.03);
    const thick = widest(widest(light.map((_, i) => depth(clear, i) > 0.35 && black[i] <= 0.22 ? 1 : 0), r, -1), r);
    const hair = soft(Float32Array.from(touching(thick.map((v, i) => v && (s[i] > 1.27 || s[i] < -0.27 || d[i] < -0.055 - 0.2 * near[i] - 0.09) ? 1 : 0), thick)), ZOOM * 0.02)
      .map((v) => clamp(v * 1.6));

    // On fur every stroke looks like a lash
    const rough = soft(light, ZOOM * 0.05);
    let fur = 0, count = 0;
    for (let i = 0; i < N; i++) {
      const under = sheet.h(i) - sheet.lower(s[i]);
      if (under > 0.14 && under < 0.5 && s[i] > 0.1 && s[i] < 0.9) { fur += Math.abs(light[i] - rough[i]) / (rough[i] + 0.05); count++; }
    }
    const smooth = 1 - ramp(...FUR, fur / Math.max(1, count));
    lash = lash.map((v, i) => v * (1 - hair[i] * ramp(-0.02, -0.1, d[i])) * smooth);
    hide = hide.map((v, i) => Math.max(v * (1 - hair[i]) * smooth, lash[i]));
    return { skin, hide, lash, fur: fur / Math.max(1, count) };
  }
}

function pieces(mask) {
  const left = Uint8Array.from(mask), out = [];
  for (let i = 0; i < N; i++) {
    if (!left[i]) continue;
    const seed = new Uint8Array(N);
    seed[i] = 1;
    const piece = [];
    touching(seed, left).forEach((v, j) => { if (v) { piece.push(j); left[j] = 0; } });
    out.push(piece);
  }
  return out;
}

/**
 * A lock of hair along a line drawn by the user: both its edges are looked for where the colour changes,
 * so that they run smoothly, and the lid goes under what is between them.
 */
function lock(sheet, line) {
  const way = line.map((p) => { const [s, h] = sheet.f.to(p); return [(s - LEFT) * ZOOM, (h - sheet.top) * ZOOM]; });
  const marks = [0];
  for (let i = 1; i < way.length; i++) marks.push(marks[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
  const length = marks.at(-1), count = clamp(Math.round(length / DOT), 8, 160), none = new Float32Array(N);
  if (!(length > DOT * 3)) return none;
  const along = (r, axis) => {
    const u = length * r / (count - 1);
    let i = 1;
    while (i < marks.length - 1 && marks[i] < u) i++;
    return way[i - 1][axis] + (way[i][axis] - way[i - 1][axis]) * clamp((u - marks[i - 1]) / (marks[i] - marks[i - 1] || 1));
  };
  const [X, Y] = [0, 1].map((axis) => slide(Float32Array.from({ length: count }, (_, r) => along(r, axis)), 2));
  const side = Array.from(X, (_, r) => {
    const a = Math.max(0, r - 1), b = Math.min(count - 1, r + 1), x = X[b] - X[a], y = Y[b] - Y[a], l = Math.hypot(x, y) || 1;
    return [-y / l, x / l];
  });

  // The picture along the line, straightened
  const half = 0.24 * ZOOM / DOT, step = 0.5, wide = 2 * Math.round(half / step) + 1, off = (i) => (i - (wide - 1) / 2) * step;
  const strips = [0, 1, 2].map((n) => {
    const strip = new Float32Array(count * wide);
    for (let r = 0; r < count; r++) for (let i = 0; i < wide; i++) strip[r * wide + i] = sheet.read(sheet.colour[n], X[r] + side[r][0] * off(i) * DOT, Y[r] + side[r][1] * off(i) * DOT);
    return soft(strip, 0.8, wide);
  });
  const edge = new Float32Array(count * wide), inside = new Float32Array(count * wide);
  const core = strips.map((strip) => middle([...strip].filter((_, i) => Math.abs(off(i % wide)) <= 1.5)));
  for (let i = 0; i < edge.length; i++) {
    const x = i % wide, a = i - (x > 0), b = i + (x < wide - 1);
    edge[i] = Math.sqrt(strips.reduce((sum, strip) => sum + ((strip[b] - strip[a]) / 2) ** 2, 0));
    inside[i] = Math.exp(-strips.reduce((sum, strip, n) => sum + (strip[i] - core[n]) ** 2, 0) / (2 * 0.13 ** 2));
  }
  const most = middle(edge, 0.96) + 1e-6;

  // The best pair of edges, row after row: each may move by one place at a time
  const pair = wide * wide, back = [];
  let best = null;
  for (let r = 0; r < count; r++) {
    const sums = [0];
    for (let i = 0; i < wide; i++) sums.push(sums[i] + inside[r * wide + i]);
    const next = new Float32Array(pair).fill(-1e9), from = new Uint8Array(pair);
    for (let i = 0; i < wide; i++) for (let j = i + 2; j < wide; j++) {
      const full = sums[j + 1] - sums[i], size = j - i + 1, at = i * wide + j;
      const gain = Math.min(1, edge[r * wide + i] / most) + Math.min(1, edge[r * wide + j] / most) + 0.9 * full / size
        - 0.35 * (sums[wide] - full) / Math.max(1, wide - size) - 0.012 * Math.abs(off(i) + off(j));
      if (!best) { next[at] = gain; continue; }
      let top = -Infinity;
      for (let k = 0; k < 9; k++) {
        const a = Math.floor(k / 3) - 1, b = k % 3 - 1, u = i - a, v = j - b;
        if (u < 0 || v < 0 || u >= wide || v >= wide) continue;
        const value = best[u * wide + v] - 0.1 * (Math.abs(a) + Math.abs(b));
        if (value > top) { top = value; from[at] = k; }
      }
      next[at] = gain + top;
    }
    best = next;
    back.push(from);
  }
  let at = 0;
  for (let i = 1; i < pair; i++) if (best[i] > best[at]) at = i;
  const edges = [new Float64Array(count), new Float64Array(count)];
  for (let r = count - 1; r >= 0; r--) {
    const i = Math.floor(at / wide), j = at % wide, k = back[r][at];
    edges[0][r] = off(i);
    edges[1][r] = off(j);
    if (r) at = (i - Math.floor(k / 3) + 1) * wide + j - k % 3 + 1;
  }
  const [a, b] = edges.map(curve), points = [];
  for (let r = 0; r < count; r++) points.push([X[r] + side[r][0] * a[r] * DOT, Y[r] + side[r][1] * a[r] * DOT]);
  for (let r = count - 1; r >= 0; r--) points.push([X[r] + side[r][0] * b[r] * DOT, Y[r] + side[r][1] * b[r] * DOT]);
  return soft(filled(points), 0.4 * DOT);
}

/** Smooth a list of numbers, the ends stay near their places. */
function slide(list, sigma) {
  return list.map((_, i) => {
    let sum = 0, all = 0;
    for (let k = -6; k <= 6; k++) { const w = Math.exp(-k * k / (2 * sigma * sigma)); sum += w * list[clamp(i + k, 0, list.length - 1)]; all += w; }
    return sum / all;
  });
}

/** The edge of a lock is smooth: a cubic through its points, without those that lie apart, such as the iris or a glint. */
function curve(points) {
  const q = Array.from(points, (_, i) => 2 * i / (points.length - 1) - 1);
  let good = points.map(() => 1), k = [0, 0, 0, 0];
  for (let turn = 0; turn < 4; turn++) {
    const m = [0, 1, 2, 3].map((i) => [0, 1, 2, 3, 4].map((j) => points.reduce((sum, v, n) => sum + good[n] * q[n] ** i * (j < 4 ? q[n] ** j : v), i === j ? 1e-9 : 0)));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      if (i === j) continue;
      const f = m[j][i] / m[i][i];
      for (let c = i; c < 5; c++) m[j][c] -= f * m[i][c];
    }
    k = m.map((row, i) => row[4] / row[i]);
    const away = points.map((v, n) => Math.abs(k[0] + q[n] * (k[1] + q[n] * (k[2] + q[n] * k[3])) - v)), most = Math.max(0.6, 1.5 * middle(away));
    good = away.map((v) => v <= most ? 1 : 0);
  }
  return q.map((v) => k[0] + v * (k[1] + v * (k[2] + v * k[3])));
}

/** A polygon on the sheet, its edge pixels covered in part. */
function filled(points) {
  const out = new Float32Array(N), fine = 4;
  for (let row = 0; row < SHEET * fine; row++) {
    const y = (row + 0.5) / fine, cuts = [];
    points.forEach(([x0, y0], i) => {
      const [x1, y1] = points[(i + 1) % points.length];
      if ((y0 <= y) !== (y1 <= y)) cuts.push([x0 + (x1 - x0) * (y - y0) / (y1 - y0), y1 > y0 ? 1 : -1]);
    });
    cuts.sort((a, b) => a[0] - b[0]);
    for (let i = 0, turn = 0; i < cuts.length - 1; i++) {
      turn += cuts[i][1];
      if (!turn) continue;
      const a = clamp(cuts[i][0], 0, SHEET), b = clamp(cuts[i + 1][0], 0, SHEET), line = Math.floor(row / fine) * SHEET;
      for (let x = Math.floor(a); x < b; x++) out[line + x] = Math.min(1, out[line + x] + Math.max(0, Math.min(x + 1, b) - Math.max(x, a)) / fine);
    }
  }
  return out;
}

/**
 * The other two points of an eye from a line between its corners.
 * The lower lid has no clear edge, but in all eyes tried it lay at almost the same share of the width: 0.13–0.27.
 * Rather a little too low: a strip of white under a closed lid is seen at once, a covered lower lid is not.
 * On a head turned away the far eye is narrower but not lower, so there the lower lid also depends on `size`, the width of
 * the wider eye. Not in full: a half-closed eye would get a lid down to the cheek.
 */
export function guess(pixels, inner, outer, size = 0) {
  const w = Math.hypot(outer[0] - inner[0], outer[1] - inner[1]) || 1, right = outer[0] >= inner[0] ? 1 : -1;
  const x = [(outer[0] - inner[0]) / w, (outer[1] - inner[1]) / w], down = [-x[1] * right, x[0] * right];
  const put = ([a, b], s, h) => [a + (x[0] * s + down[0] * h) * w, b + (x[1] * s + down[1] * h) * w];
  // The hand is not exact, and a slightly wrong line may fit the crease better than the lid. So the lines around it are tried too
  let best = null;
  for (const a of [0, -SHAKE, SHAKE]) for (const b of [0, -SHAKE, SHAKE]) for (const [c, d] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const lid = upperLid(pixels, put(inner, c * SHAKE, a), put(outer, d * SHAKE, b));
    if (!best || lid.value > best.value) best = lid;
  }
  return { top: best.top, bottom: put(inner, 0.5, 0.22 * clamp(size / w, 1, 1.6)) };
}

/** The upper lid is a dark arc under lighter skin. */
function upperLid(pixels, inner, outer) {
  const w = Math.hypot(outer[0] - inner[0], outer[1] - inner[1]) || 1, right = outer[0] >= inner[0] ? 1 : -1;
  const x = [(outer[0] - inner[0]) / w, (outer[1] - inner[1]) / w], down = [-x[1] * right, x[0] * right]; // down in the picture, however the line was drawn
  const put = (s, h) => [0, 1].map((n) => inner[n] + (x[n] * s + down[n] * h) * w);
  const rows = 71, columns = 17, light = new Float32Array(rows * columns);
  for (let c = 0, i = 0; c < columns; c++) for (let r = 0; r < rows; r++) light[i++] = bright(pixels.at(put((c + 0.5) / columns, r * 0.02 - 0.7)));
  const average = light.reduce((a, b) => a + b) / light.length, spread = Math.sqrt(light.reduce((sum, v) => sum + (v - average) ** 2, 0) / light.length) || 1;
  const read = (c, h) => { const r = clamp((h + 0.7) * 50, 0, rows - 1.001), i = Math.floor(r), at = c * rows + i; return light[at] + (light[at + 1] - light[at]) * (r - i); };
  const arcs = [];
  for (let h = -0.6; h < -0.05; h += 0.01) {
    let best = null;
    for (const top of [0.4, 0.5, 0.6]) {
      let sum = 0, dark = 0;
      for (let c = 1; c < columns - 1; c++) {
        const y = h * arch((c + 0.5) / columns, top), here = read(c, y);
        sum += 0.28 * read(c, y - 0.16) - here + 0.3 * read(c, y + 0.16);
        dark -= here;
      }
      const value = sum / (columns - 2) / spread - 0.7 * (h + 0.13) ** 2;
      if (!best || value > best.value) best = { value, dark: (dark / (columns - 2) + average) / spread, at: [top, h] };
    }
    arcs.push(best);
  }
  let found = arcs.reduce((a, b) => b.value > a.value ? b : a);
  // An eye that looks down has a crease above the lid, almost as clear as its edge. The edge is the lower of the two,
  // it is not lighter, and between them there is even skin, while an open eye has a pupil, a glint and the white
  const even = ({ at: [, a] }, { at: [, b] }) => {
    const list = [];
    for (let c = 3; c < columns - 3; c++) for (const k of [0.3, 0.4, 0.5, 0.6, 0.7]) list.push(read(c, (a + (b - a) * k) * arch((c + 0.5) / columns, 0.5)));
    const mean = list.reduce((x, y) => x + y) / list.length;
    return Math.sqrt(list.reduce((sum, v) => sum + (v - mean) ** 2, 0) / list.length) / (mean + 0.03) < EVEN;
  };
  for (const [i, arc] of arcs.entries()) {
    const peak = arc.value >= (arcs[i - 1]?.value ?? -Infinity) && arc.value >= (arcs[i + 1]?.value ?? -Infinity);
    if (peak && arc.at[1] > found.at[1] + 0.1 && arc.value > found.value - NEAR && arc.dark > found.dark - 0.05 && even(found, arc)) found = arc;
  }
  return { value: found.value, top: put(...found.at) };
}

/** The sheets of all eyes as one opaque picture: clean skin on the left, masks on the right. */
export function pack(eyes, rows, out = new Uint8Array(SHEET * 2 * SHEET * rows * 4)) {
  out.fill(0);
  for (let i = 3; i < out.length; i += 4) out[i] = 255;
  eyes.forEach(({ skin, hide, lash, strand }, n) => {
    for (let i = 0; i < N; i++) {
      const at = ((n * SHEET + Math.floor(i / SHEET)) * SHEET * 2 + i % SHEET) * 4;
      [skin[0], skin[1], skin[2]].forEach((c, k) => { out[at + k] = Math.round(255 * clamp(c[i])); });
      [hide, lash, strand].forEach((c, k) => { out[at + SHEET * 4 + k] = Math.round(255 * clamp(c[i])); });
    }
  });
  return out;
}
