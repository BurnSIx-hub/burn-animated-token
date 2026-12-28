import { Editor } from "./editor.mjs";
import { exists, plain } from "./files.mjs";

const VIDEO = /\.(webm|mp4|m4v|ogv)$/i;
const FIELDS = ["texture.src", "ring.subject.texture"];

const fieldOf = (app, name) => app.element?.querySelector(`[name="${name}"]`);

/** The document as it is now, or nothing if it has been deleted. Foundry forgets those from compendiums after a while. */
async function current(document) {
  if (document.pack && !document.isEmbedded) return game.packs.get(document.pack)?.getDocument(document.id);
  return document.collection?.has(document.id) ? document : null;
}

/** The picture inside the ring when its field is empty, the way Foundry looks for it. */
function inferred(src) {
  const found = Object.entries(CONFIG.Token.ring.subjectPaths).find(([prefix]) => src?.startsWith(prefix));
  return found ? src.replace(...found) : null;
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
    const token = prototype ? prototype.parent.prototypeToken : app.document, scale = ring ? token.ring.subject.scale : Math.abs(token.texture.scaleX);
    Editor.open(src, scale, async (live) => {
      const now = await current(owner);
      if (!now) {
        ui.notifications.warn(game.i18n.format("BLT.Editor.noToken", { src: plain(live) }));
        return false;
      }
      // Without redrawing the window: the user may have changed something else in it and not saved yet
      await (prototype ? now.prototypeToken : now).update(Object.fromEntries(names.map((name) => [name, live])), { render: false });
      for (const other of foundry.applications.instances.values()) { // it may have been closed and opened again
        const shown = prototype ? other.options.prototype?.parent : other.document;
        if (shown?.uuid !== owner.uuid) continue;
        for (const name of names) {
          const input = fieldOf(other, name);
          if (!input) continue;
          input.value = live;
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
      refresh(live);
    });
  });
}
