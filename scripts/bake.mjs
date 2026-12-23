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

  /** What must stand still: fully so up to the edge of the paint. */
  guard(paint) {
    return this.soften(paint, 3).map((v) => Math.min(1, 2 * v));
  }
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
