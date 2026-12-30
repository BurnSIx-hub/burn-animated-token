import { VERTEX, PARTS, fragment } from "./shader.mjs";
import { EFFECTS, sound as soundEffect, tuneEffects } from "./effects.mjs";
import { blank, frame, gleam, shut, sound as soundBlink, tuneBlink } from "./blink.mjs";
import { blank as blankFingers, drum, sound as soundFingers, tuneFingers } from "./fingers.mjs";
import { blank as blankLimbs, sound as soundLimbs, tuneLimbs, turnLimbs } from "./limbs.mjs";
import { RINGS, TURN, blank as blankRing, cuts, keptShut, pictures, sound as soundRing, tuneRing, undressed } from "./ring.mjs";
import { cold, frames } from "./fire.mjs";
import { built } from "./compile.mjs";

const INHALE = 0.42; // share of a breath spent breathing in
export const GUST = 0.6; // how gusty the wind is until the user changes it, also for tokens made before there were gusts
const WIND = [0.41, 0.67, 0.29, 0.53]; // how fast its waves turn. They never meet again, so it does not repeat itself
const ROUND = 2000; // seconds after which the effects start over: with larger numbers they would begin to tremble
const AGAIN = 10000; // ms before the pictures of the module are asked for again
const ANSWER = 30000; // ms the server has to send the movement of a token
const PATIENCE = 3000; // ms a token waits for the pictures of its ring before it comes to life without them
export const PACKED = /^data:image\/(png|webp);base64,/; // a picture inside the file: nothing is asked for elsewhere
const GROWN = 0.6, DETACH = 0.72, GONE = 0.9, START = 0.45; // life of a falling drop, shares of the loop

const ease = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x); };
const breathing = (t) => t < INHALE ? 0.5 - 0.5 * Math.cos(Math.PI * t / INHALE)
  : 0.5 + 0.5 * Math.cos(Math.PI * (t - INHALE) / (1 - INHALE));

const bitmapOf = async (url) => createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: "premultiply", colorSpaceConversion: "none" });

/** Masks of the paint and of the limbs, one under another in a single picture. Where a file has none, nothing moves. */
async function stack(urls) {
  const bitmaps = await Promise.all(urls.map((url) => url && bitmapOf(url))), { width, height } = bitmaps.find(Boolean);
  const sheet = new OffscreenCanvas(width, height * bitmaps.length), context = sheet.getContext("2d");
  bitmaps.forEach((bitmap, i) => { if (bitmap) context.drawImage(bitmap, 0, i * height, width, height); });
  return new PIXI.BaseTexture(sheet.transferToImageBitmap(), { alphaMode: PIXI.ALPHA_MODES.PMA, mipmap: PIXI.MIPMAP_MODES.OFF, scaleMode: PIXI.SCALE_MODES.LINEAR });
}

/** A layer packed as a data URL. Maps hold numbers, so their colours must not be touched. The editor gives textures of its own. */
async function unpack(url) {
  if (url instanceof PIXI.BaseTexture) return url;
  return new PIXI.BaseTexture(await bitmapOf(url), { alphaMode: PIXI.ALPHA_MODES.PMA, mipmap: PIXI.MIPMAP_MODES.ON, scaleMode: PIXI.SCALE_MODES.LINEAR });
}

/** One animated character: the layers from its .live.json file and the shader that puts them together. */
export class LiveArt {
  static FORMAT = 1;

  /**
   * Whether the contents of a .live.json file make sense: anyone may have edited or cut it.
   * PIXI builds code out of the names of uniforms, so a name or a value of a wrong kind could run as a program.
   */
  static sound(data) {
    const number = Number.isFinite, point = (p) => Array.isArray(p) && p.length === 2 && p.every(number);
    const { size, loop, breath, paint, drop } = data ?? {}, within = (v, most) => number(v) && v >= 0 && v <= most;
    if (!point(size) || size.some((v) => v < 1 || v > 4096) || !number(loop) || loop <= 0) return false;
    const own = (part) => ["effects", "blink", "limbs", "ring", "fingers"].includes(part) && typeof data[part] !== "object"; // not even a list of settings: their own checks leave it out
    if (!PARTS.every((part) => own(part) || LiveArt.#plain(data[part]))) return false;
    if (drop && !(point(drop.tip) && point(drop.size) && number(drop.fall) && Array.isArray(drop.bend) && drop.bend.length === 3 && drop.bend.every(number))) return false;
    if (!breath || !["rise", "wide", "top", "belt", "cx", "chest"].every((key) => number(breath[key]))) return false;
    if (!(breath.rate == null || number(breath.rate)) || !(breath.spread == null || point(breath.spread))) return false;
    if (!paint) return true;
    return Array.isArray(paint.parts) && paint.parts.length <= 5 && !!paint.layers
      && paint.parts.every((part) => part && /^\w+$/.test(part.kind) && within(part.reach, 200) && within(part.speed, 100) && (part.gust == null || within(part.gust, 1)) && point(part.root) && point(part.tip));
  }

  /** The same for the effects. They are checked on their own: without them the rest of the token still moves. */
  static soundEffects({ effects }) {
    return effects == null || (Array.isArray(effects.parts) && effects.parts.length <= EFFECTS && !!effects.layers && effects.parts.every(soundEffect));
  }

  static soundBlink({ blink }) { return soundBlink(blink); }
  static soundRing({ ring }) { return soundRing(ring); }
  static soundLimbs({ limbs }) { return soundLimbs(limbs); }
  static soundFingers({ fingers }) { return soundFingers(fingers); }

  /** Uniforms may only be numbers or lists of them, layers only pictures inside the file itself. */
  static #plain(part) {
    if (part == null) return true;
    if (typeof part !== "object") return false;
    const all = (list, good) => list == null || (typeof list === "object" && Object.entries(list).every(([key, value]) => /^[A-Z][A-Za-z]*$/.test(key) && good(value)));
    return all(part.uniforms, (value) => Number.isFinite(value) || (Array.isArray(value) && value.every(Number.isFinite)))
      && all(part.layers, (value) => typeof value === "string" && PACKED.test(value));
  }

  /** @param {string} url  Address of the .live.json file */
  static async load(url) { // an error with `lost` is the network, it is worth asking again
    let response, text;
    try {
      response = await fetch(url, { cache: "no-cache", signal: AbortSignal.timeout(ANSWER) }); // the file changes when the token is edited
      text = await response.text();
    } catch (error) { throw Object.assign(new Error(`${url}: ${error.message}`), { lost: true }); }
    if (!response.ok) throw Object.assign(new Error(`${url}: ${response.status}`), { lost: response.status >= 500 || response.status === 429 });
    const data = JSON.parse(text);
    if (data?.format !== LiveArt.FORMAT) throw new Error(`${url}: unknown format ${data?.format}`);
    if (!LiveArt.sound(data)) throw new Error(`${url}: the file is damaged`);
    if (!LiveArt.soundEffects(data)) {
      console.warn(`burn-animated-token | ${url}: the effects are damaged or made in a newer version, the token moves without them`);
      delete data.effects;
    }
    if (!LiveArt.soundBlink(data)) {
      console.warn(`burn-animated-token | ${url}: the eyes are damaged or made in a newer version, the token moves without blinking`);
      delete data.blink;
    }
    if (!LiveArt.soundRing(data)) {
      console.warn(`burn-animated-token | ${url}: the ring is damaged or made in a newer version, the token keeps the ring of Foundry`);
      delete data.ring;
    }
    if (!LiveArt.soundLimbs(data)) {
      console.warn(`burn-animated-token | ${url}: the head and the arms are damaged or made in a newer version, they stay still`);
      delete data.limbs;
    }
    if (!LiveArt.soundFingers(data)) {
      console.warn(`burn-animated-token | ${url}: the fingers are damaged or made in a newer version, they stay still`);
      delete data.fingers;
    }
    // What cannot be shown is left out, and only that: a broken effect must not take the eyes with it
    const extra = ["blink", "effects", "limbs", "ring", "fingers"].filter((part) => data[part]);
    let reason;
    for (const without of [[], ...extra.map((part) => [part]), ...extra.length > 1 ? [extra] : []]) {
      try {
        const art = await LiveArt.from(Object.fromEntries(Object.entries(data).filter(([part]) => !without.includes(part))));
        if (without.length) console.warn(`burn-animated-token | ${url}: the token moves without ${without.join(" and ")}, it cannot be shown:`, reason.message);
        return art;
      } catch (error) { reason ??= error; }
    }
    throw reason;
  }

  /** @param {PIXI.Renderer} [renderer]  Who will draw it, the scene by default */
  static async from(data, renderer = canvas.app.renderer) {
    const art = new LiveArt(data, renderer);
    try { await art.#build(); }
    catch (error) { art.destroy(); throw error; }
    return art;
  }

  constructor(data, renderer) {
    this.data = data;
    this.renderer = renderer;
  }

  #layers = [];
  #textures = [];

  async #build() {
    const { data } = this;
    const [width, height] = data.size;
    const uniforms = this.uniforms = {
      image: PIXI.Texture.EMPTY, masks: PIXI.Texture.EMPTY, masksRows: 1, size: [width, height], turn: 0, level: 0, imageLevel: 0, inhale: 0,
      breath: [0, 0, 0, 1], chest: [0, 0], spread: [1, 1], paintArrow: new Float32Array(20), paintMove: new Float32Array(20),
      paintWind: new Float32Array(20), paintGust: new Float32Array(5),
      fxColour: new Float32Array(EFFECTS * 4), fxMove: new Float32Array(EFFECTS * 4), fxCount: 0,
      dropA: [0, 0, 1, 1], dropB: [0, 0, 1, 1], dropAlpha: [0, 0], ...blank(), ...blankRing(), ...blankLimbs(), ...blankFingers()
    };
    this.tune();
    // Everything a part lists is a uniform named after it: hair.box → hairBox
    const waiting = [];
    const own = data.masks instanceof PIXI.BaseTexture ? data.masks : null; // of the editor: they change while the user paints
    const { MaskA, MaskB } = data.paint?.layers ?? {}, masks = [...data.paint ? [MaskA, MaskB] : [], ...data.limbs ? [data.limbs.layers?.Map] : []];
    const together = (base, rows) => {
      if (!own) this.#layers.push(base);
      this.#textures.push(uniforms.masks = new PIXI.Texture(base));
      uniforms.masksRows = rows;
    };
    if (own) together(own, 3);
    else if (masks.some(Boolean)) waiting.push(stack(masks).then((base) => together(base, masks.length)));
    for (const part of PARTS) {
      // What the window sets is checked and tuned above, a file may not put its own numbers over that
      if (!["paint", "effects", "blink", "limbs", "ring", "fingers"].includes(part)) for (const [key, value] of Object.entries(data[part]?.uniforms ?? {})) uniforms[part + key] = value;
      if (["paint", "limbs"].includes(part)) continue; // theirs are in the masks
      for (const [key, value] of Object.entries(data[part]?.layers ?? {})) {
        waiting.push(unpack(value).then((base) => {
          if (base !== value) this.#layers.push(base); // the editor's own are not ours to free
          this.#textures.push(uniforms[part + key] = new PIXI.Texture(base));
        }));
      }
    }
    const code = fragment(data);
    waiting.push(built(this.renderer.gl, VERTEX, code));
    if (data.effects?.kinds?.includes("fire") || data.effects?.parts.some((part) => part.kind === "fire")) this.#bring(cold, frames); // not waited for: the rest may move already
    // A slow network must not hold the token back for long
    if (data.ring) waiting.push(Promise.race([this.#bring(undressed, () => this.#ring()), new Promise((late) => setTimeout(late, PATIENCE))]));
    const results = await Promise.allSettled(waiting);
    const failed = results.find((r) => r.status === "rejected");
    if (failed) throw failed.reason;
    this.geometry = new PIXI.Geometry()
      .addAttribute("aVertexPosition", [0, 0, width, 0, width, height, 0, height], 2)
      .addAttribute("aUv", [0, 0, 1, 0, 1, 1, 0, 1], 2).addIndex([0, 1, 2, 0, 2, 3]);
    this.quad = new PIXI.Mesh(this.geometry, PIXI.Shader.from(VERTEX, code, uniforms));
    this.quad.blendMode = PIXI.BLEND_MODES.NONE;
    this.#probe();
    for (const part of PARTS) if (data[part]) { // the text copies are no longer needed
      delete data[part].layers;
      delete data[part].draft;
    }
  }

  /** Whether the pictures of the ring are here. Until then the usual ring stays. */
  ringed = false;

  async #ring() {
    const { ring } = this.data;
    if (!ring) return undressed(); // removed in the editor meanwhile
    const found = await pictures(ring);
    this.ringed = true;
    return found;
  }

  #again = new Set();

  /** Get the pictures that come with the module. If the network fails, everything else moves and they come later. */
  async #bring(none, pictures, first = true) {
    if (first) Object.assign(this.uniforms, none());
    try { Object.assign(this.uniforms, await pictures()); }
    catch (error) {
      if (first) console.error("burn-animated-token | The pictures of the fire or the ring could not be loaded, it will be tried again:", error);
      if (this.#gone) return;
      const timer = setTimeout(() => { this.#again.delete(timer); this.#bring(none, pictures, false); }, AGAIN);
      this.#again.add(timer);
    }
  }

  /** A shader that a video card refuses would leave the token empty: find out before it is shown. */
  #probe() {
    const { renderer } = this, target = PIXI.RenderTexture.create({ width: 16, height: 16 });
    try { this.draw(target, PIXI.Texture.WHITE, 0); }
    finally { target.destroy(true); }
    const program = this.quad.shader.program.glPrograms[renderer.CONTEXT_UID]?.program;
    if (program && renderer.gl.getProgramParameter(program, renderer.gl.LINK_STATUS)) return;
    throw new Error("the video card did not accept the shader");
  }

  #eye = 0; // width of the largest eye
  #hands = []; // numbers of the fingers of each hand

  /** Take over the breathing, the eyes, the painted areas and the effects after they change. */
  tune() {
    const { uniforms, data } = this, { rise, wide, top, belt, cx, chest, spread } = data.breath;
    uniforms.breath = [rise, wide, top, belt];
    uniforms.chest = [cx, chest];
    uniforms.spread = spread ?? [200, 110];
    tuneEffects(data.effects?.parts ?? [], uniforms);
    uniforms.fxCount = data.effects?.parts.length ?? 0;
    tuneBlink(data.blink?.parts ?? [], uniforms);
    tuneRing(data.ring, uniforms);
    tuneLimbs(data.limbs ?? { parts: [] }, uniforms);
    this.#hands = tuneFingers(data.fingers, uniforms);
    this.#eye = Math.max(0, ...(data.blink?.parts ?? []).map((eye) => frame(eye).w));
    uniforms.paintMove.fill(0);
    for (const [i, { kind, reach, gust = GUST, root, tip }] of (data.paint?.parts ?? []).entries()) {
      const x = tip[0] - root[0], y = tip[1] - root[1], length = Math.hypot(x, y) || 1;
      uniforms.paintGust[i] = gust ?? GUST;
      uniforms.paintArrow.set([...root, x / length, y / length], i * 4);
      uniforms.paintMove.set([reach, 0, 1 / length, kind === "cloth" ? 1 : 0], i * 4);
    }
  }

  /**
   * Draw one moment.
   * @param {PIXI.RenderTexture|null} target  Null: right on the screen of the renderer
   * @param {PIXI.Texture} image   The still picture of the token
   * @param {number} seconds
   * @param {{x: number, y: number, scale: number}} [view]  Where the picture is on the screen
   * @param {{seen?: number, shut?: number|null, calm?: boolean, flash?: number[]|null}} [how]  `seen` is the longest side of the token in screen pixels,
   *   `drums` makes the fingers tap without rests, `shut` closes the eyes this far instead of blinking, `calm` holds everything else still, the drumming aside, `flash` is the colour and strength of a flash of the ring
   */
  draw(target, image, seconds, view, { seen, shut: closed = null, calm = false, flash = null, drums = false } = {}) {
    const { uniforms, data, renderer } = this, t = (seconds / data.loop) % 1;
    const wide = target ? target.baseTexture.realWidth : data.size[0] * view.scale * renderer.resolution;
    uniforms.image = image;
    uniforms.turn = 2 * Math.PI * t;
    uniforms.inhale = breathing((seconds / data.loop * (data.breath.rate ?? 1)) % 1);
    uniforms.level = Math.max(0, Math.log2(data.size[0] / wide));
    uniforms.imageLevel = Math.max(0, Math.log2(image.baseTexture.realWidth / wide));
    for (const [i, { speed }] of (data.paint?.parts ?? []).entries()) {
      uniforms.paintMove[i * 4 + 1] = (2 * Math.PI * seconds * speed / 4 + 1.7 * i) % (2 * Math.PI);
      for (let n = 0; n < 4; n++) uniforms.paintWind[i * 4 + n] = (seconds * speed * WIND[n] + 1.7 * i + 2.3 * n) % (2 * Math.PI);
    }
    for (const [i, { speed, reach }] of (data.effects?.parts ?? []).entries()) {
      const run = seconds * speed, turn = run % ROUND;
      // The jump back to the start is hidden: for a moment the effect goes out
      uniforms.fxMove[i * 4] = run < ROUND / 2 ? reach : reach * Math.min(1, Math.min(turn, ROUND - turn) / speed);
      uniforms.fxMove[i * 4 + 1] = turn + 13 * i;
    }
    if (data.ring) {
      uniforms.ringPlace[3] = seconds * data.ring.speed / TURN % 1;
      uniforms.ringFlash = flash ?? [0, 0, 0, 0];
      if (RINGS[data.ring.kind].uneven) this.#cover(image);
    }
    if (data.limbs) turnLimbs(data.limbs.parts, seconds, uniforms);
    if (data.fingers) drum(seconds, data.fingers, this.#hands, uniforms, drums);
    if (data.drop) this.#drip(t);
    if (data.blink) {
      uniforms.blinkSeen = (seen ?? wide / data.size[0] * Math.max(...data.size)) / Math.max(...data.size);
      uniforms.blinkGleam = gleam(seconds, data.blink);
      uniforms.blinkShut = closed ?? shut(seconds, data.blink, uniforms.blinkSeen * this.#eye);
    }
    const moving = calm ? this.#hold(drums) : null;
    if (target) this.quad.scale.set(target.width / data.size[0], target.height / data.size[1]);
    else {
      this.quad.scale.set(view.scale);
      this.quad.position.set(view.x, view.y);
    }
    renderer.render(this.quad, { renderTexture: target ?? undefined, clear: true });
    if (moving) Object.assign(uniforms, moving);
  }

  /** Nothing sways or breathes in this one picture. @returns {object} What to put back after it is drawn */
  #hold(drums) {
    const { uniforms } = this, still = { inhale: 0, paintMove: new Float32Array(20), hairAmp: [0, 0], fringeAmp: 0, tailAmp: 0, capeAmp: 0, limbsTurn: new Float32Array(uniforms.limbsTurn.length) };
    if (!drums) still.fingersLift = 0;
    const moving = Object.fromEntries(Object.keys(still).filter((key) => key in uniforms).map((key) => [key, uniforms[key]]));
    for (const key of Object.keys(moving)) uniforms[key] = still[key];
    return moving;
  }

  #covered = {};

  /** Find where the ring goes over the figure: once, and again when the picture or the place of the ring changes. */
  #cover(image) {
    const { ring, size } = this.data, was = this.#covered, now = { image: image.baseTexture, art: this.uniforms.ringArt.baseTexture, x: ring.at[0], y: ring.at[1], size: ring.size };
    if (Object.keys(now).every((key) => was[key] === now[key])) return;
    this.#covered = now;
    this.uniforms.ringCut.fill(0);
    this.uniforms.ringShut = 0;
    const source = image.baseTexture.resource?.source, art = now.art.resource?.source;
    if (source && art) try {
      this.uniforms.ringCut.set(cuts(source, size, ring, art));
      this.uniforms.ringShut = keptShut(ring, this.uniforms.ringCut);
    }
    catch (error) { console.warn("burn-animated-token | The ring stays behind the figure:", error.message); } // a picture of another site may not be read
  }

  /** The drop grows on the tip, stretches, falls and fades while the next one gathers. */
  #drip(t) {
    const { tip, bend, size: [w, l], fall } = this.data.drop;
    const at = (s) => { const k = Math.sin(2 * Math.PI * s + bend[2]); return [tip[0] + bend[0] * k, tip[1] + bend[1] * k - 1.5]; };
    const { dropA, dropB, dropAlpha } = this.uniforms;
    const set = (to, [x, y], width, length) => { to[0] = x; to[1] = y; to[2] = width; to[3] = length; };
    const u = (t + START) % 1;
    dropAlpha[0] = 1;
    dropAlpha[1] = 0;
    if (u >= GROWN && u < DETACH) {
      const k = ((u - GROWN) / (DETACH - GROWN)) ** 2;
      set(dropA, at(t), w * (1 - 0.15 * k), l * (1 + 0.55 * k));
      return;
    }
    const s = u < GROWN ? 0.3 + 0.7 * ease(u / GROWN) : 0.3 * ease((u - DETACH) / (1 - DETACH));
    set(dropA, at(t), w * (0.45 + 0.55 * s), l * (0.3 + 0.7 * s));
    if (u < GROWN) return;
    dropAlpha[0] = ease((u - DETACH) / 0.06);
    if (u >= GONE) return;
    const k = (u - DETACH) / (GONE - DETACH);
    const [x, y] = at(DETACH - START);
    set(dropB, [x, y + l * 0.55 + fall * k * k], w * 0.85, l * (1.05 + 0.35 * k));
    dropAlpha[1] = 1 - ease((k - 0.6) / 0.4);
  }

  #gone = false;

  destroy() {
    this.#gone = true;
    for (const timer of this.#again) clearTimeout(timer);
    this.quad?.destroy();
    this.geometry?.destroy();
    this.quad = this.geometry = null;
    for (const texture of this.#textures) texture.destroy(false);
    for (const base of this.#layers) base.destroy();
    this.#textures = [];
    this.#layers = [];
  }
}
