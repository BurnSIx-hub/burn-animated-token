import { LiveArt } from "./art.mjs";
import { SIDE } from "./movement.mjs";

export const LIVE = /\.live\.webp(?=$|\?)/i;
const SPARE = "animated-tokens"; // for pictures whose own folder is not ours to write to
const FOREIGN = /^([a-z]+:|\/|(icons|ui|modules|systems|sounds|fonts|cursors|canvas|docs|tours|nue)\/)/i;

const picker = () => foundry.applications.apps.FilePicker.implementation;
export const plain = (path) => { try { return decodeURIComponent(path); } catch { return path; } };

/** Always asks the server: the user may have replaced the file under the same name. */
async function read(src) {
  const response = await fetch(/^([a-z]+:|\/)/i.test(src) ? src : foundry.utils.getRoute(src), { cache: "no-cache" });
  return response.ok ? response.blob() : null;
}

export const exists = async (src) => !!(await read(src));

async function need(src) {
  const blob = await read(src);
  if (!blob) throw new Error(plain(src));
  return blob;
}

/** A picture as a canvas no larger than the movement needs. */
export async function readPicture(src) {
  const image = new Image(), url = URL.createObjectURL(await need(src));
  try {
    await new Promise((done, fail) => { // not decode(): it refuses some SVG
      image.onload = done;
      image.onerror = () => fail(new Error(plain(src)));
      image.src = url;
    });
    const [w, h] = [image.naturalWidth || SIDE, image.naturalHeight || SIDE], k = Math.min(1, SIDE / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally { URL.revokeObjectURL(url); }
}

/** Tells one version of a picture from another. Not crypto.subtle: it does not work over plain http. */
async function fingerprint(src) {
  const bytes = new Uint8Array(await (await need(src)).arrayBuffer());
  let hash = 0x811c9dc5;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 0x01000193);
  return `${bytes.length}-${(hash >>> 0).toString(36)}`;
}

/** Movement saved earlier. A damaged file is as good as none, but one from a newer version must not be overwritten. */
async function readMovement(path) {
  const text = await (await read(path))?.text();
  if (!text) return null;
  let data;
  try { data = JSON.parse(text); } catch { /* checked below */ }
  if (data?.format > LiveArt.FORMAT) throw new Error(game.i18n.localize("BLT.Editor.newer"));
  if (data?.format === LiveArt.FORMAT && LiveArt.sound(data)) return data;
  console.warn(`burn-animated-token | ${plain(path)} is damaged and will not be used`);
  return null;
}

/**
 * A way to look for files in a folder: name => path or null.
 * If the folder cannot be read, that must not look like an empty one, or its files would be overwritten.
 */
async function finder(folder) {
  try {
    const { files } = await picker().browse("data", folder);
    return (name) => files.find((f) => plain(f).split("/").pop().toLowerCase() === name.toLowerCase()) ?? null;
  } catch (error) {
    if (folder !== SPARE) throw error;
    const { dirs } = await picker().browse("data", "");
    if (dirs.some((dir) => plain(dir) === SPARE)) throw error;
    // Not made yet, or hidden from this player by the GM: ask for every file by its name
    return async (name) => {
      const path = `${SPARE}/${encodeURIComponent(name)}`;
      return await exists(path) ? path : null;
    };
  }
}

/** The picture a movement was made for, if it has been replaced since. */
async function replaced({ from, print }) {
  if (!from || !print) return null;
  const src = /^[a-z]+:/i.test(from) ? from : from.split("/").map(encodeURIComponent).join("/");
  const now = await fingerprint(src).catch(() => print); // gone: the live copy is all there is
  return now === print ? null : src;
}

/**
 * Where the live copy of a picture is or will be.
 * @returns {Promise<{src: string, folder: string, name: string, saved: object|null, ready: string|null, print?: string, changed?: boolean}>}
 *   `src` is the picture itself, `saved` is the movement made earlier, `ready` the path of the live picture if there is one,
 *   `changed` tells that the picture is not the one the movement was made for
 */
export async function locate(src) {
  const path = plain(src.split("?")[0]), cut = path.lastIndexOf("/"), file = path.slice(cut + 1);
  const live = LIVE.test(path), foreign = FOREIGN.test(path), here = path.slice(0, Math.max(cut, 0));
  const base = live ? file.replace(LIVE, "") : file.replace(/\.[^.]+$/, "");
  let saved = live ? await readMovement(src.replace(LIVE, ".live.json")) : null, changed = false;
  const fresh = saved && await replaced(saved);
  if (fresh) return locate(fresh);
  if (live && !foreign) return { src, folder: here, name: base, saved, ready: src };
  const folder = foreign ? SPARE : here, find = await finder(folder), print = await fingerprint(src);
  for (let n = 1; ; n++) {
    const name = n > 1 ? `${base}-${n}` : base, json = await find(`${name}.live.json`), ready = await find(`${name}.live.webp`);
    if (!json && !ready) return { src, folder, name, saved, ready: null, print, changed };
    const found = json && ready ? await readMovement(json) : null;
    if (found?.from !== path) continue;
    if (!found.print || found.print === print) return { src, folder, name, saved: found, ready };
    saved = found; // the picture has been replaced since: go on from this movement in a new pair of files
    changed = true;
  }
}

async function upload(folder, name, blob) {
  const answer = await picker().upload("data", folder, new File([blob], name, { type: blob.type }), {}, { notify: false });
  if (!answer?.path) throw new Error(`${folder}/${name}: upload failed`);
  return answer.path;
}

/** Write both files. @returns {Promise<string>} Path of the live picture */
export async function save({ src, folder, name, ready, print }, picture, data) {
  if (!ready) {
    if (folder === SPARE) await picker().createDirectory("data", SPARE).catch(() => {}); // it may exist already
    const blob = await new Promise((done) => picture.toBlob(done, "image/webp", 0.95));
    if (blob?.type !== "image/webp") throw new Error(game.i18n.localize("BLT.Editor.noWebp"));
    ready = await upload(folder, `${name}.live.webp`, blob);
    data = { ...data, from: plain(src.split("?")[0]), print };
  }
  await upload(folder, `${name}.live.json`, new Blob([JSON.stringify(data)], { type: "application/json" }));
  return ready;
}
