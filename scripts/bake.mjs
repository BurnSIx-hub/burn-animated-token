/** Turns rough brush strokes into soft masks. No Foundry here: plain numbers in, plain numbers out. */

/** Three box passes in both directions are close to a Gaussian blur. */
export function blur(source, width, height, sigma) {
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2)), k = 1 / (2 * r + 1);
  let from = Float32Array.from(source), to = new Float32Array(from.length);
  const pass = (lines, length, line, step) => {
    for (let l = 0; l < lines; l++) {
      const start = l * line, last = start + (length - 1) * step;
      let sum = from[start] * (r + 1);
      for (let i = 1; i <= r; i++) sum += from[Math.min(start + i * step, last)];
      for (let i = 0; i < length; i++) {
        const at = start + i * step;
        to[at] = sum * k;
        sum += from[Math.min(at + (r + 1) * step, last)] - from[Math.max(at - r * step, start)];
      }
    }
    [from, to] = [to, from];
  };
  for (let i = 0; i < 3; i++) {
    pass(height, width, width, 1);
    pass(width, height, 1, width);
  }
  return from;
}

/** Makes masks for one picture. `solid` is its opacity, 0–1, at the size of the masks. */
export class Baker {
  #near = new Map(); // sigma → how much of the figure there is around a pixel

  constructor(solid, width, height) {
    Object.assign(this, { solid, width, height });
  }

  /**
   * Average paint over the figure around each pixel. Empty space does not count, so a lock painted up to its outline
   * moves together with the outline, and the movement fades a little way outside it.
   */
  soften(paint, sigma) {
    const { solid, width, height } = this;
    if (!this.#near.has(sigma)) this.#near.set(sigma, blur(solid, width, height, sigma));
    const near = this.#near.get(sigma), out = blur(paint.map((v, i) => v * solid[i]), width, height, sigma);
    for (let i = 0; i < out.length; i++) out[i] = out[i] / (near[i] + 1e-3) * Math.min(1, near[i] / 0.04);
    return out;
  }

  /**
   * The same for a head or an arm, but the movement goes on far outside the figure: what turns there comes from inside.
   * `sharp` is how many times sooner than the paint fades the part becomes whole.
   */
  extend(paint, sigma, sharp) {
    const { solid, width, height } = this, over = new Float32Array(paint.length), under = new Float32Array(paint.length).fill(1e-9), own = paint.map((v, i) => v * solid[i]);
    for (const [wide, share] of [[1, 1], [8, 1e-3]]) { // the farther from the figure, the wider the look around
      const s = sigma * wide;
      if (!this.#near.has(s)) this.#near.set(s, blur(solid, width, height, s));
      const near = this.#near.get(s), some = blur(own, width, height, s);
      for (let i = 0; i < over.length; i++) { over[i] += share * some[i]; under[i] += share * near[i]; }
    }
    return over.map((v, i) => Math.min(1, Math.max(0, sharp * v / under[i])));
  }

  /** What must stand still: fully so up to the edge of the paint. */
  guard(paint) {
    return this.soften(paint, 3).map((v) => Math.min(1, 2 * v));
  }
}

/** A head or an arm is held where it is closest to the chest, and its far end is the crown or the fingers: a guess for the arrow. */
export function guessJoint({ kind }, paint, solid, width, [cx, chest]) {
  const cells = [];
  for (let i = 0; i < paint.length; i++) {
    if (paint[i] <= 0.5 || solid[i] <= 0.25) continue; // a ghost is see-through all over
    const x = i % width, y = (i / width) | 0;
    cells.push([Math.hypot(x - cx, y - chest), x, y]);
  }
  if (!cells.length) return null;
  cells.sort((a, b) => a[0] - b[0]);
  const few = Math.ceil(cells.length * 0.08), middle = (list) => [1, 2].map((n) => list.reduce((sum, cell) => sum + cell[n], 0) / list.length);
  const root = middle(cells.slice(0, few)), end = middle(cells.slice(-few)), share = kind === "head" ? 1 : 0.72; // the wrist is before the fingers
  return { root, tip: root.map((v, n) => v + (end[n] - v) * share) };
}

/** Where the paint starts and ends from top to bottom: a guess for the arrow. */
export function guessArrow(paint, solid, width, height) {
  const rows = new Float64Array(height), sums = new Float64Array(height);
  let top = height, bottom = -1;
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const w = paint[i] * solid[i];
      if (w < 0.25) continue;
      rows[y] += w;
      sums[y] += w * x;
    }
    if (rows[y] > 0) { top = Math.min(top, y); bottom = y; }
  }
  if (bottom < 0) return null;
  const band = Math.max(1, Math.round((bottom - top + 1) * 0.12));
  const middle = (from) => {
    let w = 0, x = 0;
    for (let y = from; y < from + band; y++) { w += rows[y] ?? 0; x += sums[y] ?? 0; }
    return w ? x / w : width / 2;
  };
  return { root: [middle(top), top], tip: [middle(bottom - band + 1), Math.max(bottom, top + height / 50)] };
}
