import { Editor } from "./editor.mjs";
import { FIELDS, VIDEO, bare, follow, followBack, inferred, look } from "./figures.mjs";
import { exists, plain } from "./files.mjs";

const fieldOf = (app, name) => app.element?.querySelector(`[name="${name}"]`);

/** The document as it is now, or nothing if it has been deleted. Foundry forgets those from compendiums after a while. */
async function current(document) {
  if (document.pack && !document.isEmbedded) return game.packs.get(document.pack)?.getDocument(document.id);
  return document.collection?.has(document.id) ? document : null;
}

/**
 * Shows the new picture in the settings that are open. They are not redrawn: something else in them may not be saved yet.
 * @param {string[]} [pictures]  Only these give way to it: the user may have just picked another one there
 */
function show(uuid, prototype, changes, pictures) {
  const known = pictures && new Set(["", ...pictures.filter(Boolean).map(bare)]);
  for (const app of foundry.applications.instances.values()) {
    const shown = prototype ? app.options.prototype?.parent : app.options.prototype ? null : app.document;
    if (shown?.uuid !== uuid) continue;
    for (const [name, src] of Object.entries(changes)) {
      const input = fieldOf(app, name);
      if (!input || (known && !known.has(bare(input.value)))) continue;
      input.value = src;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
}

/** Tokens of this actor on one scene. @returns {Promise<TokenDocument[]>}  Those with another still picture */
async function bringScene(scene, actor, pictures, live, which) {
  const mine = scene.tokens.filter((token) => token.actorId === actor.id && which(token) && token.canUserModify(game.user, "update"));
  const { updates, others } = follow(mine, pictures, live);
  if (updates.length) {
    await scene.updateEmbeddedDocuments("Token", updates, { render: false });
    for (const { _id, ...changes } of updates) show(scene.tokens.get(_id)?.uuid, false, changes, pictures);
  }
  return others;
}

/** The same character elsewhere: its linked tokens on every scene. Tokens that are not linked live on their own. */
async function bringLinked(actor, pictures, live) {
  for (const scene of game.scenes) {
    await bringScene(scene, actor, pictures, live, (token) => token.actorLink).catch((error) => console.warn(`burn-animated-token | The tokens on "${scene.name}" stay as they were:`, error));
  }
}

/**
 * After the prototype: the tokens of this actor on the scene that is open now, and the character on the other ones.
 * @param {string} before  What the prototype looked like: if it has been given a new picture, its tokens before the user's eyes take it too
 */
async function bringAlong(actor, pictures, live, before) {
  if (actor.pack || actor.isToken) return;
  const others = canvas.scene ? await bringScene(canvas.scene, actor, [...pictures, before], live, () => true) : [];
  await bringLinked(actor, pictures, live);
  if (others.length) ui.notifications.info(game.i18n.format("BLT.Editor.otherLook", { name: actor.name }));
}

/** After a token: the prototype, or the next token placed from it, on another scene for one, would be still. */
async function bringBack(token, pictures, live) {
  const actor = token.baseActor;
  if (!actor || token.pack) return;
  const changes = actor.canUserModify(game.user, "update") ? followBack(actor.prototypeToken, pictures, live) : null;
  if (changes) {
    await actor.prototypeToken.update(changes, { render: false });
    show(actor.uuid, true, changes, pictures);
  }
  if (token.actorLink) await bringLinked(actor, pictures, live);
}

/** "Bring to Life" under the picture of a token, both on the scene and in the prototype. */
export function addButton(app, form, refresh) {
  if (!game.user.can("FILES_UPLOAD") || !game.user.can("FILES_BROWSE") || form.querySelector(".blt-open")) return;
  const group = form.querySelector('[name="texture.src"]')?.closest(".form-group");
  if (!group) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "blt-open";
  button.innerHTML = '<i class="fa-solid fa-paintbrush" inert></i> ';
  button.append(game.i18n.localize("BLT.Editor.open"));
  group.after(button);
  button.addEventListener("click", async () => {
    const value = (name) => fieldOf(app, name)?.value;
    const picture = value("texture.src"), ring = fieldOf(app, "ring.enabled")?.checked, own = value("ring.subject.texture");
    const found = ring && !own ? inferred(picture) : null, missing = !!found && !(await exists(found));
    const src = (ring && own) || (!missing && found) || picture;
    if (!src || src.includes("*") || VIDEO.test(src.split("?")[0])) return ui.notifications.warn(game.i18n.localize("BLT.Editor.onlyPictures"));
    const names = FIELDS.filter((name) => value(name) === src);
    if (missing || !names.length) names.push("ring.subject.texture"); // Foundry looked for the subject itself
    const { prototype } = app.options, owner = prototype ? prototype.parent : app.document;
    const token = prototype ? prototype.parent.prototypeToken : app.document, scale = ring ? token.ring.subject.scale : Math.abs(token.texture.scaleX), before = look(token._source);
    Editor.open(src, scale, async (live, from) => {
      const now = await current(owner);
      if (!now) {
        ui.notifications.warn(game.i18n.format("BLT.Editor.noToken", { src: plain(live) }));
        return false;
      }
      const changes = Object.fromEntries(names.map((name) => [name, live]));
      // Without redrawing the window: the user may have changed something else in it and not saved yet
      await (prototype ? now.prototypeToken : now).update(changes, { render: false });
      show(owner.uuid, !!prototype, changes); // it may have been closed and opened again
      await (prototype ? bringAlong : bringBack)(now, [src, from, missing && found], live, before).catch((error) => console.warn("burn-animated-token | The other tokens of this character stay as they were:", error)); // this one is saved already
      refresh(live);
    });
  });
}
