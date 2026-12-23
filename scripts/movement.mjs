import { Baker, blur, guessArrow } from "./bake.mjs";
import { EFFECTS, KINDS, isEffect, spread } from "./effects.mjs";
import { PACKED } from "./art.mjs";

export const AREAS = 5; // as many as the shader takes
export const SIDE = 2048; // longest side of any picture in the units of a .live.json file
const CELL = 4; // units per mask pixel
const UNDO = 20;

const START = { hair: { reach: 16, speed: 1 }, cloth: { reach: 12, speed: 1 } };

/** Canvas of a given size with a context for reading pixels. */
function sheet(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d", { willReadFrequently: true });
}

/** Everything the user sets for one token: painted areas, what stands still, breathing, effects. */
export class Movement {
  /**
   * @param {HTMLCanvasElement} picture
   * @param {object|null} saved  An earlier .live.json, to go on from there
   */
  static async create(picture, saved) {
    const movement = new Movement(picture, saved);
    for (const part of ["paint", "effects"]) {
      if (saved?.[part]) await movement.#restore(part, saved[part]).catch((error) => {
        console.warn("burn-animated-token | The paint is damaged:", error);
        movement.lost.add(part);
      });
    }
    movement.bake();
    return movement;
  }

  constructor(picture, saved) {
    const k = SIDE / Math.max(picture.width, picture.height);
    this.saved = saved;
    this.size = saved?.size ?? [Math.round(picture.width * k), Math.round(picture.height * k)];
    this.width = Math.ceil(this.size[0] / CELL);
    this.height = Math.ceil(this.size[1] / CELL);
    const small = sheet(this.width, this.height);
    small.imageSmoothingQuality = "high";
    small.drawImage(picture, 0, 0, this.width, this.height);
    const { data } = small.getImageData(0, 0, this.width, this.height);
    this.solid = Float32Array.from({ length: this.width * this.height }, (_, i) => data[i * 4 + 3] / 255);
    this.baker = new Baker(this.solid, this.width, this.height);
    this.figure = this.#measure();
    this.breath = { ...(saved?.breath ?? this.#guessBreath()) };
    this.areas = [];
    this.effects = [];
    this.guard = this.#blank();
    this.pixels = [0, 1, 2, 3].map(() => new Uint8Array(this.width * this.height * 4).fill(255));
    this.textures = this.pixels.map((pixels) => PIXI.BaseTexture.fromBuffer(pixels, this.width, this.height,
      { alphaMode: PIXI.ALPHA_MODES.NPM, mipmap: PIXI.MIPMAP_MODES.OFF, scaleMode: PIXI.SCALE_MODES.LINEAR }));
  }

  #past = [];
  changed = false;
  lost = new Set(); // there was paint, but it could not be read

  #blank() { return { raw: new Uint8Array(this.width * this.height), soft: null, dirty: true }; }

  /** Box around the visible part of the picture: [left, top, right, bottom] in units. */
  #measure() {
    let [left, top, right, bottom] = [this.width, this.height, 0, 0];
    this.solid.forEach((v, i) => {
      if (v < 0.5) return;
      const x = i % this.width, y = (i / this.width) | 0;
      left = Math.min(left, x); right = Math.max(right, x + 1);
      top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
    });
    return right ? [left, top, right, bottom].map((v) => v * CELL) : [0, 0, ...this.size];
  }

  /** Chest and belt of a bust or of a whole figure. The user moves them if the guess is wrong. */
  #guessBreath() {
    const { width, solid } = this, [, top, , bottom] = this.figure, tall = bottom - top;
    const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1] ?? 0;
    const row = (y) => { const at = Math.min(this.height - 1, Math.round(y / CELL)) * width; return solid.subarray(at, at + width); };
    const wide = (from, to) => { // how much of the figure there is in a row, as a share of its height
      const rows = [];
      for (let y = top + tall * from; y < top + tall * to; y += CELL) rows.push(row(y).reduce((n, v) => n + (v > 0.5), 0) * CELL / tall);
      return middle(rows);
    };
    // A bust is thick all the way down to its cut, a whole figure ends in feet. Raised arms must not count
    const whole = wide(0, 1) + wide(0.87, 0.93) < 0.68;
    const chest = top + tall * (whole ? 0.27 : 0.6), belt = top + tall * (whole ? 0.45 : 0.84);
    const body = [];
    for (let y = chest - tall * 0.05; y < chest + tall * 0.05; y += CELL) row(y).forEach((v, x) => { if (v > 0.5) body.push(x); });
    const k = (belt - chest) / 215, cx = body.length ? middle(body) * CELL : this.size[0] / 2;
    return { rise: 7 * k, wide: 4 * k, top: chest - 130 * k, belt, cx, chest, spread: [200 * k, 110 * k], rate: 1 };
  }

  async #restore(name, { parts, draft }) {
    const read = async (url) => {
      if (!PACKED.test(url)) throw new Error("not a picture");
      const image = new Image();
      image.src = url;
      await image.decode();
      const context = sheet(this.width, this.height);
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, this.width, this.height).data;
    };
    const sheets = [await read(draft.A), await read(draft.B)];
    const channel = (n) => Uint8Array.from(this.solid, (_, i) => sheets[(n / 3) | 0][i * 4 + n % 3]);
    this[name === "paint" ? "areas" : "effects"] = parts.map((part, i) => ({ ...structuredClone(part), ...this.#blank(), raw: channel(i) }));
    if (name === "paint") this.guard.raw = channel(AREAS);
  }

  /** Remember how everything was, right before a change. */
  mark() {
    const copy = ({ raw, ...rest }) => ({ ...rest, raw: raw.slice(), dirty: true });
    this.#past.push({ areas: this.areas.map(copy), effects: this.effects.map(copy), guard: copy(this.guard), breath: structuredClone(this.breath) });
    if (this.#past.length > UNDO) this.#past.shift();
    this.changed = true;
  }

  get canUndo() { return this.#past.length > 0; }

  undo() {
    const past = this.#past.pop();
    if (past) Object.assign(this, past);
  }

  add(kind) {
    if (Object.hasOwn(KINDS, kind)) {
      if (this.effects.length >= EFFECTS) return null;
      const effect = { kind, colour: null, reach: 1, speed: 1, scale: 1, behind: false, ...this.#blank() };
      this.effects.push(effect);
      return effect;
    }
    if (this.areas.length >= AREAS) return null;
    const area = { kind, ...START[kind], root: [0, 0], tip: [0, 1], auto: true, ...this.#blank() };
    this.areas.push(area);
    return area;
  }

  remove(area) {
    this.areas = this.areas.filter((a) => a !== area);
    this.effects = this.effects.filter((a) => a !== area);
    this.guard.dirty = true; // the masks have to be put together again
  }

  /** One touch of the brush. A pixel moves with one area only, so new paint takes it from the others. Effects may overlap anything. */
  dab(area, x, y, radius, erase = false) {
    const { width, height } = this, all = isEffect(area) ? [area] : [...this.areas, this.guard];
    x = x / CELL - 0.5; y = y / CELL - 0.5; radius /= CELL;
    for (let j = Math.max(0, Math.floor(y - radius)); j <= Math.min(height - 1, Math.ceil(y + radius)); j++) {
      for (let i = Math.max(0, Math.floor(x - radius)); i <= Math.min(width - 1, Math.ceil(x + radius)); i++) {
        const v = Math.round(255 * Math.min(1, Math.max(0, radius + 0.5 - Math.hypot(i - x, j - y)))), at = j * width + i;
        if (!v) continue;
        for (const other of all) {
          const next = other === area && !erase ? Math.max(other.raw[at], v) : other === area || !erase ? Math.min(other.raw[at], 255 - v) : other.raw[at];
          if (next === other.raw[at]) continue;
          other.raw[at] = next;
          other.dirty = true;
        }
      }
    }
  }

  /** Paint the whole figure at once. What is painted outside it stays. */
  fill(area) {
    area.raw = Uint8Array.from(this.solid, (v, i) => v > 0.5 ? 255 : area.raw[i]);
    area.dirty = true;
  }

  empty(area) { return !area.raw.some((v, i) => v > 127 && (isEffect(area) || this.solid[i] > 0.25)); }

  /** Recalculate what has changed and hand it to the video card. */
  bake() {
    const all = [...this.areas, ...this.effects, this.guard];
    if (!all.some((a) => a.dirty)) return false;
    for (const area of all) {
      if (!area.dirty) continue;
      const paint = Float32Array.from(area.raw, (v) => v / 255);
      if (area === this.guard) area.soft = this.baker.guard(paint);
      else if (isEffect(area)) area.soft = spread(paint, this.width, this.height, area, blur);
      else {
        // The stronger the sway, the wider the soft edge: otherwise the picture would fold there
        area.soft = this.baker.soften(paint, Math.max(2.5, Math.round(area.reach * 0.9 / CELL * 2) / 2));
        const guess = area.auto && guessArrow(paint, this.solid, this.width, this.height);
        if (guess) for (const end of ["root", "tip"]) area[end] = guess[end].map((v) => Math.round(v * CELL));
      }
      area.dirty = false;
    }
    for (let n = 0; n < 6; n++) {
      const pixels = this.pixels[(n / 3) | 0], soft = this.areas[n]?.soft, { soft: guard } = this.guard;
      for (let i = 0, at = n % 3; i < guard.length; i++, at += 4) pixels[at] = soft ? Math.round(255 * soft[i] * (1 - guard[i])) : 0;
    }
    for (let n = 0; n < EFFECTS; n++) {
      const pixels = this.pixels[2 + ((n / 3) | 0)], soft = this.effects[n]?.soft;
      for (let i = 0, at = n % 3, all = this.width * this.height; i < all; i++, at += 4) pixels[at] = soft ? Math.round(255 * soft[i]) : 0;
    }
    for (const texture of this.textures) texture.update();
    return true;
  }

  #pack(channel) {
    const context = sheet(this.width, this.height), image = context.createImageData(this.width, this.height);
    for (let i = 0; i < image.data.length; i++) image.data[i] = i % 4 === 3 ? 255 : channel(i % 4, i >> 2);
    context.putImageData(image, 0, 0);
    return context.canvas.toDataURL("image/png");
  }

  /** Contents of the .live.json file. Movement made in other ways stays as it was. */
  toJSON() {
    for (const area of [...this.areas, ...this.effects].filter((a) => this.empty(a))) this.remove(area);
    this.bake();
    const { paint, effects, ...rest } = this.saved ?? { format: 1, size: this.size, loop: 4 };
    const data = { ...rest, breath: this.breath };
    // Paint that could not be read still works until there is a new one
    if (this.areas.length) data.paint = this.#layers(this.areas.map(({ kind, reach, speed, root, tip, auto }) => ({ kind, reach, speed, root, tip, auto })),
      0, [0, 1, 2, 3, 4].map((n) => this.areas[n]?.raw).concat(this.guard.raw));
    else if (this.lost.has("paint")) data.paint = paint;
    if (this.effects.length) data.effects = this.#layers(this.effects.map(({ kind, colour, reach, speed, scale, behind }) => ({ kind, colour, reach, speed, scale, behind })),
      2, this.effects.map((effect) => effect.raw));
    else if (this.lost.has("effects")) data.effects = effects;
    return data;
  }

  /** Six masks as two pictures for the shader and two more, not softened, to go on painting. */
  #layers(parts, first, raw) {
    const baked = this.pixels.slice(first, first + 2);
    return {
      parts,
      layers: { MaskA: this.#pack((c, i) => baked[0][i * 4 + c]), MaskB: this.#pack((c, i) => baked[1][i * 4 + c]) },
      draft: { A: this.#pack((c, i) => raw[c]?.[i] ?? 0), B: this.#pack((c, i) => raw[3 + c]?.[i] ?? 0) }
    };
  }
}
