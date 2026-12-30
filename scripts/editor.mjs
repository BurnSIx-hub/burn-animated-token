import { GUST, LiveArt } from "./art.mjs";
import { EYES, STRANDS, frame } from "./blink.mjs";
import { EFFECTS, KINDS, colourOf, isEffect } from "./effects.mjs";
import { FINGERS } from "./fingers.mjs";
import { LIMBS, PARTS_OF_BODY, isLimb } from "./limbs.mjs";
import { RINGS, edges, guestOf, ringColour, viewOf } from "./ring.mjs";
import { AREAS, Movement } from "./movement.mjs";
import { locate, readPicture, save } from "./files.mjs";

const { ApplicationV2, DialogV2 } = foundry.applications.api;
const COLOURS = [[255, 159, 67], [76, 201, 240], [179, 136, 255], [123, 216, 143], [255, 107, 157]];
const BODY = [[255, 92, 80], [84, 120, 255], [240, 222, 70]];
const GUARD = [235, 235, 235];
const t = (key, data) => data ? game.i18n.format(`BLT.Editor.${key}`, data) : game.i18n.localize(`BLT.Editor.${key}`);
const css = (colour) => `rgb(${colour.join()})`;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The window where the user paints what moves in a token and sees it move at once. */
export class Editor extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "burn-animated-token-editor",
    classes: ["blt-editor"],
    window: { title: "BLT.Editor.title", icon: "fa-solid fa-paintbrush", resizable: true, contentClasses: ["standard-form"] },
    position: { width: 1000, height: 760 },
    actions: {
      pick: function (event, target) { this.#pick(target.dataset.what); },
      tool: function (event, target) { this.#tool = target.dataset.tool; this.#panel(); },
      add: function (event, target) { this.#add(target.dataset.kind); },
      remove: function (event, target) { this.#remove(target.dataset.index); },
      fill: function () { this.movement.mark(); this.movement.fill(this.#area); this.#panel(); },
      shut: function () { this.#shut = !this.#shut; this.#panel(); },
      comb: function () { this.movement.mark(); Object.assign(this.#eye, { strands: [], study: null }); this.#panel(); },
      natural: function () { this.movement.mark(); (this.#area ?? this.movement.ring).colour = null; this.#colour(); this.#panel(); },
      undo: function () { this.#undo(); },
      fit: function () { this.#fit(); },
      save: function () { return this.#save(); }
    }
  };

  /**
   * @param {string} src                         Picture of the token
   * @param {number} scale                      How many times the picture is larger than the frame of the token
   * @param {(live: string, from?: string) => Promise} apply  Puts the live picture into the token, gives false if it is gone. `from` is the still picture it was made of
   */
  static async open(src, scale, apply) {
    if (Editor.#opening) return;
    Editor.#opening = true;
    let editor;
    try {
      const old = foundry.applications.instances.get(Editor.DEFAULT_OPTIONS.id);
      if (old) {
        await old.close();
        if (old.rendered) return old.bringToFront();
      }
      const place = await locate(src), picture = await readPicture(place.ready ?? place.src);
      if (place.changed) {
        const { size } = place.saved;
        if (Math.abs(picture.width / picture.height * size[1] / size[0] - 1) > 0.01) place.saved = null; // the paint cannot fit
        else ui.notifications.warn(t("changed"));
      }
      const movement = await Movement.create(picture, place.saved);
      if (place.damaged) ui.notifications.warn(t("damaged"));
      else if (movement.lost.size) ui.notifications.warn(t("paintLost"));
      if (!movement.areas.length && !place.saved) movement.add("hair");
      editor = new Editor();
      Object.assign(editor, { apply, scale, place, picture, movement });
      editor.#what = movement.areas.length ? 0 : "breath";
      await editor.render({ force: true });
    } catch (error) {
      console.error("burn-animated-token |", error);
      editor?.close({ force: true, animate: false });
      ui.notifications.error(t("cannotOpen", { reason: error.message }));
    } finally { Editor.#opening = false; }
  }

  static #opening = false;

  #what; // index of an area, "fx0" and so on for effects, "lb0" for the head and the arms, "eye0" for eyes, "eye" for one to be drawn, "guard", "ring", "fingers" or "breath"
  #shut = false; // the eyes are kept closed to look at the lids
  #tool = "brush";
  #brush = 70;
  #show = true;
  #view = { x: 0, y: 0, scale: 1 };
  #centred = true; // until the user moves the picture
  #pointer = null; // in units of the picture
  #drag = null;
  #sliding = false;
  #frame = 0;
  #closed = false;

  /** "Keep still" holds back only what is painted: until then there is nothing to hold. */
  get #idle() { return this.#what === "guard" && this.movement.areas.every((area) => this.movement.empty(area)); }

  get #eye() { return /^eye\d/.test(this.#what) ? this.movement.eyes[Number(this.#what.slice(3))] : null; }

  get #ring() { return this.#what === "ring" ? this.movement.ring : null; }

  get #fingers() { return this.#what === "fingers" ? this.movement.fingers : null; }

  get #area() {
    const { areas, effects, limbs, guard } = this.movement, what = this.#what;
    return typeof what === "number" ? areas[what] : what === "guard" ? guard : what.startsWith("lb") ? limbs[Number(what.slice(2))] : what.startsWith("fx") ? effects[Number(what.slice(2))] : null;
  }

  /* ---- Window ---- */

  async _renderHTML() {
    return `<div class="blt-stage"><canvas class="blt-picture"></canvas><canvas class="blt-overlay"></canvas>
        <button type="button" class="icon fa-solid fa-expand blt-fit" data-action="fit" data-tooltip="${t("fit")}" aria-label="${t("fit")}"></button></div>
      <aside class="blt-side"><div class="blt-panel"></div>
        <footer><label class="checkbox"><input type="checkbox" name="show" checked> ${t("show")}</label>
          <div class="blt-buttons"><button type="button" data-action="undo"><i class="fa-solid fa-rotate-left" inert></i> ${t("undo")}</button>
          <button type="button" class="bright" data-action="save"><i class="fa-solid fa-floppy-disk" inert></i> ${t("save")}</button></div></footer></aside>`;
  }

  _replaceHTML(html, content) { content.innerHTML = html; }

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    const find = (selector) => this.element.querySelector(selector);
    this.stage = find(".blt-stage");
    this.overlay = find(".blt-overlay");
    this.pen = this.overlay.getContext("2d");
    this.renderer = new PIXI.Renderer({ view: find(".blt-picture"), width: 64, height: 64, backgroundAlpha: 0, antialias: false,
      resolution: window.devicePixelRatio, autoDensity: true });
    this.texture = new PIXI.Texture(new PIXI.BaseTexture(this.picture, { mipmap: PIXI.MIPMAP_MODES.ON }));
    const { movement } = this;
    this.tint = document.createElement("canvas");
    this.tint.width = movement.width;
    this.tint.height = movement.height;

    this.overlay.addEventListener("pointerdown", (event) => this.#down(event));
    this.overlay.addEventListener("pointermove", (event) => this.#move(event));
    for (const type of ["pointerup", "pointercancel"]) this.overlay.addEventListener(type, (event) => {
      if (event.pointerId !== this.#drag?.id) return;
      const drag = this.#drag;
      this.#drag = null;
      this.#finish(type === "pointerup" ? drag : { ...drag, line: null, strand: null, finger: null }); // a touch taken away by the system draws nothing
      this.#panel();
    });
    this.overlay.addEventListener("pointerleave", () => { if (!this.#drag) this.#pointer = null; });
    this.overlay.addEventListener("contextmenu", (event) => event.preventDefault());
    this.overlay.addEventListener("wheel", (event) => this.#zoom(event), { passive: false });
    this.element.addEventListener("input", (event) => this.#slide(event.target));
    this.element.addEventListener("change", (event) => {
      this.#sliding = false;
      if (["colour", "kind"].includes(event.target.name)) this.#panel();
    });
    window.addEventListener("keydown", this.#key, { capture: true });
    this.sizes = new ResizeObserver(() => this.#resize());
    this.sizes.observe(this.stage);
    this.#resize(); // the window may have no size yet: the observer will tell when it has
    this.#colour();
    this.#panel();
    await this.#build(); // everything can be pressed already, only the picture comes later
    if (!this.#closed) this.#loop();
  }

  _onClose(options) {
    super._onClose(options);
    this.#closed = true;
    cancelAnimationFrame(this.#frame);
    for (const view of new Set([window, this.element?.ownerDocument.defaultView])) view?.removeEventListener("keydown", this.#key, { capture: true });
    this.sizes?.disconnect();
    this.art?.destroy();
    this.movement.free();
    this.texture?.destroy(true);
    // Shared textures, like the frames of the fire, outlive this window and would remember its video card for good
    for (const texture of [...this.renderer?.texture.managedTextures ?? []]) this.renderer.texture.destroyTexture(texture);
    this.renderer?.destroy();
  }

  _onDetach(from, to) {
    super._onDetach(from, to);
    this.#moveKeys(from, to);
  }

  _onAttach(from, to) {
    super._onAttach(from, to);
    this.#moveKeys(from, to);
  }

  #moveKeys(from, to) {
    from.defaultView?.removeEventListener("keydown", this.#key, { capture: true });
    to.defaultView.addEventListener("keydown", this.#key, { capture: true });
  }

  async close(options = {}) {
    if (this.movement.changed && this.rendered && !options.force) {
      const answer = await DialogV2.wait({
        window: { title: "BLT.Editor.title" }, content: `<p>${t("unsaved")}</p>`, rejectClose: false,
        buttons: [
          { action: "save", label: t("save"), icon: "fa-solid fa-floppy-disk", default: true },
          { action: "drop", label: t("drop"), icon: "fa-solid fa-trash" },
          { action: "stay", label: t("stay"), icon: "fa-solid fa-xmark" }
        ]
      });
      if (answer === "save") return this.#save();
      if (answer !== "drop") return this;
    }
    return super.close(options);
  }

  /** Ctrl+Z belongs to this window while it is the active one, not to the scene. */
  #key = (event) => {
    if (event.code !== "KeyZ" || !(event.ctrlKey || event.metaKey) || (event.view === window && ui.activeWindow !== this)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!this.#drag) this.#undo();
  };

  #kinds = new Set(); // what the shader can draw now
  #tried = null; // kinds of the last shader asked for
  #building = false;

  /**
   * Make the shader for the kinds of effects in use. All of them together take seconds to build,
   * so a new one is added when it is chosen, and until it is ready the old shader goes on.
   */
  async #build() {
    const { movement } = this, [masks, FxA, FxB] = movement.textures;
    const kinds = this.#needed();
    const { paint, effects, limbs, blink, ring, fingers, ...rest } = structuredClone(movement.saved ?? { format: 1, size: movement.size, loop: 4 });
    const data = { ...rest, breath: movement.breath, masks, paint: { parts: movement.areas } };
    if (movement.eyes.length) data.blink = { parts: movement.eyes, rate: movement.often, gleam: movement.gleam, layers: { Map: movement.sheet } };
    if (movement.effects.length) data.effects = { parts: movement.effects, kinds: [...kinds].filter((kind) => Object.hasOwn(KINDS, kind)), layers: { MaskA: FxA, MaskB: FxB } };
    if (movement.limbs.length) data.limbs = { parts: movement.limbs, solid: movement.opacity };
    if (movement.ring) data.ring = { ...movement.ring };
    if (movement.fingers?.parts.length) data.fingers = { ...this.#hand(), layers: { Map: movement.handMap } };
    this.#building = true;
    this.#tried = [...kinds].sort().join();
    try {
      let art = await LiveArt.from(data, this.renderer).catch((error) => {
        if (this.#closed || this.art || !kinds.size) throw error;
        this.#refused(error); // the window must open, or the effect could never be removed
      });
      if (!art) {
        kinds.clear();
        delete data.effects;
        delete data.blink;
        delete data.limbs;
        delete data.ring;
        delete data.fingers;
        art = await LiveArt.from(data, this.renderer);
      }
      if (this.#closed) return art.destroy();
      this.art?.destroy();
      this.art = art;
      this.#kinds = kinds;
    } catch (error) {
      if (!this.#closed) throw error; // it was closed before the shader was ready
    } finally { this.#building = false; }
  }

  /** The fingers as the shader needs them. */
  #hand() {
    this.movement.bake(); // they have to be found first
    const { found, ...rest } = this.movement.fingers;
    return { ...rest, box: found.box, edge: found.edge };
  }

  #refused(error) {
    console.error("burn-animated-token |", error);
    ui.notifications.error(t("cannotShow", { reason: error.message }));
  }

  /** What the shader must be able to draw. */
  #needed() { return new Set([...this.movement.effects.map(({ kind }) => kind), ...this.movement.eyes.length ? ["eyes"] : [], ...this.movement.limbs.length ? ["limbs"] : [], ...this.movement.ring ? [`ring-${this.movement.ring.kind}`] : [], ...this.movement.fingers?.parts.length ? ["fingers"] : []]); }

  /** Whether a kind has been added since the shader was made. A refused one is asked for again only after it was taken away. */
  #missing() {
    const kinds = [...this.#needed()].sort();
    if (kinds.every((kind) => this.#kinds.has(kind))) this.#tried = null;
    else return kinds.join() !== this.#tried;
  }

  /* ---- Side panel ---- */

  #panel() {
    this.#sliding = false;
    const { movement } = this, { areas, effects, limbs, eyes, breath } = movement, what = this.#what, area = this.#area, eye = this.#eye, ring = this.#ring, fingers = this.#fingers;
    const row = (id, colour, icon, label, index) => `<li class="${what === id ? "active" : ""}">
      <button type="button" class="blt-row" data-action="pick" data-what="${id}" aria-pressed="${what === id}"><i class="${icon}" style="color:${colour}" inert></i><span>${label}</span></button>
      ${index === undefined ? "" : `<button type="button" class="icon fa-solid fa-trash" data-action="remove" data-index="${index}" data-tooltip="${t("remove")}" aria-label="${t("remove")}"></button>`}</li>`;
    const count = {};
    const rows = areas.map((a, i) => {
      count[a.kind] = (count[a.kind] ?? 0) + 1;
      return row(i, css(COLOURS[i]), a.kind === "hair" ? "fa-solid fa-wand-magic-sparkles" : "fa-solid fa-flag", `${t(a.kind)} ${count[a.kind]}`, i);
    });
    const arms = limbs.filter(({ kind }) => kind === "arm"), heads = limbs.filter(({ kind }) => kind === "head");
    const body = limbs.map((limb, i) => {
      const alike = limb.kind === "arm" ? arms : heads;
      return row(`lb${i}`, css(BODY[i]), PARTS_OF_BODY[limb.kind].icon, `${t(limb.kind)} ${alike.length > 1 ? alike.indexOf(limb) + 1 : ""}`, `lb${i}`);
    });
    const same = {};
    const shown = effects.map((effect, i) => {
      same[effect.kind] = (same[effect.kind] ?? 0) + 1;
      return row(`fx${i}`, colourOf(effect), `fa-solid ${KINDS[effect.kind].icon}`, `${t(effect.kind)} ${same[effect.kind] > 1 ? same[effect.kind] : ""}`, `fx${i}`);
    });
    const slider = (name, min, max, step, value) => `<div class="form-group"><label for="blt-${name}">${t(name)}</label>
      <div class="form-fields"><input type="range" id="blt-${name}" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}"></div></div>`;
    const tool = (id, icon) => `<button type="button" data-action="tool" data-tool="${id}" aria-pressed="${this.#tool === id}"><i class="fa-solid ${icon}" inert></i> ${t(id)}</button>`;
    const kindOf = (all, kind) => `<div class="form-group"><label for="blt-kind">${t("kind")}</label><div class="form-fields"><select id="blt-kind" name="kind">${Object.keys(all).map((name) => `<option value="${name}" ${name === kind ? "selected" : ""}>${t(name)}</option>`).join("")}</select></div></div>`;
    const colourIs = (value, picked) => `<div class="form-group"><label for="blt-colour">${t("colour")}</label><div class="form-fields"><input type="color" id="blt-colour" name="colour" value="${value}">
          <button type="button" class="icon fa-solid fa-rotate-left" data-action="natural" data-tooltip="${t("natural")}" aria-label="${t("natural")}" ${picked ? "" : "disabled"}></button></div></div>`;
    let settings;
    if (what === "eye") settings = `<p class="hint">${t("eyeNewHint")}</p>`;
    else if (eye) {
      settings = `<div class="blt-tools">${tool("points", "fa-up-down-left-right")}${tool("strand", "fa-slash")}${tool("iris", "fa-circle-dot")}</div>
        ${slider("lid", 0.04, 0.4, 0.01, eye.lid)}${slider("often", 0.3, 3, 0.05, movement.often)}${slider("gleam", 0, 1, 0.05, movement.gleam)}
        <div class="blt-tools"><button type="button" data-action="shut" aria-pressed="${this.#shut}"><i class="fa-solid fa-eye-slash" inert></i> ${t("shut")}</button>${eye.strands.length ? `<button type="button" data-action="comb"><i class="fa-solid fa-trash" inert></i> ${t("comb")}</button>` : ""}</div>
        <p class="hint">${t({ strand: "strandHint", iris: "irisHint" }[this.#tool] ?? "eyeHint")}</p>`;
    } else if (ring) {
      settings = `${kindOf(RINGS, ring.kind)}${colourIs(ringColour(ring), ring.colour)}${slider("speed", 0.1, 4, 0.05, ring.speed)}${slider("back", 0, 1, 0.05, ring.back)}
        ${viewOf(ring) === null ? "" : `<label class="checkbox"><input type="checkbox" name="view" ${viewOf(ring) ? "checked" : ""}> ${t("view")}</label>`}
        ${guestOf(ring) === null ? "" : `<label class="checkbox"><input type="checkbox" name="${RINGS[ring.kind].guest}" ${guestOf(ring) ? "checked" : ""}> ${t(RINGS[ring.kind].guest)}</label>`}
        <p class="hint">${t("ringHint")}</p>`;
    } else if (fingers) {
      settings = `<div class="blt-tools">${tool("line", "fa-slash")}${tool("points", "fa-up-down-left-right")}</div>
        ${slider("intensity", 0, 3, 0.05, fingers.intensity)}${slider("speed", 0.5, 2, 0.05, fingers.speed)}${slider("often", 0.3, 3, 0.05, fingers.often)}
        <p class="hint">${t(this.#tool === "points" ? "fingerPointsHint" : "fingersHint")}</p>`;
    } else if (this.#idle) settings = `<p class="hint">${t("guardIdle")}</p>`;
    else if (area && isEffect(area)) {
      settings = `<div class="blt-tools">${tool("brush", "fa-paintbrush")}${tool("eraser", "fa-eraser")}<button type="button" data-action="fill" data-tooltip="${t("fillHint")}"><i class="fa-solid fa-fill-drip" inert></i> ${t("fill")}</button></div>
        ${slider("size", 10, 300, 2, this.#brush)}
        ${kindOf(KINDS, area.kind)}${colourIs(colourOf(area), area.colour)}
        ${slider("scale", 0.4, 2.5, 0.05, area.scale)}${slider("reach", 0.1, 2, 0.05, area.reach)}${slider("speed", 0.1, 3, 0.05, area.speed)}
        <label class="checkbox"><input type="checkbox" name="behind" ${area.behind ? "checked" : ""}> ${t("behind")}</label>
        <p class="hint">${t("effectHint")}</p>`;
    } else if (area && isLimb(area)) {
      settings = `<div class="blt-tools">${tool("brush", "fa-paintbrush")}${tool("eraser", "fa-eraser")}${tool("arrow", "fa-arrow-down-long")}</div>
        ${slider("size", 10, 300, 2, this.#brush)}${slider("intensity", 0, 3, 0.05, area.intensity)}${slider("speed", 0.25, 3, 0.05, area.speed)}
        <p class="hint">${t(`${area.kind}Hint`)}</p>`;
    } else if (area) {
      const free = what === "guard";
      if (free && this.#tool === "arrow") this.#tool = "brush";
      settings = `<div class="blt-tools">${tool("brush", "fa-paintbrush")}${tool("eraser", "fa-eraser")}${free ? "" : tool("arrow", "fa-arrow-down-long")}</div>
        ${slider("size", 10, 300, 2, this.#brush)}
        ${free ? "" : slider("reach", 2, 40, 1, area.reach) + slider("speed", 0.25, 3, 0.05, area.speed) + slider("gust", 0, 1, 0.05, area.gust ?? GUST)}
        <p class="hint">${t(free ? "guardHint" : this.#tool === "arrow" ? "arrowHint" : "areaHint")}</p>`;
    } else settings = `${slider("reach", 0, 20, 0.5, breath.rise)}${slider("speed", 0.25, 3, 0.05, breath.rate ?? 1)}<p class="hint">${t("breathHint")}</p>`;
    const panel = this.element.querySelector(".blt-panel"), { activeElement } = panel.ownerDocument;
    const focus = panel.contains(activeElement) && [...activeElement.attributes] // the keyboard goes on from where it was
      .filter(({ name }) => /^(name|data-(action|what|tool|kind|index))$/.test(name)).map(({ name, value }) => `[${name}="${value}"]`).join("");
    panel.innerHTML = `<ul class="blt-list">
        ${row("breath", "var(--color-text-secondary)", "fa-solid fa-lungs", t("breath"))}${body.join("")}${movement.fingers ? row("fingers", "var(--color-text-secondary)", "fa-solid fa-hand-pointer", t("fingers"), "fingers") : ""}${rows.join("")}
        ${row("guard", css(GUARD), "fa-solid fa-lock", t("guard"))}${eyes.map((_, i) => row(`eye${i}`, "var(--color-text-secondary)", "fa-solid fa-eye", `${t("eye")} ${i + 1}`, `eye${i}`)).join("")}${shown.join("")}${movement.ring ? row("ring", ringColour(movement.ring), `fa-solid ${RINGS[movement.ring.kind].icon}`, t("ring"), "ring") : ""}</ul>
      <div class="blt-buttons blt-add">${Object.keys(PARTS_OF_BODY).map((kind) => `<button type="button" data-action="add" data-kind="${kind}" ${limbs.length < LIMBS ? "" : "disabled"}><i class="fa-solid fa-plus" inert></i> ${t(kind)}</button>`).join("")}<button type="button" data-action="add" data-kind="fingers" ${movement.fingers ? "disabled" : ""}><i class="fa-solid fa-plus" inert></i> ${t("fingers")}</button>${["hair", "cloth"].map((kind) => `<button type="button" data-action="add" data-kind="${kind}" ${areas.length < AREAS ? "" : "disabled"}><i class="fa-solid fa-plus" inert></i> ${t(kind)}</button>`).join("")}<button type="button" data-action="add" data-kind="glow" ${effects.length < EFFECTS ? "" : "disabled"}><i class="fa-solid fa-plus" inert></i> ${t("effect")}</button><button type="button" data-action="add" data-kind="eye" ${eyes.length < EYES ? "" : "disabled"}><i class="fa-solid fa-plus" inert></i> ${t("eye")}</button><button type="button" data-action="add" data-kind="ring" ${movement.ring ? "disabled" : ""}><i class="fa-solid fa-plus" inert></i> ${t("ring")}</button></div>
      <hr>${settings}`;
    if (focus) (panel.querySelector(`${focus}:not(:disabled)`) ?? panel.querySelector(".active .blt-row"))?.focus({ preventScroll: true });
    this.element.querySelector("[data-action=undo]").disabled = !movement.canUndo;
  }

  #pick(what) {
    this.#drop(); // it belonged to what was chosen before
    this.#what = /^\d+$/.test(what) ? Number(what) : what;
    this.#tool = this.#eye ? "points" : what === "fingers" ? "line" : "brush";
    this.#shut = false;
    if (what.startsWith("eye")) this.#approach();
    if (this.#fingers?.parts.length) this.#lean();
    this.#colour();
    this.#panel();
  }

  #add(kind) {
    if (kind === "eye") return this.#pick("eye"); // it appears when its line is drawn
    this.movement.mark();
    if (kind === "fingers") {
      this.movement.newFingers();
      return this.#pick("fingers");
    }
    if (kind === "ring") {
      this.movement.addRing(this.scale);
      this.#fit();
      return this.#pick("ring");
    }
    const { areas, effects, limbs } = this.movement, added = this.movement.add(kind);
    this.#pick(isLimb(added) ? `lb${limbs.length - 1}` : isEffect(added) ? `fx${effects.length - 1}` : String(areas.length - 1));
  }

  #remove(index) {
    const { movement } = this, effect = index.startsWith("fx");
    movement.mark();
    if (index === "ring") {
      movement.ring = null;
      return this.#pick(movement.areas.length ? "0" : "breath");
    }
    if (index === "fingers") {
      movement.fingers = null;
      return this.#pick(movement.areas.length ? "0" : "breath");
    }
    if (index.startsWith("eye")) {
      movement.remove(movement.eyes[Number(index.slice(3))]);
      return this.#pick(movement.eyes.length ? "eye0" : "breath");
    }
    if (index.startsWith("lb")) {
      movement.remove(movement.limbs[Number(index.slice(2))]);
      return this.#pick(movement.limbs.length ? "lb0" : movement.areas.length ? "0" : "breath");
    }
    movement.remove(effect ? movement.effects[Number(index.slice(2))] : movement.areas[Number(index)]);
    const left = effect ? movement.effects : movement.areas;
    this.#pick(left.length ? effect ? "fx0" : "0" : "breath");
  }

  #undo() {
    const { movement } = this;
    this.#drag = null;
    movement.undo();
    if (!["breath", "eye"].includes(this.#what) && !this.#area && !this.#eye && !this.#ring && !this.#fingers) {
      return this.#pick(String(this.#what).startsWith("eye") && movement.eyes.length ? "eye0" : movement.areas.length ? "0" : "breath");
    }
    this.#colour();
    this.#panel();
  }

  #slide(input) {
    if (input.name === "show") { this.#show = input.checked; return; }
    const { movement } = this, area = this.#area;
    if (!["range", "color", "checkbox", "select-one"].includes(input.type)) return;
    const value = input.type === "range" ? Number(input.value) : input.type === "checkbox" ? input.checked : input.value;
    if (input.name === "size") { this.#brush = value; return; }
    if (!this.#sliding) {
      this.#sliding = true;
      movement.mark();
      this.element.querySelector("[data-action=undo]").disabled = false;
    }
    if (this.#fingers) this.#fingers[input.name] = value;
    else if (["often", "gleam"].includes(input.name)) movement[input.name] = value;
    else if (input.name === "lid") movement.liftLid(this.#eye, value);
    else if (this.#ring) this.#ring[input.name] = value;
    else if (area) {
      area[input.name] = value;
      // The soft edge of hair and cloth depends on the strength, the reach of an effect on everything but its strength and colour
      if (isEffect(area) ? ["kind", "scale", "behind"].includes(input.name) : input.name === "reach") area.dirty = true;
      if (["kind", "colour"].includes(input.name)) this.#colour();
    } else if (input.name === "speed") movement.breath.rate = value;
    else Object.assign(movement.breath, { rise: value, wide: value * 0.55 });
  }

  async #save() {
    this.#drop();
    const buttons = this.element.querySelectorAll("footer button");
    for (const button of buttons) button.disabled = true;
    try {
      const src = await save(this.place, this.picture, this.movement.toJSON());
      if (await this.apply(src, this.place.saved?.from) !== false) ui.notifications.info(t("saved"));
    } catch (error) {
      console.error("burn-animated-token |", error);
      ui.notifications.error(t("cannotSave", { reason: error.message }));
      for (const button of buttons) button.disabled = false;
      this.#pick("breath");
      return this;
    }
    return this.close({ force: true });
  }

  /* ---- Picture ---- */

  #resize() {
    const { clientWidth: w, clientHeight: h } = this.stage, k = window.devicePixelRatio;
    if (!w || !h) return;
    this.renderer.resize(w, h);
    this.overlay.width = Math.round(w * k);
    this.overlay.height = Math.round(h * k);
    if (this.#centred) this.#fit();
  }

  /** The figure and its ring in the middle of the window, as large as they fit. */
  #fit() {
    this.#centred = true;
    const { figure, ring, size } = this.movement, r = ring ? edges(ring)[1] : 0;
    const [left, top, right, bottom] = figure.map((v, i) => !ring ? v : i < 2 ? Math.max(0, Math.min(v, ring.at[i] - r)) : Math.min(size[i - 2], Math.max(v, ring.at[i - 2] + r))), { clientWidth: w, clientHeight: h } = this.stage;
    const scale = Math.min(w / (right - left), h / (bottom - top)) * 0.9;
    this.#view = { scale, x: w / 2 - (left + right) / 2 * scale, y: h / 2 - (top + bottom) / 2 * scale };
  }

  /** Eyes are small: bring the chosen one close, or the upper part of the figure if there is none yet. */
  #approach() {
    const [left, top, right, bottom] = this.movement.figure, { clientWidth: w, clientHeight: h } = this.stage;
    const eye = this.#eye ?? this.movement.eyes[0];
    if (eye) {
      const { from, w: wide } = frame(eye), [x, y] = from(0.5, 0), scale = Math.min(8, this.#eye ? w / wide / 5 : Math.min(w, h) / (wide * 16)); // the far eye is narrow, the near one must still be in sight
      this.#view = { scale, x: w / 2 - x * scale, y: h / 2 - y * scale };
    } else { // the head may be at any side, so the whole width stays in sight
      const scale = Math.min(w / (right - left), h / ((bottom - top) * 0.6)) * 0.9;
      if (this.#view.scale >= scale * 0.99) return; // the user is there already
      this.#view = { scale, x: w / 2 - (left + right) / 2 * scale, y: h * 0.05 - top * scale };
    }
    this.#centred = false;
  }

  /** Hands are small too. */
  #lean() {
    const points = this.#fingers.parts.flatMap(({ root, bend, tip }) => [root, bend, tip]), { clientWidth: w, clientHeight: h } = this.stage;
    const [[left, right], [top, bottom]] = [0, 1].map((n) => points.map((p) => p[n])).map((all) => [Math.min(...all), Math.max(...all)]);
    const scale = Math.min(8, Math.min(w, h) / (Math.max(right - left, bottom - top, 20) * 2.5));
    this.#view = { scale, x: w / 2 - (left + right) / 2 * scale, y: h / 2 - (top + bottom) / 2 * scale };
    this.#centred = false;
  }

  #zoom(event) {
    event.preventDefault();
    this.#centred = false;
    const view = this.#view, scale = Math.min(16, Math.max(0.05, view.scale * Math.exp(-event.deltaY / 500))), k = scale / view.scale;
    this.#view = { scale, x: event.offsetX - (event.offsetX - view.x) * k, y: event.offsetY - (event.offsetY - view.y) * k };
  }

  #at(event) { return [(event.offsetX - this.#view.x) / this.#view.scale, (event.offsetY - this.#view.y) / this.#view.scale]; }

  #down(event) {
    const id = event.pointerId, flipped = event.button === 5; // the back end of a pen
    if (this.#drag || (this.#idle && (!event.button || flipped))) return;
    this.overlay.setPointerCapture(id);
    const at = this.#at(event), { movement } = this, area = this.#area;
    if (event.button && !flipped) { this.#centred = false; this.#drag = { id, pan: [event.offsetX - this.#view.x, event.offsetY - this.#view.y] }; return; }
    if (this.#what === "eye") { this.#drag = { id, line: [at, at] }; return; }
    if (this.#eye) return this.#touch(id, at);
    if (this.#fingers) {
      if (this.#tool !== "points") { this.#drag = { id, finger: [at] }; return; }
      const [part, joint, away] = this.#fingers.parts.flatMap((one) => ["root", "bend", "tip"].map((key) => [one, key, Math.hypot(one[key][0] - at[0], one[key][1] - at[1])])).sort((a, b) => a[2] - b[2])[0] ?? [];
      if (away < 14 / this.#view.scale) this.#drag = { id, start: at, joint, which: this.#fingers.parts.indexOf(part) };
      return;
    }
    if (this.#ring) {
      const { at: [x, y] } = this.#ring, outer = edges(this.#ring)[1], away = Math.hypot(at[0] - x, at[1] - y), edge = Math.abs(away - outer) < 14 / this.#view.scale;
      if (!edge && away > outer) return;
      movement.mark();
      this.#drag = { id, hoop: edge ? "size" : "at", by: edge ? outer - away : [at[0] - x, at[1] - y] };
      return;
    }
    if (!area) {
      const { cx, chest, belt, spread = [200, 110] } = movement.breath, near = 14 / this.#view.scale;
      const away = Math.hypot(at[0] - cx, at[1] - chest);
      const handle = Math.abs(away - spread[0]) < near ? "size" : Math.abs(at[1] - belt) < near ? "belt" : away < spread[0] ? "chest" : null;
      if (!handle) return;
      movement.mark();
      this.#drag = { id, handle, by: [at[0] - cx, at[1] - chest] };
      return;
    }
    movement.mark();
    if (this.#tool === "arrow" && !flipped) {
      this.#drag = { id, arrow: true };
      Object.assign(area, { root: at.map(Math.round), tip: at.map(Math.round), auto: false });
    } else {
      const erase = flipped || this.#tool === "eraser";
      this.#drag = { id, last: at, erase };
      movement.dab(area, ...at, this.#brush / 2, erase);
    }
  }

  /** Take a point of the eye, the whole eye, or start a line along a lock of hair over it. */
  #touch(id, at) {
    const eye = this.#eye, points = ["inner", "outer", "top", "bottom"];
    if (this.#tool === "iris") {
      this.#drag = { id, iris: at };
      return;
    }
    if (this.#tool === "strand") {
      if (eye.strands.length < STRANDS) this.#drag = { id, strand: [at] };
      else ui.notifications.warn(t("strandMany", { count: STRANDS }));
      return;
    }
    const [key, away] = points.map((name) => [name, Math.hypot(eye[name][0] - at[0], eye[name][1] - at[1])]).sort((a, b) => a[1] - b[1])[0];
    const [s, h] = frame(eye).to(at), whole = s > 0 && s < 1 && Math.abs(h) < 0.5;
    if (away > 14 / this.#view.scale && !whole) return;
    this.#drag = { id, start: at, was: Object.fromEntries(points.map((name) => [name, eye[name]])), point: away > 14 / this.#view.scale ? null : key };
  }

  /** The drag is cut short. The eye stays where it is and has to be studied anew. */
  #drop() {
    if (this.#drag?.moved && !this.#drag.iris && this.#eye) this.#eye.study = null;
    if (this.#drag?.joint && this.#fingers) this.#fingers.found = null;
    this.#drag = null;
  }

  /** The line is finished: it becomes an eye, a lock or a finger. */
  #finish({ line, strand, finger, joint, iris, moved }) {
    const { movement } = this, long = (p) => p.slice(1).reduce((sum, q, i) => sum + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
    if (line && long(line) >= 8) {
      movement.mark();
      movement.addEye(...line);
      this.#pick(`eye${movement.eyes.length - 1}`);
    } else if (strand && long(strand) >= 4) {
      movement.mark();
      const step = Math.ceil(strand.length / 40); // a line needs no more points than that
      const kept = strand.filter((_, i) => i % step === 0 || i === strand.length - 1).map((p) => p.map((v) => Math.round(v * 10) / 10));
      Object.assign(this.#eye, { strands: [...this.#eye.strands, kept], study: null });
    } else if (finger && long(finger) >= 12 && movement.isFinger(finger)) {
      if (!movement.canAddFinger(finger)) return ui.notifications.warn(t("fingersMany", { count: FINGERS }));
      movement.mark();
      movement.addFinger(finger);
    } else if (joint && moved && this.#fingers) this.#fingers.found = null;
    else if (moved && !iris && this.#eye) this.#eye.study = null;
  }

  #move(event) {
    const drag = this.#drag, { movement } = this;
    if (drag && event.pointerId !== drag.id) return; // another finger
    const at = this.#pointer = this.#at(event);
    if (!drag) return;
    if (drag.iris) {
      if (!drag.moved) movement.mark();
      drag.moved = true;
      return movement.drawIris(this.#eye, drag.iris, at);
    }
    if (drag.start && !drag.moved) { // a click changes nothing
      if (at.every((v, i) => v === drag.start[i])) return;
      drag.moved = true;
      movement.mark();
    }
    if (drag.pan) { this.#view.x = event.offsetX - drag.pan[0]; this.#view.y = event.offsetY - drag.pan[1]; }
    else if (drag.handle) this.#breathe(drag, at);
    else if (drag.hoop) this.#bend(drag, at);
    else if (drag.line) drag.line[1] = at;
    else if (drag.strand) drag.strand.push(at);
    else if (drag.finger) drag.finger.push(at);
    else if (drag.joint) movement.moveFinger(this.#fingers.parts[drag.which], drag.joint, at);
    else if (drag.point) movement.moveEye(this.#eye, drag.point, at, drag.was);
    else if (drag.was) for (const [key, from] of Object.entries(drag.was)) this.#eye[key] = from.map((v, i) => Math.round((v + at[i] - drag.start[i]) * 10) / 10);
    else if (drag.arrow) this.#area.tip = at.map(Math.round);
    else {
      const [x, y] = drag.last, far = Math.hypot(at[0] - x, at[1] - y), steps = Math.ceil(far / Math.max(4, this.#brush / 8));
      for (let i = 1; i <= steps; i++) movement.dab(this.#area, x + (at[0] - x) * i / steps, y + (at[1] - y) * i / steps, this.#brush / 2, drag.erase);
      drag.last = at;
    }
  }

  /** Move the ring or make it larger. It sticks to the middle of the picture, where Foundry has its own. */
  #bend({ hoop, by }, at) {
    const { ring, size } = this.movement;
    if (hoop === "size") {
      const [, outer] = edges({ size: 1 }), r = Math.hypot(at[0] - ring.at[0], at[1] - ring.at[1]) + by;
      ring.size = Math.round(Math.min(Math.max(...size), Math.max(Math.max(...size) / 10, r / outer)));
    } else ring.at = at.map((v, i) => Math.min(size[i], Math.max(0, Math.round(v - by[i])))).map((v, i) => Math.abs(v - size[i] / 2) < 8 / this.#view.scale ? size[i] / 2 : v);
  }

  #breathe({ handle, by }, at) {
    const { breath } = this.movement, gap = 60;
    if (handle === "belt") breath.belt = Math.max(at[1], breath.chest + gap);
    else if (handle === "chest") {
      const y = Math.min(at[1] - by[1], breath.belt - gap);
      breath.top += y - breath.chest;
      breath.chest = y;
      breath.cx = at[0] - by[0];
    } else {
      const k = Math.max(40, Math.hypot(at[0] - breath.cx, at[1] - breath.chest)) / 200;
      breath.spread = [200 * k, 110 * k];
      breath.top = breath.chest - 130 * k;
    }
  }

  /** The paint itself, as the user sees it over the picture. */
  #colour() {
    const { width, height, areas, effects, limbs, guard } = this.movement, context = this.tint.getContext("2d"), image = context.createImageData(width, height);
    const layers = [...areas.map((a, i) => [a, COLOURS[i]]), [guard, GUARD], ...isLimb(this.#area ?? {}) ? limbs.map((limb, i) => [limb, BODY[i]]) : [], ...effects.filter((effect) => effect === this.#area).map((effect) => [effect, rgb(colourOf(effect))])];
    for (const [area, colour] of layers) {
      const strength = isEffect(area) ? 0.35 : area === this.#area ? 0.5 : 0.25;
      for (let i = 0; i < area.raw.length; i++) {
        if (area.raw[i]) image.data.set([...colour, area.raw[i] * strength], i * 4);
      }
    }
    context.putImageData(image, 0, 0);
  }

  #loop = () => {
    this.#frame = requestAnimationFrame(this.#loop);
    const { movement, art } = this;
    if (movement.bake()) this.#colour();
    art.data.breath = movement.breath;
    art.data.paint.parts = movement.areas;
    if (art.data.effects) art.data.effects.parts = movement.effects;
    if (art.data.limbs) art.data.limbs.parts = movement.limbs;
    if (art.data.blink) Object.assign(art.data.blink, { parts: movement.eyes, rate: movement.often, gleam: movement.gleam });
    art.data.ring = movement.ring;
    if (art.data.fingers) Object.assign(art.data.fingers, movement.fingers?.parts.length ? this.#hand() : { parts: [] });
    if (!this.#building && this.#missing()) this.#build().catch((error) => this.#refused(error));
    art.tune();
    // Points can only be set on an eye that stands still
    const eyes = String(this.#what).startsWith("eye"), busy = this.#what === "eye" || this.#drag?.was || this.#drag?.strand;
    const hand = !!this.#fingers, drums = hand && !this.#drag?.finger && !this.#drag?.joint;
    art.draw(null, this.texture, performance.now() / 1000, this.#view, { calm: eyes || hand, drums, shut: busy ? 0 : this.#shut ? 1 : null });
    this.#overlay();
  };

  #overlay() {
    const { pen, movement } = this, view = this.#view, k = window.devicePixelRatio, area = this.#area;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, this.overlay.width, this.overlay.height);
    pen.setTransform(k * view.scale, 0, 0, k * view.scale, k * view.x, k * view.y);
    if (this.#show) pen.drawImage(this.tint, 0, 0, ...movement.size);
    const line = (draw) => { // light on dark, to be seen on any picture
      for (const [width, colour] of [[4, "rgb(0 0 0 / 60%)"], [2, "white"]]) {
        pen.lineWidth = width / view.scale;
        pen.strokeStyle = colour;
        pen.beginPath();
        draw();
        pen.stroke();
      }
    };
    const ring = (x, y, r) => { pen.moveTo(x + r, y); pen.arc(x, y, r, 0, 2 * Math.PI); };
    if (this.#what === "eye") {
      const ends = this.#drag?.line;
      if (ends) line(() => { pen.moveTo(...ends[0]); pen.lineTo(...ends[1]); for (const end of ends) ring(...end, 4 / view.scale); });
      return;
    }
    if (this.#eye) {
      if (this.#show) this.#outline(this.#eye, line, ring);
      return;
    }
    if (this.#fingers) {
      const drawn = this.#drag?.finger, r = 5 / view.scale;
      if (this.#show && (this.#pointer || this.#drag)) line(() => { // nothing lies over the picture when the pointer is away
        for (const { root, bend, tip } of this.#fingers.parts) {
          pen.moveTo(...root); pen.lineTo(...bend); pen.lineTo(...tip);
          for (const p of this.#tool === "points" ? [root, bend, tip] : [root]) ring(...p, r);
        }
        drawn?.forEach((p, i) => pen[i ? "lineTo" : "moveTo"](...p));
      });
      return;
    }
    if (this.#ring) {
      const { at } = this.#ring, [, r] = edges(this.#ring), near = this.#pointer && Math.hypot(this.#pointer[0] - at[0], this.#pointer[1] - at[1]) < r + 14 / view.scale;
      if (near) line(() => ring(...at, r)); // the rest of the time nothing lies over the picture
      return;
    }
    if (!area) {
      const { cx, chest, belt, spread = [200, 110] } = movement.breath;
      line(() => { ring(cx, chest, spread[0]); pen.moveTo(cx - spread[0] * 1.5, belt); pen.lineTo(cx + spread[0] * 1.5, belt); });
      return;
    }
    if (area !== movement.guard && !isEffect(area) && (!area.auto || !movement.empty(area))) {
      const [[x, y], [a, b]] = [area.root, area.tip], turn = Math.atan2(b - y, a - x), head = 14 / view.scale;
      line(() => {
        ring(x, y, 5 / view.scale);
        pen.moveTo(x, y); pen.lineTo(a, b);
        for (const side of [-0.45, 0.45]) { pen.moveTo(a, b); pen.lineTo(a - head * Math.cos(turn + side), b - head * Math.sin(turn + side)); }
      });
    }
    if (this.#pointer && this.#tool !== "arrow" && !this.#drag?.pan) line(() => ring(...this.#pointer, this.#brush / 2));
  }

  /** The eye as the module understands it: its corners, lids and locks of hair. */
  #outline(eye, line, ring) {
    const { pen } = this, f = frame(eye), r = 5 / this.#view.scale, arch = (s, top) => 1 - (s < top ? (top - s) / top : (s - top) / (1 - top)) ** 2;
    const strands = [...eye.strands, ...this.#drag?.strand ? [this.#drag.strand] : []];
    line(() => {
      if (!this.#shut || this.#drag) for (const [h, top] of [[f.hu, f.su], [f.hl, f.sl]]) {
        for (let i = 0; i <= 24; i++) pen[i ? "lineTo" : "moveTo"](...f.from(i / 24, h * arch(i / 24, top)));
      }
      if (this.#tool === "iris") { if (eye.iris) ring(...f.from(eye.iris[0], eye.iris[1]), eye.iris[2] * f.w); }
      else if (this.#tool === "points") for (const p of [eye.inner, eye.outer, f.from(f.su, f.hu), f.from(f.sl, f.hl)]) ring(...p, r);
      else for (const strand of strands) strand.forEach((p, i) => pen[i ? "lineTo" : "moveTo"](...p));
    });
  }
}
