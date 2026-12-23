import { VERTEX, PARTS, fragment } from "./shader.mjs";

const INHALE = 0.42; // share of a breath spent breathing in
const GROWN = 0.6, DETACH = 0.72, GONE = 0.9, START = 0.45; // life of a falling drop, shares of the loop

const ease = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x); };
const breathing = (t) => t < INHALE ? 0.5 - 0.5 * Math.cos(Math.PI * t / INHALE)
  : 0.5 + 0.5 * Math.cos(Math.PI * (t - INHALE) / (1 - INHALE));

/** A layer packed as a data URL. Maps hold numbers, so their colours must not be touched. The editor gives textures of its own. */
async function unpack(url) {
  if (url instanceof PIXI.BaseTexture) return url;
  const blob = await (await fetch(url)).blob();
  const bitmap = await createImageBitmap(blob, { premultiplyAlpha: "premultiply", colorSpaceConversion: "none" });
  return new PIXI.BaseTexture(bitmap, { alphaMode: PIXI.ALPHA_MODES.PMA, mipmap: PIXI.MIPMAP_MODES.ON, scaleMode: PIXI.SCALE_MODES.LINEAR });
}

/** One animated character: the layers from its .live.json file and the shader that puts them together. */
export class LiveArt {
  static FORMAT = 1;

  /** Whether the contents of a .live.json file make sense: anyone may have edited or cut it. */
  static sound(data) {
    const number = Number.isFinite, point = (p) => Array.isArray(p) && p.length === 2 && p.every(number);
    const { size, loop, breath, paint } = data ?? {};
    if (!point(size) || size.some((v) => v < 1 || v > 16384) || !(loop > 0)) return false;
    if (!breath || !["rise", "wide", "top", "belt", "cx", "chest"].every((key) => number(breath[key]))) return false;
    if (!paint) return true;
    return Array.isArray(paint.parts) && paint.parts.length <= 5 && !!paint.layers
      && paint.parts.every((part) => part && number(part.reach) && number(part.speed) && point(part.root) && point(part.tip));
  }

  /** @param {string} url  Address of the .live.json file */
  static async load(url) {
    const response = await fetch(url, { cache: "no-cache" }); // the file changes when the token is edited
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    const data = await response.json();
    if (data?.format !== LiveArt.FORMAT) throw new Error(`${url}: unknown format ${data?.format}`);
    if (!LiveArt.sound(data)) throw new Error(`${url}: the file is damaged`);
    return LiveArt.from(data);
  }

  /** @param {PIXI.Renderer} [renderer]  Who will draw it, the scene by default */
  static async from(data, renderer = canvas.app.renderer) {
    const art = new LiveArt(data, renderer);
    await art.#build();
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
      image: PIXI.Texture.EMPTY, size: [width, height], turn: 0, level: 0, imageLevel: 0, inhale: 0,
      breath: [0, 0, 0, 1], chest: [0, 0], spread: [1, 1], paintArrow: new Float32Array(20), paintMove: new Float32Array(20),
      dropA: [0, 0, 1, 1], dropB: [0, 0, 1, 1], dropAlpha: [0, 0]
    };
    this.tune();
    // Everything a part lists is a uniform named after it: hair.box → hairBox
    const waiting = [];
    for (const part of PARTS) {
      for (const [key, value] of Object.entries(data[part]?.uniforms ?? {})) uniforms[part + key] = value;
      for (const [key, value] of Object.entries(data[part]?.layers ?? {})) {
        waiting.push(unpack(value).then((base) => {
          this.#layers.push(base);
          this.#textures.push(uniforms[part + key] = new PIXI.Texture(base));
        }));
      }
    }
    const results = await Promise.allSettled(waiting);
    const failed = results.find((r) => r.status === "rejected");
    if (failed) { this.destroy(); throw failed.reason; }
    for (const part of PARTS) if (data[part]) { // the text copies are no longer needed
      delete data[part].layers;
      delete data[part].draft;
    }
    this.geometry = new PIXI.Geometry()
      .addAttribute("aVertexPosition", [0, 0, width, 0, width, height, 0, height], 2)
      .addAttribute("aUv", [0, 0, 1, 0, 1, 1, 0, 1], 2).addIndex([0, 1, 2, 0, 2, 3]);
    this.quad = new PIXI.Mesh(this.geometry, PIXI.Shader.from(VERTEX, fragment(data), uniforms));
    this.quad.blendMode = PIXI.BLEND_MODES.NONE;
    this.#probe();
  }

  /** A shader that a video card refuses would leave the token empty: find out before it is shown. */
  #probe() {
    const { renderer } = this, target = PIXI.RenderTexture.create({ width: 16, height: 16 });
    this.draw(target, PIXI.Texture.WHITE, 0);
    target.destroy(true);
    const program = this.quad.shader.program.glPrograms[renderer.CONTEXT_UID]?.program;
    if (program && renderer.gl.getProgramParameter(program, renderer.gl.LINK_STATUS)) return;
    this.destroy();
    throw new Error("the video card did not accept the shader");
  }

  /** Take over the breathing and the painted areas after they change. */
  tune() {
    const { uniforms, data } = this, { rise, wide, top, belt, cx, chest, spread } = data.breath;
    uniforms.breath = [rise, wide, top, belt];
    uniforms.chest = [cx, chest];
    uniforms.spread = spread ?? [200, 110];
    uniforms.paintMove.fill(0);
    for (const [i, { kind, reach, root, tip }] of (data.paint?.parts ?? []).entries()) {
      const x = tip[0] - root[0], y = tip[1] - root[1], length = Math.hypot(x, y) || 1;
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
   */
  draw(target, image, seconds, view) {
    const { uniforms, data, renderer } = this, t = (seconds / data.loop) % 1;
    const wide = target ? target.baseTexture.realWidth : data.size[0] * view.scale * renderer.resolution;
    uniforms.image = image;
    uniforms.turn = 2 * Math.PI * t;
    uniforms.inhale = breathing((seconds / data.loop * (data.breath.rate ?? 1)) % 1);
    uniforms.level = Math.max(0, Math.log2(data.size[0] / wide));
    uniforms.imageLevel = Math.max(0, Math.log2(image.baseTexture.realWidth / wide));
    for (const [i, { speed }] of (data.paint?.parts ?? []).entries()) {
      uniforms.paintMove[i * 4 + 1] = (2 * Math.PI * seconds * speed / 4 + 1.7 * i) % (2 * Math.PI);
    }
    if (data.drop) this.#drip(t);
    if (target) this.quad.scale.set(target.width / data.size[0], target.height / data.size[1]);
    else {
      this.quad.scale.set(view.scale);
      this.quad.position.set(view.x, view.y);
    }
    renderer.render(this.quad, { renderTexture: target ?? undefined, clear: true });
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

  destroy() {
    this.quad?.destroy();
    this.geometry?.destroy();
    for (const texture of this.#textures) texture.destroy(false);
    for (const base of this.#layers) base.destroy();
    this.#textures = [];
    this.#layers = [];
  }
}
