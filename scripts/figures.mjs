import { LIVE, plain } from "./files.mjs";

export const VIDEO = /\.(webm|mp4|m4v|ogv)$/i;
export const FIELDS = ["texture.src", "ring.subject.texture"];

export const bare = (src) => plain((src ?? "").split("?")[0]);

/** The picture inside the ring when its field is empty, the way Foundry looks for it. */
export function inferred(src) {
  const found = Object.entries(CONFIG.Token.ring.subjectPaths).find(([prefix]) => src?.startsWith(prefix));
  return found ? src.replace(...found) : null;
}

/** The picture that players see, by the saved data of a token: with a ring it is the subject, its own or the one Foundry finds. */
export function look({ texture, ring }) {
  return (ring?.enabled && (ring.subject?.texture || inferred(texture.src))) || texture.src;
}

/**
 * Tokens already placed on a scene do not follow the prototype, so they are brought to life together with it.
 * Those that were given another picture on purpose keep it.
 * @param {TokenDocument[]} tokens  Tokens of one actor
 * @param {string[]} pictures       What the character looked like before, in any of its forms
 * @param {string} live             The live picture
 * @returns {{updates: object[], others: TokenDocument[]}}  `others` have a still picture that is not the prototype's
 */
export function follow(tokens, pictures, live) {
  const known = new Set(pictures.filter(Boolean).map(bare)), updates = [], others = [];
  for (const token of tokens) {
    const own = token._source, shown = look(own); // Foundry fills in the empty fields of the token itself
    if (bare(shown) === bare(live)) continue;
    if (!known.has(bare(shown))) {
      if (!LIVE.test(shown ?? "") && !VIDEO.test(bare(shown))) others.push(token);
      continue;
    }
    updates.push({ _id: token.id, ...enliven(own, known, live) });
  }
  return { updates, others };
}

/** The same for the prototype of an actor. @returns {object|null}  Nothing if it has another picture or is alive already */
export function followBack(prototype, pictures, live) {
  const known = new Set(pictures.filter(Boolean).map(bare)), own = prototype._source, shown = bare(look(own));
  return shown === bare(live) || !known.has(shown) ? null : enliven(own, known, live);
}

function enliven(own, known, live) {
  const names = FIELDS.filter((name) => known.has(bare(foundry.utils.getProperty(own, name))));
  // Foundry looks for the subject by itself, and it would look for one of the live picture too
  if (own.ring?.enabled && !own.ring.subject?.texture && inferred(own.texture.src)) names.push("ring.subject.texture");
  return Object.fromEntries(names.map((name) => [name, live]));
}
