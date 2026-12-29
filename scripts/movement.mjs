import { Baker, blur, guessArrow, guessJoint } from "./bake.mjs";
import { EFFECTS, KINDS, isEffect, spread } from "./effects.mjs";
import { GUST, PACKED } from "./art.mjs";
import { EYES, SHEET, frame } from "./blink.mjs";
import { LIMBS, PARTS_OF_BODY, isLimb } from "./limbs.mjs";
import { FINGERS, HALF, jointed } from "./fingers.mjs";
import { joints, length, study as feel } from "./hand.mjs";
import { newRing } from "./ring.mjs";
import { Pixels, guess, pack, study } from "./eyes.mjs";

export const AREAS = 5; // as many as the shader takes
export const SIDE = 2048; // longest side of any picture in the units of a .live.json file
const CELL = 4; // units per mask pixel
const UNDO = 20;

const START = { hair: { reach: 16, speed: 1, gust: GUST }, cloth: { reach: 12, speed: 1, gust: GUST } };

/** Canvas of a given size with a context for reading pixels. */
function sheet(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d", { willReadFrequently: true });
}

const POINTS = ["inner", "outer", "top", "bottom"];
const dot = (p) => p.map((v) => Math.round(v * 10) / 10);

/** Everything the user sets for one token: painted areas, the head and the arms, what stands still, breathing, eyes, effects. */
export class Movement {
  /**
   * @param {HTMLCanvasElement} picture
   * @param {object|null} saved  An earlier .live.json, to go on from there
   */
  static async create(picture, saved) {
    const movement = new Movement(picture, saved);
    for (const part of ["paint", "effects", "limbs"]) {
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
    const seen = this.solid.filter((v) => v > 0.05).sort(); // a ghost is see-through all over, others only at the edges
    this.opacity = Math.max(0.05, Math.round((seen[Math.floor(seen.length * 0.8)] ?? 1) * 100) / 100);
    this.breath = { ...(saved?.breath ?? this.#guessBreath()) };
    this.areas = [];
    this.effects = [];
    this.limbs = [];
    this.eyes = (saved?.blink?.parts ?? []).map((eye) => ({ ...structuredClone(eye), study: null, mine: eye.own && eye.iris ? eye.iris.slice(0, 3) : null }));
    this.often = saved?.blink?.rate ?? 1;
    this.gleam = saved?.blink ? saved.blink.gleam ?? 0 : 0.5; // eyes finished earlier stay as they were
    this.ring = saved?.ring ? structuredClone(saved.ring) : null;
    this.fingers = saved?.fingers ? { intensity: saved.fingers.intensity, speed: saved.fingers.speed, often: saved.fingers.often, parts: structuredClone(saved.fingers.parts), found: null } : null;
    this.guard = this.#blank();
    const one = this.width * this.height * 4, masks = new Uint8Array(one * 3).fill(255); // two of the paint and one of the limbs, as the shader takes them
    this.pixels = [masks.subarray(0, one), masks.subarray(one, one * 2), new Uint8Array(one).fill(255), new Uint8Array(one).fill(255), masks.subarray(one * 2)];
    this.textures = [[masks, 3], [this.pixels[2], 1], [this.pixels[3], 1]].map(([pixels, rows]) => PIXI.BaseTexture.fromBuffer(pixels, this.width, this.height * rows,
      { alphaMode: PIXI.ALPHA_MODES.NPM, mipmap: PIXI.MIPMAP_MODES.OFF, scaleMode: PIXI.SCALE_MODES.LINEAR }));
    this.picture = picture;
    this.sheets = pack([], EYES);
    this.sheet = PIXI.BaseTexture.fromBuffer(this.sheets, SHEET * 2, SHEET * EYES,
      { alphaMode: PIXI.ALPHA_MODES.NPM, mipmap: PIXI.MIPMAP_MODES.ON, scaleMode: PIXI.SCALE_MODES.LINEAR });
  }

  /** The map of the fingers, made when it is needed for the first time. */
  get handMap() {
    return this.#map ??= PIXI.BaseTexture.fromBuffer(new Uint8Array(HALF * HALF * 8), HALF * 2, HALF,
      { alphaMode: PIXI.ALPHA_MODES.NPM, mipmap: PIXI.MIPMAP_MODES.ON, scaleMode: PIXI.SCALE_MODES.LINEAR });
  }

  #map = null;
  #felt = null; // what is in the map now

  free() { for (const texture of [...this.textures, this.sheet, this.#map]) texture?.destroy(); }

  #pixels = null; // the whole picture as numbers, read when the first eye needs it
  #shown = []; // studies of the eyes that are in the texture now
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
    const sheets = [await read(draft.A), ...draft.B ? [await read(draft.B)] : []];
    const channel = (n) => Uint8Array.from(this.solid, (_, i) => sheets[(n / 3) | 0][i * 4 + n % 3]);
    this[name === "paint" ? "areas" : name] = parts.map((part, i) => ({ ...structuredClone(part), ...this.#blank(), raw: channel(i) }));
    if (name === "paint") this.guard.raw = channel(AREAS);
  }

  /** Remember how everything was, right before a change. */
  mark() {
    const copy = ({ raw, ...rest }) => ({ ...rest, raw: raw.slice(), dirty: true });
    this.#past.push({ areas: this.areas.map(copy), effects: this.effects.map(copy), limbs: this.limbs.map(copy), guard: copy(this.guard), breath: structuredClone(this.breath), ring: structuredClone(this.ring), fingers: this.fingers && { ...this.fingers, parts: structuredClone(this.fingers.parts) },
      eyes: this.eyes.map(({ study, ...eye }) => ({ ...structuredClone(eye), study })), often: this.often, gleam: this.gleam });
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
    if (Object.hasOwn(PARTS_OF_BODY, kind)) {
      if (this.limbs.length >= LIMBS) return null;
      const limb = { kind, intensity: 1, speed: 1, root: [0, 0], tip: [0, 1], auto: true, ...this.#blank() };
      this.limbs.push(limb);
      return limb;
    }
    if (this.areas.length >= AREAS) return null;
    const area = { kind, ...START[kind], root: [0, 0], tip: [0, 1], auto: true, ...this.#blank() };
    this.areas.push(area);
    return area;
  }

  /** @param {number} scale  How many times the picture is larger than the frame of the token */
  addRing(scale) { return this.ring ??= newRing(this.size, scale); }

  get #whole() {
    if (this.#pixels) return this.#pixels;
    const { width, height } = this.picture, context = sheet(width, height);
    context.drawImage(this.picture, 0, 0);
    return this.#pixels = new Pixels(context.getImageData(0, 0, width, height), width / this.size[0]);
  }

  /** A new eye from a line between its corners, drawn from the nose to the temple. */
  addEye(inner, outer) {
    if (this.eyes.length >= EYES) return null;
    const eye = { lid: 0.14, strands: [], study: null, mine: null };
    const wide = (one) => Math.hypot(one.inner[0] - one.outer[0], one.inner[1] - one.outer[1]);
    const lids = (one, size) => Object.fromEntries(Object.entries(guess(this.#whole, one.inner, one.outer, size)).map(([key, p]) => [key, dot(p)]));
    const other = this.eyes.length === 1 ? this.eyes[0] : null;
    Object.assign(eye, { inner: dot(inner), outer: dot(outer) });
    Object.assign(eye, lids(eye, other ? wide(other) : 0));
    if (other && wide(other) < wide(eye)) { // the far eye was drawn first: its lids are found anew unless the user has moved them
      const own = lids(other, 0);
      if (["top", "bottom"].every((key) => own[key].every((v, n) => v === other[key][n]))) Object.assign(other, lids(other, wide(eye)), { study: null });
    }
    this.eyes.push(eye);
    if (!other) return eye;
    // The corners at the nose are the ones closer to the other eye, whichever way the lines were drawn
    const middle = ({ inner: a, outer: b }) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    for (const [one, two] of [[eye, middle(other)], [other, middle(eye)]]) {
      if (far(one.inner, two) > far(one.outer, two)) Object.assign(one, { inner: one.outer, outer: one.inner, study: null });
    }
    return eye;
  }

  /** A new finger from a line drawn from its knuckle to its tip. One drawn over an earlier one takes its place. */
  addFinger(line) {
    const { parts } = this.fingers, part = this.#finger(line), old = this.#sameFinger(part);
    parts.splice(old < 0 ? parts.length : old, 1, part);
    this.fingers.found = null;
  }

  canAddFinger(line) { return this.fingers.parts.length < FINGERS || this.#sameFinger(this.#finger(line)) >= 0; }

  /** Not every line is a finger: one drawn outside the picture has no bones. */
  isFinger(line) { return jointed(this.#finger(line)); }

  #finger(line) { return joints(line.map((p) => this.#inside(p))); }

  #inside(p) { return p.map((v, i) => Math.min(this.size[i], Math.max(0, v))); }

  #sameFinger(part) {
    const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    return this.fingers.parts.findIndex(({ root, tip }) => far(tip, part.tip) < 0.09 * length(part) && far(root, part.root) < 0.2 * length(part));
  }

  newFingers() { return this.fingers ??= { intensity: 1, speed: 1, often: 1, parts: [], found: null }; }

  /** Move a joint of a finger. No bone may become so short that it points nowhere. */
  moveFinger(part, key, to) {
    const next = { ...part, [key]: dot(this.#inside(to)) };
    if (jointed(next)) part[key] = next[key];
  }

  liftLid(eye, lid) { Object.assign(eye, { lid }, eye.study?.folds(lid)); }

  /** The user has drawn the iris: from its middle to its edge. */
  drawIris(eye, middle, edge) {
    const { to, w } = frame(eye), [along, up] = to(middle);
    eye.mine = [Math.min(1, Math.max(0, along)), Math.min(1, Math.max(-1, up)), Math.min(2, Math.max(3, Math.hypot(edge[0] - middle[0], edge[1] - middle[1])) / w)];
  }

  /**
   * Move a point of an eye. The lids follow its corners.
   * @param {object} was  The eye before the drag: small steps around the other corner would add up to an eye upside down
   */
  moveEye(eye, key, to, was = eye) {
    if (key === "inner" || key === "outer") {
      const old = frame(was), lids = ["top", "bottom"].map((lid) => old.to(was[lid]));
      const next = { ...eye, [key]: dot(to) };
      if (Math.hypot(next.outer[0] - next.inner[0], next.outer[1] - next.inner[1]) < 6) return;
      const { x, w } = frame(next), over = x[0] * old.x[0] + x[1] * old.x[1] < 0; // one corner has been dragged past the other
      const flip = over ? -old.flip : old.flip, y = [-x[1] * flip, x[0] * flip];
      lids.forEach(([s, h], i) => { next[["top", "bottom"][i]] = dot([0, 1].map((n) => next.inner[n] + (s * x[n] + h * y[n]) * w)); });
      Object.assign(eye, next);
    } else {
      const f = frame(eye), [s, h] = f.to(to); // a lid cannot turn inside out
      eye[key] = dot(f.from(Math.min(0.9, Math.max(0.1, s)), key === "top" ? Math.min(h, f.hl - 0.05, -0.02) : Math.max(h, f.hu + 0.05, 0)));
    }
  }

  remove(area) {
    this.eyes = this.eyes.filter((a) => a !== area);
    this.areas = this.areas.filter((a) => a !== area);
    this.effects = this.effects.filter((a) => a !== area);
    this.limbs = this.limbs.filter((a) => a !== area);
    this.guard.dirty = true; // the masks have to be put together again
  }

  /** One touch of the brush. A pixel moves with one area only, so new paint takes it from the others. The same goes for the head and the arms, but they carry areas with them. Effects may overlap anything. */
  dab(area, x, y, radius, erase = false) {
    const { width, height } = this, all = isEffect(area) ? [area] : isLimb(area) ? this.limbs : [...this.areas, this.guard];
    x = x / CELL - 0.5; y = y / CELL - 0.5; radius /= CELL;
    for (let j = Math.max(0, Math.floor(y - radius)); j <= Math.min(height - 1, Math.ceil(y + radius)); j++) {
      for (let i = Math.max(0, Math.floor(x - radius)); i <= Math.min(width - 1, Math.ceil(x + radius)); i++) {
        const v = Math.round(255 * Math.min(1, Math.max(0, radius + 0.5 - Math.hypot(i - x, j - y)))), at = j * width + i;
        if (!v) continue;
        for (const other of all) {
          const next = other === area && !erase ? Math.max(other.raw[at], v) : other === area || !erase ? Math.min(other.raw[at], 255 - v) : other.raw[at];
          if (next === other.raw[at]) continue;
          other.raw[at] = next;
          other.dirty = other.painted = true;
        }
      }
    }
  }

  /** Paint the whole figure at once. What is painted outside it stays. */
  fill(area) {
    area.raw = Uint8Array.from(this.solid, (v, i) => v > 0.5 ? 255 : area.raw[i]);
    area.dirty = area.painted = true; // only new paint moves the arrow: a file and an undo bring their own
  }

  empty(area) { return !area.raw.some((v, i) => v > 127 && (isEffect(area) || this.solid[i] > 0.25)); }

  /** Recalculate what has changed and hand it to the video card. */
  bake() {
    const eyes = this.#look();
    this.#touch();
    const all = [...this.areas, ...this.effects, ...this.limbs, this.guard];
    if (!all.some((a) => a.dirty)) return eyes;
    for (const area of all) {
      if (!area.dirty) continue;
      const paint = Float32Array.from(area.raw, (v) => v / 255);
      if (area === this.guard) area.soft = this.baker.guard(paint);
      else if (isEffect(area)) area.soft = spread(paint, this.width, this.height, area, blur);
      else if (isLimb(area)) {
        const { edge, sharp } = PARTS_OF_BODY[area.kind];
        area.soft = this.baker.extend(paint, edge, sharp);
        const guess = area.auto && area.painted && guessJoint(area, paint, this.solid, this.width, [this.breath.cx / CELL, this.breath.chest / CELL]);
        if (guess) for (const end of ["root", "tip"]) area[end] = guess[end].map((v) => Math.round(v * CELL));
      } else {
        // The stronger the sway, the wider the soft edge: otherwise the picture would fold there
        area.soft = this.baker.soften(paint, Math.max(2.5, Math.round(area.reach * 0.9 / CELL * 2) / 2));
        const guess = area.auto && guessArrow(paint, this.solid, this.width, this.height);
        if (guess) for (const end of ["root", "tip"]) area[end] = guess[end].map((v) => Math.round(v * CELL));
      }
      area.dirty = area.painted = false;
    }
    for (let n = 0; n < 6; n++) {
      const pixels = this.pixels[(n / 3) | 0], soft = this.areas[n]?.soft, { soft: guard } = this.guard;
      for (let i = 0, at = n % 3; i < guard.length; i++, at += 4) pixels[at] = soft ? Math.round(255 * soft[i] * (1 - guard[i])) : 0;
    }
    for (let n = 0; n < EFFECTS; n++) {
      const pixels = this.pixels[2 + ((n / 3) | 0)], soft = this.effects[n]?.soft;
      for (let i = 0, at = n % 3, all = this.width * this.height; i < all; i++, at += 4) pixels[at] = soft ? Math.round(255 * soft[i]) : 0;
    }
    for (let n = 0; n < LIMBS; n++) {
      const soft = this.limbs[n]?.soft;
      for (let i = 0, at = n, all = this.width * this.height; i < all; i++, at += 4) this.pixels[4][at] = soft ? Math.round(255 * soft[i]) : 0;
    }
    for (const texture of this.textures) texture.update();
    return true;
  }

  /** Study the eyes that have changed. */
  #look() {
    for (const eye of this.eyes) {
      if (eye.study) continue;
      eye.study = study(this.#whole, eye);
      Object.assign(eye, eye.study.colours, { grain: eye.study.grain });
    }
    const found = this.eyes.every(({ mine, study }) => mine || study.iris); // one shining eye of two looks like a fault
    for (const eye of this.eyes) {
      const circle = eye.mine ?? (found ? eye.study.iris : null);
      eye.iris = circle && [...circle, eye.study.white].map((v) => Math.round(v * 1000) / 1000);
    }
    const now = this.eyes.map((eye) => eye.study);
    if (now.length === this.#shown.length && now.every((one, i) => one === this.#shown[i])) return false;
    pack(now, EYES, this.sheets);
    this.sheet.update();
    this.#shown = now;
    return true;
  }

  /** Study the fingers after one of them has changed. */
  #touch() {
    const { fingers } = this;
    if (!fingers?.parts.length) return;
    fingers.found ??= feel(this.#whole, fingers.parts);
    if (fingers.found === this.#felt) return;
    this.handMap.resource.data.set(fingers.found.map);
    this.handMap.update();
    this.#felt = fingers.found;
  }

  #pack(channel) {
    const context = sheet(this.width, this.height), image = context.createImageData(this.width, this.height);
    for (let i = 0; i < image.data.length; i++) image.data[i] = i % 4 === 3 ? 255 : channel(i % 4, i >> 2);
    context.putImageData(image, 0, 0);
    return context.canvas.toDataURL("image/png");
  }

  /** Contents of the .live.json file. Movement made in other ways stays as it was. */
  toJSON() {
    for (const area of [...this.areas, ...this.effects, ...this.limbs].filter((a) => this.empty(a))) this.remove(area);
    this.bake();
    const { paint, effects, limbs, blink, ring, fingers, ...rest } = this.saved ?? { format: 1, size: this.size, loop: 4 };
    const data = { ...rest, breath: this.breath };
    // Paint that could not be read still works until there is a new one
    if (this.areas.length) data.paint = this.#layers(this.areas.map(({ kind, reach, speed, gust, root, tip, auto }) => ({ kind, reach, speed, gust, root, tip, auto })),
      0, [0, 1, 2, 3, 4].map((n) => this.areas[n]?.raw).concat(this.guard.raw));
    else if (this.lost.has("paint")) data.paint = paint;
    if (this.effects.length) data.effects = this.#layers(this.effects.map(({ kind, colour, reach, speed, scale, behind }) => ({ kind, colour, reach, speed, scale, behind })),
      2, this.effects.map((effect) => effect.raw));
    else if (this.lost.has("effects")) data.effects = effects;
    if (this.limbs.length) data.limbs = {
      solid: this.opacity,
      parts: this.limbs.map(({ kind, intensity, speed, root, tip, auto }) => ({ kind, intensity, speed, root, tip, auto })),
      layers: { Map: this.#pack((c, i) => this.pixels[4][i * 4 + c]) }, draft: { A: this.#pack((c, i) => this.limbs[c]?.raw[i] ?? 0) }
    };
    else if (this.lost.has("limbs")) data.limbs = limbs;
    if (this.eyes.length) data.blink = this.#blink();
    if (this.ring) data.ring = this.ring;
    if (this.fingers?.parts.length) data.fingers = this.#hand();
    return data;
  }

  #blink() {
    const context = sheet(SHEET * 2, SHEET * this.eyes.length), image = context.createImageData(SHEET * 2, SHEET * this.eyes.length), round = (c) => c.map((v) => Math.round(v * 1000) / 1000);
    pack(this.eyes.map((eye) => eye.study), this.eyes.length, image.data);
    context.putImageData(image, 0, 0);
    return {
      parts: this.eyes.map((eye) => ({ ...Object.fromEntries(POINTS.map((key) => [key, eye[key]])), lid: eye.lid, grain: Math.round(eye.study.grain * 100) / 100, iris: eye.iris, own: !!eye.mine, strands: eye.strands,
        ...Object.fromEntries(Object.keys(eye.study.colours).map((key) => [key, round(eye[key])])) })),
      rate: this.often, gleam: this.gleam, layers: { Map: context.canvas.toDataURL("image/png") }
    };
  }

  #hand() {
    const { parts, intensity, speed, often, found: { box, edge, map } } = this.fingers, context = sheet(HALF * 2, HALF), image = context.createImageData(HALF * 2, HALF);
    for (let i = 0; i < map.length; i += 4) { // a file keeps its colours as they are, without the transparency in them
      const a = map[i + 3];
      for (let c = 0; c < 3; c++) image.data[i + c] = a ? Math.min(255, Math.round(map[i + c] * 255 / a)) : 0;
      image.data[i + 3] = a;
    }
    context.putImageData(image, 0, 0);
    return { parts, intensity, speed, often, box, edge, layers: { Map: context.canvas.toDataURL("image/png") } };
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
