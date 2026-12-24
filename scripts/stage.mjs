import { LiveArt } from "./art.mjs";
import { LIVE as NAME, plain } from "./files.mjs";

const OFFSETS = [0, 0.37, 0.71]; // same characters share up to three copies, out of step with each other
const MIN_SIDE = 128;
const SHRINK_AFTER = 2000; // ms a smaller copy must be enough before the picture is made smaller
const REST_AFTER = 10000; // ms out of sight before a moving picture is freed
const FORGET_AFTER = 60000; // ms without tokens before the layers of a character are freed

const no = () => false;

/** Swaps the still picture of every token named *.live.webp for a moving one right before the frame is drawn. */
export class Stage {
  /** @type {Map<string, {art: LiveArt|null, seats: Map<string, number>, next: number, slots: object[], used: number, broken: boolean}>} */
  #cast = new Map();
  #stills = new WeakMap(); // mesh → its own still texture
  #ours = new WeakSet(); // base textures made here
  #trash = [];
  #running = false;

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
      copies: c.slots.filter(Boolean).map((s) => ({ side: s.texture.baseTexture.realWidth, frames: s.frames })) }));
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
      const seat = cast.seats.get(id) % OFFSETS.length;
      let group = groups.get(cast);
      if (!group) groups.set(cast, group = { ids: new Set(), slots: [] });
      group.ids.add(id);
      const slot = group.slots[seat] ??= { meshes: [], still, side: 0 };
      slot.meshes.push(mesh);
      slot.side = Math.max(slot.side, this.#sideOnScreen(mesh, screen));
    }
    for (const [src, cast] of this.#cast) {
      const group = groups.get(cast);
      if (!group) {
        cast.seats.clear();
        for (const slot of cast.slots.splice(0)) if (slot) this.#drop(slot);
        if (now - cast.used > FORGET_AFTER) this.#forget(src); // the layers wait a little: the scene may be redrawing
        continue;
      }
      for (const id of cast.seats.keys()) if (!group.ids.has(id)) cast.seats.delete(id);
      try {
        for (let i = 0; i < OFFSETS.length; i++) {
          if (group.slots[i]) this.#play(cast, i, group.slots[i], now);
          else if (cast.slots[i]) { this.#drop(cast.slots[i]); cast.slots[i] = null; }
        }
      } catch (error) { // one character must not stop the others
        console.error(`burn-animated-token | ${src} stays still until the scene is drawn again:`, error);
        this.#silence(cast);
        cast.broken = true;
      }
    }
  }

  /** Longest side of the token in screen pixels, 0 when nobody can see it. */
  #sideOnScreen(mesh, screen) {
    if (!mesh.visible || !mesh.renderable || !(mesh.worldAlpha > 0)) return 0;
    const b = mesh.getBounds();
    if (b.right <= 0 || b.bottom <= 0 || b.left >= screen.width || b.top >= screen.height) return 0;
    const { a, b: s, c, d } = mesh.worldTransform, { width, height } = mesh.texture;
    return Math.max(Math.hypot(a, s) * width, Math.hypot(c, d) * height) * canvas.app.renderer.resolution;
  }

  #play(cast, i, { meshes, still, side }, now) {
    let slot = cast.slots[i];
    if (!side && slot && now - slot.seen > REST_AFTER) {
      this.#drop(slot);
      slot = cast.slots[i] = null;
    }
    if (!side && !slot) { // nobody sees it: the still picture will do
      for (const mesh of meshes) this.#rest(mesh);
      return;
    }
    if (side) {
      const full = cast.art.data.size[0];
      let need = MIN_SIDE;
      while (need < side && need < full) need *= 2;
      need = Math.min(need, full);
      const has = slot?.texture.baseTexture.realWidth ?? 0;
      if (need >= has) { if (slot) slot.enough = now; }
      if (need > has || now - slot.enough > SHRINK_AFTER) {
        if (slot) this.#drop(slot);
        slot = cast.slots[i] = { texture: this.#canvasFor(still, need), enough: now, seen: now, frames: slot?.frames ?? 0 };
      }
      cast.art.draw(slot.texture, still, now / 1000 + OFFSETS[i] * cast.art.data.loop, undefined, { seen: side });
      slot.frames++;
      slot.seen = now;
    }
    // PIXI frees textures it has not seen in use for a while, and a freed copy would stay blank for good
    slot.texture.baseTexture.touched = canvas.app.renderer.textureGC.count;
    for (const mesh of meshes) if (mesh.texture !== slot.texture) mesh.texture = slot.texture;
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
    const still = this.#stills.get(mesh);
    mesh.texture = still && !still.baseTexture?.destroyed ? still : PIXI.Texture.EMPTY;
  }

  #invite(src) {
    const cast = { art: null, seats: new Map(), next: 0, slots: [], used: 0, broken: false };
    this.#cast.set(src, cast);
    LiveArt.load(src.replace(NAME, ".live.json")).then((art) => {
      if (this.#cast.get(src) === cast) cast.art = art;
      else art.destroy();
    }, (error) => {
      cast.broken = true;
      console.warn("burn-animated-token | The token stays still:", error.message);
    });
    return cast;
  }

  #forget(src) {
    this.#silence(this.#cast.get(src));
    this.#cast.delete(src);
  }

  /** Free everything made for a character, its tokens show the still picture again. */
  #silence(cast) {
    const copies = new Set(cast.slots.map((slot) => slot?.texture));
    for (const { mesh } of this.#tokens()) if (mesh && copies.has(mesh.texture)) this.#rest(mesh);
    for (const slot of cast.slots.splice(0)) if (slot) this.#drop(slot);
    cast.art?.destroy();
    cast.art = null;
  }

  /** Meshes may hold the old copy until the end of this update, so it is destroyed in the next one. */
  #drop(slot) { this.#trash.push(slot.texture); }
  #sweep() { for (const texture of this.#trash.splice(0)) texture.destroy(true); }
}
