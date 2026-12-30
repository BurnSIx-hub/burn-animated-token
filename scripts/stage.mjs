import { LiveArt } from "./art.mjs";
import { LIVE as NAME, plain } from "./files.mjs";

const AGAIN = 2000, AGAIN_AT_MOST = 30000; // ms before the movement is asked for again if the network failed
const OFFSETS = [0, 0.37, 0.71]; // same characters share up to three copies, out of step with each other
const MIN_SIDE = 128;
const SHRINK_AFTER = 2000; // ms a smaller copy must be enough before the picture is made smaller
const REST_AFTER = 10000; // ms out of sight before a moving picture is freed
const FORGET_AFTER = 60000; // ms without tokens before the layers of a character are freed
const STEP = 1000 / 30; // ms between two pictures of a token: it moves slowly, more of them would look the same
const LIGHT_STRETCH = 1.4; // how much the picture may be stretched in the light mode

const no = () => false;
const split = (n) => [(n & 255) / 255, (n >> 8 & 255) / 255, (n >> 16 & 255) / 255]; // Foundry keeps the colours of a ring as BBGGRR

/** Swaps the still picture of every token named *.live.webp for a moving one right before the frame is drawn. */
export class Stage {
  /** @type {Map<string, {art: LiveArt|null, seats: Map<string, number>, next: number, slots: Map<string, object>, used: number, broken: boolean}>} */
  #cast = new Map();
  #stills = new WeakMap(); // mesh → its own still texture
  #ours = new WeakSet(); // base textures made here
  #bare = new WeakMap(); // Foundry's ring → its pictures, taken away while a living ring is shown
  #calm = new WeakMap(); // Foundry's ring → its colour when it does not flash
  #trash = [];
  #running = false;
  #turn = new Set(); // the copies to draw in this frame
  #last = 0;
  #pace = 1000 / 60; // ms a frame takes on average
  /** For weak computers: tokens are drawn a little smaller, and in a slow scene less often. */
  light = false;

  start() {
    for (const [src, cast] of [...this.#cast]) if (cast.broken) this.#forget(src); // the file may have been mended
    if (this.#running) return;
    this.#running = true;
    canvas.app.ticker.add(this.#update, this, PIXI.UPDATE_PRIORITY.HIGH);
  }

  stop() {
    if (!this.#running) return;
    this.#running = false;
    canvas.app.ticker.remove(this.#update, this);
    for (const token of this.#tokens()) this.#rest(token.mesh);
    for (const src of [...this.#cast.keys()]) this.#forget(src);
    this.#sweep();
  }

  /** What is moving now: for a quick look from the console and for tests. */
  stats() {
    return [...this.#cast].map(([src, c]) => ({ src, ready: !!c.art, tokens: c.seats.size,
      copies: [...c.slots.values()].map((s) => ({ side: s.texture.baseTexture.realWidth, frames: s.frames })) }));
  }

  *#tokens() {
    if (!canvas.tokens) return;
    yield* canvas.tokens.placeables;
    yield* canvas.tokens.preview?.children ?? [];
    yield* canvas.tokens._configPreview?.children ?? []; // stands in for a token while its settings are open
  }

  /** An error in a ticker stops the whole canvas, so after one the tokens simply become still again. */
  #update() {
    try { this.#animate(); }
    catch (error) {
      console.error("burn-animated-token | Switched off until the scene is drawn again:", error);
      this.stop();
    }
  }

  #animate() {
    if (!canvas.ready) return;
    this.#sweep();
    const now = performance.now(), screen = canvas.app.screen;
    const groups = new Map();
    for (const token of this.#tokens()) {
      const mesh = token.mesh;
      if (!mesh || mesh.destroyed || !mesh.texture?.baseTexture) continue;
      // Foundry puts the still picture back whenever it configures the mesh or the ring
      if (!this.#ours.has(mesh.texture.baseTexture)) this.#stills.set(mesh, mesh.texture);
      const still = this.#stills.get(mesh), { ring, texture } = token.document;
      const src = (ring?.enabled && ring.subject?.texture) || texture.src;
      if (!src || !NAME.test(src) || !still?.valid || still.baseTexture.destroyed) { this.#rest(mesh); continue; }
      const cast = this.#cast.get(src) ?? this.#invite(src);
      cast.used = now;
      if (!cast.art) { this.#rest(mesh); continue; } // it may still show a look whose copy is about to go
      const id = token.document.id ?? token.id;
      if (!cast.seats.has(id)) cast.seats.set(id, cast.next++);
      const seat = cast.seats.get(id) % OFFSETS.length, flash = cast.art.data.ring ? this.#flash(token) : null;
      const key = flash ? `${seat} ${id}` : `${seat}`; // others with the same picture must not flash along
      let group = groups.get(cast);
      if (!group) groups.set(cast, group = { ids: new Set(), slots: new Map() });
      group.ids.add(id);
      let slot = group.slots.get(key);
      if (!slot) group.slots.set(key, slot = { meshes: [], still, side: 0, late: OFFSETS[seat], flash });
      slot.meshes.push(mesh);
      slot.side = Math.max(slot.side, this.#sideOnScreen(mesh, screen));
    }
    this.#turn = this.#whoseTurn(now);
    this.#last = now;
    for (const [src, cast] of this.#cast) {
      const group = groups.get(cast);
      if (!group) {
        cast.seats.clear();
        this.#clear(cast);
        if (now - cast.used > FORGET_AFTER) this.#forget(src); // the layers wait a little: the scene may be redrawing
        continue;
      }
      for (const id of cast.seats.keys()) if (!group.ids.has(id)) cast.seats.delete(id);
      try {
        for (const [key, slot] of group.slots) this.#play(cast, key, slot, now);
        for (const [key, slot] of cast.slots) if (!group.slots.has(key)) { this.#drop(slot); cast.slots.delete(key); }
      } catch (error) { // one character must not stop the others
        console.error(`burn-animated-token | ${src} stays still until the scene is drawn again:`, error);
        this.#silence(cast);
        cast.broken = true;
      }
    }
  }

  /** Copies take turns, so that every frame has its even share of them: first those who waited longest. In the light mode it is never more than half. */
  #whoseTurn(now) {
    const seen = [...this.#cast.values()].flatMap((cast) => [...cast.slots.values()]).filter((slot) => slot.seen === this.#last);
    const due = seen.filter((slot) => now >= slot.due - 2); // the ticker is never quite even
    this.#pace += 0.1 * (Math.min(now - this.#last, 100) - this.#pace); // one late frame must not become a heavy one too
    const share = Math.min(this.#pace / STEP, this.light ? 0.5 : 1);
    return new Set(due.sort((a, b) => a.due - b.due).slice(0, Math.ceil(seen.length * share - 0.05)));
  }

  /** Longest side of the token in screen pixels, 0 when nobody can see it. */
  #sideOnScreen(mesh, screen) {
    if (!mesh.visible || !mesh.renderable || !(mesh.worldAlpha > 0)) return 0;
    const b = mesh.getBounds();
    if (b.right <= 0 || b.bottom <= 0 || b.left >= screen.width || b.top >= screen.height) return 0;
    const { a, b: s, c, d } = mesh.worldTransform, { width, height } = mesh.texture;
    return Math.max(Math.hypot(a, s) * width, Math.hypot(c, d) * height) * canvas.app.renderer.resolution;
  }

  #play(cast, key, { meshes, still, side, late, flash }, now) {
    let slot = cast.slots.get(key);
    if (!side && slot && now - slot.seen > REST_AFTER) {
      this.#drop(slot);
      cast.slots.delete(key);
      slot = null;
    }
    if (!side && !slot) { // nobody sees it: the still picture will do
      for (const mesh of meshes) this.#rest(mesh);
      return;
    }
    if (side) {
      const full = cast.art.data.size[0];
      let need = MIN_SIDE;
      while (need * (this.light ? LIGHT_STRETCH : 1) < side && need < full) need *= 2;
      need = Math.min(need, full);
      const has = slot?.texture.baseTexture.realWidth ?? 0;
      if (need >= has) { if (slot) slot.enough = now; }
      if (need > has || now - slot.enough > SHRINK_AFTER) {
        if (slot) this.#drop(slot);
        slot = { texture: this.#canvasFor(still, need), enough: now, seen: now, due: 0, frames: slot?.frames ?? 0 };
        cast.slots.set(key, slot);
      }
      if (!slot.due || this.#turn.has(slot)) {
        slot.due = now > slot.due + STEP ? now + STEP : slot.due + STEP;
        cast.art.draw(slot.texture, still, now / 1000 + late * cast.art.data.loop, undefined, { seen: side, flash });
        slot.frames++;
      }
      slot.seen = now;
    }
    // PIXI frees textures it has not seen in use for a while, and a freed copy would stay blank for good
    slot.texture.baseTexture.touched = canvas.app.renderer.textureGC.count;
    for (const mesh of meshes) {
      if (mesh.texture !== slot.texture) mesh.texture = slot.texture;
      if (cast.art.ringed) this.#undress(mesh);
    }
  }

  /** For Foundry the moving picture is as large as the still one, only its resolution differs. */
  #canvasFor(still, side) {
    const texture = PIXI.RenderTexture.create({ width: still.width, height: still.height,
      resolution: side / still.width, scaleMode: PIXI.SCALE_MODES.LINEAR });
    const base = texture.baseTexture;
    base.mipmap = PIXI.MIPMAP_MODES.ON;
    // Foundry and other modules read resource.source of any token picture: give them the still one
    base.resource = { source: still.baseTexture.resource?.source ?? null, upload: no, style: no, unbind: no, dispose: no, destroy: no };
    this.#ours.add(base);
    return texture;
  }

  /** The files of a token have changed: read them again. */
  refresh(src) {
    for (const key of [...this.#cast.keys()]) if (plain(key) === plain(src)) this.#forget(key);
  }

  #rest(mesh) {
    if (!mesh || mesh.destroyed || !this.#ours.has(mesh.texture?.baseTexture)) return;
    this.#dress(mesh);
    const still = this.#stills.get(mesh);
    mesh.texture = still && !still.baseTexture?.destroyed ? still : PIXI.Texture.EMPTY;
  }

  /** The ring of Foundry gives way to the living one. Foundry puts its pictures back whenever it measures the token. */
  #undress({ object }) {
    const ring = object?.ring, none = CONFIG.Token.ring.shaderClass.nullUvs;
    if (!ring || (ring.ringUVs === none && ring.bkgUVs === none)) return;
    this.#bare.set(ring, { ringUVs: ring.ringUVs, bkgUVs: ring.bkgUVs, maskUVs: ring.maskUVs });
    Object.assign(ring, { ringUVs: none, bkgUVs: none, maskUVs: none });
  }

  /**
   * Foundry and game systems flash the ring at damage, healing or targeting by changing its colour for a moment.
   * @returns {number[]|null}  The colour and how strong it is now
   */
  #flash(token) {
    const { ring } = token;
    if (!ring) return null;
    const now = Number(ring.ringColorLittleEndian); // after a flash Foundry leaves a Color here instead of a number
    if (now === this.#calm.get(ring)) return null;
    const own = foundry.utils.Color.from({ ...token.document.ring.colors, ...token.getRingColors() }.ring); // as TokenRing#flashColor finds it
    const calm = own.valid ? own.littleEndian : ring.defaultRingColorLittleEndian ?? 0xFFFFFF;
    this.#calm.set(ring, calm);
    if (now === calm || (calm === 0xFFFFFF && now === ring.defaultRingColorLittleEndian)) return null; // for Foundry white means the colour of the ring's own picture
    const colour = split(now), from = split(calm);
    return [...colour, Math.min(1, 1.5 * Math.max(...colour.map((v, i) => Math.abs(v - from[i]))))];
  }

  #dress({ object }) {
    const ring = object?.ring, own = ring && this.#bare.get(ring);
    if (own && ring.ringUVs === CONFIG.Token.ring.shaderClass.nullUvs) Object.assign(ring, own);
    if (own) this.#bare.delete(ring);
  }

  #invite(src) {
    const cast = { art: null, seats: new Map(), next: 0, slots: new Map(), used: 0, broken: false };
    this.#cast.set(src, cast);
    this.#ask(src, cast);
    return cast;
  }

  /** The network may fail for a moment, most often while a scene is loading: then ask again, less and less often, until the token is gone. */
  #ask(src, cast, tries = 0) {
    cast.broken = false;
    LiveArt.load(src.replace(NAME, ".live.json")).then((art) => {
      if (this.#cast.get(src) === cast) cast.art = art;
      else art.destroy();
    }, (error) => {
      if (this.#cast.get(src) !== cast) return;
      cast.broken = true;
      if (!tries || !error.lost) console.warn("burn-animated-token | The token stays still:", error.message);
      if (error.lost) setTimeout(() => { if (this.#cast.get(src) === cast) this.#ask(src, cast, tries + 1); }, Math.min(AGAIN * 2 ** tries, AGAIN_AT_MOST));
    });
  }

  #forget(src) {
    this.#silence(this.#cast.get(src));
    this.#cast.delete(src);
  }

  /** Free everything made for a character, its tokens show the still picture again. */
  #silence(cast) {
    const copies = new Set([...cast.slots.values()].map((slot) => slot.texture));
    for (const { mesh } of this.#tokens()) if (mesh && copies.has(mesh.texture)) this.#rest(mesh);
    this.#clear(cast);
    cast.art?.destroy();
    cast.art = null;
  }

  #clear({ slots }) {
    for (const slot of slots.values()) this.#drop(slot);
    slots.clear();
  }

  /** Meshes may hold the old copy until the end of this update, so it is destroyed in the next one. */
  #drop(slot) { this.#trash.push(slot.texture); }
  #sweep() { for (const texture of this.#trash.splice(0)) texture.destroy(true); }
}
