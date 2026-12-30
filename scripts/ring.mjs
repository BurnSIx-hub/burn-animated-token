/** A living ring behind the token, drawn in place of the one Foundry has. */

import { ABYSS } from "./abyss.mjs";
import { BANDS } from "./bands.mjs";
import { BONES } from "./bones.mjs";
import { CORAL, FANS } from "./coral.mjs";
import { DRAGON } from "./dragon.mjs";
import { GLASS } from "./glass.mjs";
import { FOREST } from "./forest.mjs";
import { RUNES } from "./runes.mjs";
import { WINGS } from "./wings.mjs";
import { ROSES } from "./roses.mjs";
import { MASKS } from "./masks.mjs";
import { GATE } from "./gate.mjs";

export const TURN = 48; // seconds a ring of ordinary speed takes to come back to where it began
const OUTER = 0.8, INNER = 0.655; // edges of the ring, shares of half the frame of a token
const SPAN = 0.9, TEXELS = 1536; // half of what its picture shows, and how many pixels wide that is

/** `colour` is only shown to the user: until they pick one, a ring has several of its own. What is `drawn` has no picture of its own.
 * An `uneven` one reaches farther in than the ring of Foundry, by which tokens are cut. A `tall` one has large things there, which must not be chipped beside an arm.
 * A `guest` lives on the ring only while the user wants it: the setting has the same name, and without one it is there.
 * One with a `view` can have a whole scene behind the figure: beside a small token it is too much, so it is there only when the user asks for it. */
export const RINGS = {
  dawn: { colour: "#f08c78", icon: "fa-sun" },
  gems: { colour: "#8a7be0", icon: "fa-gem" },
  shards: { colour: "#ffc28e", icon: "fa-ring", map: true },
  embers: { colour: "#ff7a1f", icon: "fa-volcano", map: true },
  ice: { colour: "#9fd8f0", icon: "fa-snowflake", map: true },
  vine: { colour: "#7fae4a", icon: "fa-leaf", map: true },
  chains: { colour: "#a9b0ba", icon: "fa-link", map: true },
  water: { colour: "#4fc3d4", icon: "fa-water", drawn: true },
  hole: { colour: "#ff9d4a", icon: "fa-circle-notch", drawn: true, map: true },
  abyss: { colour: "#7d62b8", icon: "fa-eye", map: true, uneven: true },
  coral: { colour: "#ff7f5c", icon: "fa-fish", map: true, uneven: true },
  dragon: { colour: "#ff8a2a", icon: "fa-dragon", map: true, uneven: true },
  bones: { colour: "#5fe0a0", icon: "fa-skull", map: true, uneven: true, tall: true },
  glass: { colour: "#5a7fe0", icon: "fa-church", map: true, uneven: true, guest: "bird" },
  wings: { colour: "#ffd98a", icon: "fa-feather", map: true, uneven: true },
  runes: { colour: "#2fd6e0", icon: "fa-monument", map: true, uneven: true, guest: "guards" },
  forest: { colour: "#8fd6ff", icon: "fa-moon", map: true, uneven: true, guest: "owl" },
  roses: { colour: "#c4162e", icon: "fa-heart", map: true, uneven: true, guest: "moth", view: true },
  masks: { colour: "#b3202f", icon: "fa-masks-theater", map: true, uneven: true, guest: "faces", view: true },
  gate: { colour: "#ff661a", icon: "fa-dungeon", map: true, uneven: true, guest: "demons", view: true }
};

const loading = {};
async function picture(name) {
  const url = foundry.utils.getRoute(`modules/burn-animated-token/assets/rings/${name}.webp`), response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const bitmap = await createImageBitmap(await response.blob(), { premultiplyAlpha: "premultiply", colorSpaceConversion: "none" });
  return new PIXI.Texture(new PIXI.BaseTexture(bitmap, { alphaMode: PIXI.ALPHA_MODES.PMA, mipmap: PIXI.MIPMAP_MODES.ON, scaleMode: PIXI.SCALE_MODES.LINEAR }));
}
/** Metal, stone and cut gems are pictures, the map says where they glow. Every token shares them. After a failure the next call asks again. */
export function pictures({ kind }) {
  if (loading[kind]) return loading[kind];
  const both = loading[kind] = Promise.all([RINGS[kind].drawn ? PIXI.Texture.EMPTY : picture(kind), RINGS[kind].map ? picture(`${kind}-map`) : PIXI.Texture.EMPTY]).then(([ringArt, ringMap]) => ({ ringArt, ringMap }));
  both.catch(() => { delete loading[kind]; });
  return both;
}
/** What the shader has until the pictures are here: no ring. */
export const undressed = () => ({ ringArt: PIXI.Texture.EMPTY, ringMap: PIXI.Texture.EMPTY });

/** A new ring where Foundry draws its own: `scale` is how many times the picture is larger than the frame of the token. */
export const newRing = ([width, height], scale) => ({
  kind: "dawn", colour: null, speed: 1, back: 0.85, at: [width / 2, height / 2], size: Math.round(Math.max(width, height) * Math.min(0.5 / (scale || 1), 0.6)) // no larger than the picture can show
});

export const ringColour = ({ kind, colour }) => colour ?? RINGS[kind].colour;
/** Whether the ring has its guest, null if it never has one. */
export const guestOf = (ring) => RINGS[ring.kind].guest ? ring[RINGS[ring.kind].guest] !== false : null;
/** Whether the scene behind the figure is shown, null if the ring has none. */
export const viewOf = (ring) => RINGS[ring.kind].view ? ring.view === true : null;
export const edges = ({ size }) => [INNER * size, OUTER * size];
export const isRing = (ring) => typeof ring?.kind === "string" && Object.hasOwn(RINGS, ring.kind);

const within = (value, least, most) => Number.isFinite(value) && value >= least && value <= most;
/** Whether the ring of a .live.json file makes sense: anyone may have edited it. */
export const sound = (ring) => ring == null || (isRing(ring) && within(ring.speed, 0, 100) && within(ring.back, 0, 1) && within(ring.size, 1, 8192)
  && Array.isArray(ring.at) && ring.at.length === 2 && ring.at.every((v) => within(v, -8192, 8192)) && (ring.colour == null || (typeof ring.colour === "string" && /^#[0-9a-f]{6}$/i.test(ring.colour)))
  && (ring.view == null || typeof ring.view === "boolean") && Object.values(RINGS).every(({ guest }) => ring[guest] == null || typeof ring[guest] === "boolean"));

const TURNS = 256, ROWS = 24, NEAR = 0.54, STEP = 0.007; // the places where the figure is cut: angles, distances from the middle
export const blank = () => ({ ringPlace: [-9, -9, 1, 0], ringTone: [1, 1, 1, 0], ringBack: 0, ringGuest: 1, ringView: 0, ringFlash: [0, 0, 0, 0], ringCut: new Float32Array(TURNS), ringShut: 0 });

/** What the shader needs to know about the ring. The time is added when a frame is drawn. */
export function tuneRing(ring, uniforms) {
  if (!ring) return Object.assign(uniforms, blank()); // removed, but the shader may still draw one
  const n = parseInt(ringColour(ring).slice(1), 16);
  uniforms.ringPlace = [...ring.at, ring.size, uniforms.ringPlace[3]];
  uniforms.ringTone = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, ring.colour ? 1 : 0];
  uniforms.ringBack = ring.back;
  // A ring without them leaves these alone: until its shader is ready, the ring before it is still drawn
  const guest = guestOf(ring), view = viewOf(ring);
  if (guest !== null) uniforms.ringGuest = guest ? 1 : 0;
  if (view !== null) uniforms.ringView = view ? 1 : 0;
}

/** Reads a picture at an angle and a distance from the middle of the ring: whether there is something. Sizes are shares of half the frame. */
function looking(source, wide, tall, x, y) {
  const half = 512, side = half * 1.5, middle = side / 2, pen = new OffscreenCanvas(side, side).getContext("2d", { willReadFrequently: true });
  pen.drawImage(source, middle - x * half, middle - y * half, wide * half, tall * half);
  const { data } = pen.getImageData(0, 0, side, side);
  return (turn, r) => {
    const a = turn / TURNS * 2 * Math.PI;
    return data[(Math.floor(middle + Math.sin(a) * r * half) * side + Math.floor(middle + Math.cos(a) * r * half)) * 4 + 3] > 127;
  };
}
/**
 * A figure is cut along a circle under the ring of Foundry. An uneven ring reaches inside that circle and must lie over the cut,
 * while arms, tails and weapons that go on beyond the ring stay in front of it.
 * @param {CanvasImageSource} source  The figure
 * @param {CanvasImageSource} art     The ring
 * @returns {Float32Array}  For every angle, a bit for each distance: here the ring is in front
 */
export function cuts(source, [width, height], { kind, at, size }, art) {
  const { tall } = RINGS[kind];
  const found = new Float32Array(TURNS), solid = looking(source, width / size, height / size, at[0] / size, at[1] / size), covered = looking(art, 2 * SPAN, 2 * SPAN, SPAN, SPAN);
  const last = NEAR + STEP * (ROWS - 1), all = [...Array(TURNS).keys()], beyond = all.map((n) => solid(n, last)), round = (n) => (n + TURNS) % TURNS;
  // A cut goes exactly round the middle, the edge of a sleeve never does for long. A narrow one, across a paw, has to be more exact
  const FINE = 4, many = TURNS * FINE, ends = Array.from({ length: many }, (_, n) => {
    let r = INNER - 0.012;
    if (!solid(n / FINE, r)) return 0;
    while (r < last && solid(n / FINE, r)) r += 0.003;
    for (r -= 0.0025; r < last && solid(n / FINE, r);) r += 0.0005;
    return r < last ? r : 0;
  });
  const alike = (r) => ends.reduce((sum, end) => sum + (Math.abs(end - r) < 0.0025), 0), tried = new Set(ends.filter(Boolean).map((r) => Math.round(r * 1000)));
  let circle = 1, most = 0;
  for (const r of tried) if (alike(r / 1000) > most) most = alike(circle = r / 1000);
  const front = all.map(() => false), hem = all.map(() => false);
  if (most > 9 * FINE) for (const [far, long] of [[0.0045, 5 * FINE], [0.0025, 3 * FINE]]) {
    const cut = ends.map((r) => Math.abs(r - circle) < far);
    for (let n = 0; n < many; n++) {
      if (!cut[n] || cut[(n + many - 1) % many]) continue;
      let size = 1;
      while (size < many && cut[(n + size) % many]) size++;
      if (size >= long) for (let k = 0; k < size; k++) front[Math.floor((n + k) / FINE) % TURNS] = hem[Math.floor((n + k) / FINE) % TURNS] = true;
    }
  }
  // Arms hang down, so what has the cut hem straight below it is no arm yet
  const hanging = (n, r) => {
    const x = Math.cos(n / TURNS * 2 * Math.PI) * r;
    for (let y = Math.sin(n / TURNS * 2 * Math.PI) * r, k = 0; k < 24; k++, y += 0.005) {
      const turn = round(Math.atan2(y, x) / 2 / Math.PI * TURNS), far = Math.hypot(x, y);
      if (far > circle - 0.006) return y > 0 && hem[Math.floor(turn) % TURNS];
      if (!solid(turn, far)) return false;
    }
    return false;
  };
  const cells = all.map((n) => Array.from({ length: ROWS }, (_, row) => {
    const r = NEAR + STEP * row;
    if (!solid(n, r) || tall && hanging(n, r)) return false;
    const reach = Math.ceil((last - r) * (tall && hem[n] ? 0.1 : 1.2) / last * TURNS / 2 / Math.PI); // slanted arms too, but a hem beside an arm is no part of it
    for (let off = -reach; off <= reach; off++) {
      if (!beyond[round(n + off)]) continue;
      let clear = true;
      for (let k = 1; k < 8 && clear; k++) clear = solid(n + off * k / 8, r + (last - r) * k / 8);
      if (clear) return true;
    }
    return false;
  }));
  // From the ends of the cut the ring stays in front along the edge of the figure until they part or an arm goes out over it
  const apart = (n) => {
    let edge = last, inner = kind === "masks" ? NEAR : 0.5; // in the middle of that picture lie the parts of the masks
    while (edge > 0.5 && !solid(n, edge)) edge -= 0.004;
    while (inner < last && !covered(n, inner)) inner += 0.004;
    return edge < inner - 0.012; // the ring stirs a little
  };
  for (const way of [-1, 1]) for (const n of all) {
    if (!front[n] || front[round(n + way)]) continue;
    for (let k = 1; k < TURNS / 4; k++) {
      const next = round(n + way * k);
      if (front[next] || beyond[next] || apart(next)) break;
      front[next] = true;
    }
  }
  for (const n of all) {
    let bits = 0;
    if ([-2, -1, 0, 1, 2].some((off) => front[round(n + off)])) for (let row = 0; row < ROWS; row++) {
      let free = true;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) free &&= !cells[round(n + a)][row + b];
      if (free) bits += 2 ** row;
    }
    found[n] = bits;
  }
  return found;
}

/** Barnacles whose fan an arm or a hem would cut in two stay closed. @param {Float32Array} found  What `cuts` has found. @returns {number}  A bit for each */
export function keptShut({ kind }, found) {
  if (kind !== "coral") return 0;
  return FANS.reduce((bits, [x, y, way, reach], n) => {
    const seen = new Set();
    for (const far of [0.3, 0.6, 0.9]) for (const off of [-1, -0.5, 0, 0.5, 1]) {
      const px = x + Math.cos(way + off) * reach * far, py = y + Math.sin(way + off) * reach * far, r = Math.hypot(px, py);
      if (r > 0.69) continue;
      const turn = (Math.round(Math.atan2(py, px) / 2 / Math.PI * TURNS) + TURNS) % TURNS, row = Math.max(Math.round((r - NEAR) / STEP), 0);
      seen.add(Math.floor(found[turn] / 2 ** row) % 2);
    }
    return bits + (seen.size > 1 ? 2 ** n : 0);
  }, 0);
}

/** Only the ring in use is compiled in. */
export const defines = (ring) => ring ? `#define RING_${ring.kind.toUpperCase()}` : "";

/** Lengths are shares of half the frame, angles are shares of a turn. Everything repeats after a turn of `ringPlace.w`. */
export const GLSL = `
#ifdef RING
uniform vec4 ringPlace; // centre, half of the frame, share of the turn
uniform vec4 ringTone; // colour, 1 if the user has picked it
uniform float ringBack;
uniform float ringGuest; // 0 when the user does not want what lives on the ring
uniform float ringView; // 1 when they want the scene behind the figure
uniform vec4 ringFlash; // colour the ring flashes with, how strongly
uniform sampler2D ringArt, ringMap;
const float TAU = 6.2831853, INNER = ${INNER}, OUTER = ${OUTER}, MIDDLE = 0.5 * (INNER + OUTER);

float apart(float a, float b) { return fract(a - b + 0.5) - 0.5; }
/** The remainder of whole numbers: mod() may be a hair off on some cards, and then a leaf jumps. */
float whole(float a, float b) { return a - b * floor((a + 0.5) / b); }
/** pow() of a negative number is anything at all. */
float squared(float x) { return x * x; }
vec4 over(vec4 a, vec4 b) { return a + b * (1.0 - a.a); }
/** The chosen colour takes the place of the hue and leaves light and shade as they are. */
vec3 toned(vec3 c) {
  if (ringTone.a < 0.5) return c;
  float t = max(dot(ringTone.rgb, vec3(0.3, 0.59, 0.11)), 0.03), l = dot(c, vec3(0.3, 0.59, 0.11)) * min(0.6 + t, 1.15);
  vec3 o = ringTone.rgb / t * l;
  float most = max(o.r, max(o.g, o.b));
  return most > 1.0 ? mix(o, vec3(l), clamp((most - 1.0) / max(most - l, 0.001), 0.0, 1.0)) : o;
}
/** How many times a loop runs. The compiler cannot know it beforehand and does not write the loop out in full: a ring with many petals is built in two seconds and not in seven. */
int many(int n) { return ringPlace.z > 0.0 ? n : 0; }
vec4 at_(sampler2D t, vec2 q, float blur) {
  return textureLod(t, q / ${(2 * SPAN).toFixed(1)} + 0.5, max(level + log2(${(TEXELS / 2 / SPAN).toFixed(1)} / ringPlace.z), 0.0) + blur);
}
vec3 plain(vec4 c) { return c.rgb / max(c.a, 0.004); }
vec3 lit_(vec3 c, vec3 light) { return 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - clamp(light, 0.0, 1.0)); }
/** A gleam that runs along the metal: only what already shines answers to it. */
vec3 polished(vec3 c, float th, float t) {
  float k = 0.5 + 0.5 * cos(TAU * (2.0 * th - 6.0 * t));
  k *= k * k; k *= k;
  return lit_(c, c * c * 0.65 * k);
}
/** Noise that closes into a circle after so many cells. */
float looped(vec2 g, float cells, float salt) {
  vec2 i = floor(g), f = fract(g);
  f = f * f * (3.0 - 2.0 * f);
  float a = whole(i.x, cells), b = whole(i.x + 1.0, cells);
  return mix(mix(dice(vec2(a, i.y), salt).x, dice(vec2(b, i.y), salt).x, f.x), mix(dice(vec2(a, i.y + 1.0), salt).x, dice(vec2(b, i.y + 1.0), salt).x, f.x), f.y);
}
/** About -1 to 1, drawn out along the ring. */
float streaks(float turn_, float rho, float cells, float rows, float salt) {
  vec2 g = vec2(fract(turn_) * cells, rho * rows + 8.0);
  return (0.66 * looped(g, cells, salt) + 0.34 * looped(g * 2.0, cells * 2.0, salt + 1.0) - 0.5) * 3.4;
}

/** Noise that closes both along the ring and in time. */
float licks(vec2 g, vec2 cells, float salt) {
  vec2 i = floor(g), f = fract(g);
  f = f * f * (3.0 - 2.0 * f);
  vec2 a = vec2(whole(i.x, cells.x), whole(i.y, cells.y)), b = vec2(whole(i.x + 1.0, cells.x), whole(i.y + 1.0, cells.y));
  return mix(mix(dice(a, salt).x, dice(vec2(b.x, a.y), salt).x, f.x), mix(dice(vec2(a.x, b.y), salt).x, dice(b, salt).x, f.x), f.y);
}
/** Molten rock moves in small circles, so that it comes back to where it was. */
float melt(vec2 q, float t, float size, float turns, float salt) {
  vec2 round_ = vec2(cos(TAU * turns * t), sin(TAU * turns * t)), g = q * size + 90.0;
  g += 1.3 * vec2(licks(g * 0.7 + 0.7 * round_, vec2(4096.0), salt + 1.0), licks(g * 0.7 - 0.7 * round_ + 31.0, vec2(4096.0), salt + 1.0));
  vec2 h = vec2(0.8 * g.x - 0.6 * g.y, 0.6 * g.x + 0.8 * g.y) + 200.0;
  return 0.6 * licks(h + 0.8 * round_, vec2(4096.0), salt) + 0.4 * licks(vec2(g.y, g.x) * 1.9 - round_, vec2(4096.0), salt);
}

${ABYSS}
${CORAL}
${DRAGON}
${BONES}
${GLASS}
${WINGS}
${RUNES}
${FOREST}
${ROSES}
${MASKS}
${GATE}
#ifdef RING_DAWN
const vec3 SKY0 = vec3(0.02, 0.025, 0.07), SKY1 = vec3(0.3, 0.17, 0.33);
vec3 dawn(float w) {
  vec3 c = mix(vec3(0.988, 0.78, 0.584), vec3(0.965, 0.725, 0.549), clamp(w / 0.06, 0.0, 1.0));
  c = mix(c, vec3(0.878, 0.541, 0.471), clamp((w - 0.06) / 0.12, 0.0, 1.0));
  c = mix(c, vec3(0.725, 0.408, 0.498), clamp((w - 0.18) / 0.13, 0.0, 1.0));
  c = mix(c, vec3(0.416, 0.29, 0.525), clamp((w - 0.31) / 0.15, 0.0, 1.0));
  c = mix(c, vec3(0.153, 0.188, 0.416), clamp((w - 0.46) / 0.17, 0.0, 1.0));
  return mix(c, vec3(0.063, 0.078, 0.18), clamp((w - 0.63) / 0.23, 0.0, 1.0));
}
/** The sky from dawn to night all the way round, the morning slowly walks along it. */
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  float rho = (D - INNER) / (OUTER - INNER), away = abs(apart(th, 0.25 + t)) * TAU;
  float w = clamp((sqrt(away * away + 0.0256) - 0.16) / 2.985, 0.0, 1.0), lit = exp(-away * away / 0.81);
  glow = vec4(toned(vec3(0.984, 0.741, 0.533)), 1.0) * exp(-away * away / 0.56) * exp(-max(D - OUTER, 0.0) / 0.045) * 0.4 * step(INNER, D);
  vec4 made = at_(ringArt, q, 0.0);
  if (made.a <= 0.0) return vec4(0.0);
  float wide = streaks(th - t, rho, 13.0, 4.0, 3.0), fine = streaks(th, rho, 34.0, 7.0, 5.0);
  vec3 c = dawn(clamp(w + (0.05 * wide + 0.03 * fine) * smoothstep(0.0, 0.25, w) * smoothstep(1.0, 0.6, w), 0.0, 1.0));
  c *= 1.0 + 0.1 * fine * smoothstep(0.02, 0.2, w);
  c += 0.16 * smoothstep(0.4, 1.3, fine + 0.5 * wide) * smoothstep(0.62, 0.12, w) * (vec3(1.0, 0.914, 0.769) - c);
  float place = th * 64.0, id = floor(place);
  vec3 luck = dice(vec2(id, 1.0), 9.0);
  vec2 star = vec2((place - id - 0.5 - 0.5 * (luck.x - 0.5)) / 64.0 * TAU * D, D - mix(INNER, OUTER, 0.3 + 0.4 * luck.y));
  float r = max(0.0045 + 0.004 * luck.z * luck.z, 0.8 * e);
  c += vec3(0.933, 0.941, 1.0) * exp(-dot(star, star) / (r * r)) * smoothstep(0.42, 0.68, w) * (0.55 + 0.45 * sin(TAU * (luck.z * 7.0 + t * floor(6.0 + luck.x * 9.0))));
  // Under the glass the picture is grey: up to 0.6 it is the shade of the rim, above that the shine of the glass
  vec3 metal = plain(made);
  float line = e / (OUTER - INNER), glass = smoothstep(0.2125 - line, 0.2125 + line, 0.5 - abs(rho - 0.5));
  c = lit_(toned(clamp(c, 0.0, 1.0)) * pow(min(metal.g / 0.6, 1.0), 0.7), vec3(max(metal.g - 0.6, 0.0) * 1.6));
  metal = polished(metal, th, t) * (0.72 + 0.34 * lit) * mix(vec3(0.86, 0.88, 1.08), vec3(1.06, 1.0, 0.92), lit);
  return vec4(clamp(mix(metal, c, glass), 0.0, 1.0), 1.0) * made.a;
}
#endif

#ifdef RING_GEMS
const vec3 SKY0 = vec3(0.063, 0.078, 0.18), SKY1 = vec3(0.294, 0.227, 0.369);
vec3 stone(float i) {
  vec3 c[8] = vec3[8](vec3(0.29, 0.384, 0.784), vec3(0.435, 0.373, 0.816), vec3(0.647, 0.373, 0.753), vec3(0.847, 0.384, 0.561),
    vec3(0.941, 0.486, 0.424), vec3(0.976, 0.655, 0.396), vec3(0.847, 0.384, 0.561), vec3(0.435, 0.373, 0.816));
  return toned(c[int(i)]);
}
/** How bright the light that walks from stone to stone is at this angle. */
float passing(float th, float t) { float k = 0.5 + 0.5 * cos(TAU * (th - 2.0 * t)); return k * k * k; }
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  float id = whole(floor((th + 0.25) * 8.0 + 0.5), 8.0), place = id / 8.0 - 0.25, lit = passing(place, t);
  vec2 way = vec2(cos(place * TAU), sin(place * TAU)), from = q - MIDDLE * way, k = vec2(dot(from, way) / 0.06, dot(from, vec2(-way.y, way.x)) / 0.052);
  float s = length(k), h = max(s - 1.2, 0.0) / 0.7;
  vec3 tone = stone(id);
  float halo = exp(-h * h) * 0.5 * lit;
  glow = vec4(tone * 0.75 + 0.15, 1.0) * halo * 0.8;
  vec4 made = at_(ringArt, q, 0.0);
  if (made.a <= 0.0) return vec4(0.0);
  vec3 c = plain(made), metal = polished(c, th, t);
  float enamel = smoothstep(0.02, 0.16, c.b - c.r) * step(0.15, 0.5 - abs((D - INNER) / (OUTER - INNER) - 0.5));
  c = mix(metal, toned(c) * (0.8 + 0.7 * passing(th, t)), enamel) + tone * halo * 0.3;
  // The light wakes up inside the stone: its bright facets answer first
  float in_ = smoothstep(1.03 + e / 0.056, 1.0 - e / 0.056, s);
  if (in_ > 0.0) {
    vec3 cut_ = plain(made);
    cut_ = ringTone.a < 0.5 ? cut_ : mix(toned(cut_), cut_, smoothstep(0.75, 1.0, min(cut_.r, min(cut_.g, cut_.b))));
    float l = dot(cut_, vec3(0.3, 0.59, 0.11)), sparkle = 0.5 + 0.5 * sin(TAU * (l * 2.3 + t * 9.0 + id * 0.37));
    vec3 bright = lit_(mix(vec3(l), cut_, 1.35) * 1.12, tone * tone * (0.12 + 0.4 * exp(-s * s * 2.6)) + l * l * 0.22 * sparkle);
    c = mix(c, mix(cut_ * 0.68, bright, lit), in_);
  }
  return vec4(clamp(c, 0.0, 1.0), 1.0) * made.a;
}
#endif

#ifdef RING_SHARDS
const vec3 SKY0 = vec3(0.063, 0.078, 0.18), SKY1 = vec3(0.353, 0.247, 0.4);
const float PIECES = 17.0;
#define FLOOR MIDDLE
#define SHADE (1.0 - 0.8 * open_(atan(q.y, q.x) / TAU, ringPlace.w))
const float CUT[17] = float[17](-0.01224, 0.05880, 0.12099, 0.16095, 0.22370, 0.30822, 0.33879, 0.39957, 0.48536, 0.53343, 0.58392, 0.64743, 0.71125, 0.75730, 0.81160, 0.89184, 0.94679), SLANT[17] = float[17](0.00068, 0.01742, 0.00270, 0.02645, -0.01625, 0.00296, -0.00090, -0.00807, 0.00504, -0.01456, 0.01662, 0.02020, -0.02042, -0.00181, -0.01226, -0.02293, 0.02178);
float cut(float i) { return CUT[int(whole(i, PIECES))]; }
float slant(float i) { return SLANT[int(whole(i, PIECES))]; }
/** How far the ring has come apart here: it opens and closes twice in a turn, one side after the other. */
float open_(float th, float t) {
  float round_ = fract(th - 0.25), late = 0.16 * round_ * (1.0 - smoothstep(0.94, 1.0, round_)), u = fract(2.0 * t); // at the bottom the last side meets the first
  return smoothstep(0.08 + late, 0.36 + late, u) * (1.0 - smoothstep(0.62 + 0.6 * late, 0.88 + 0.6 * late, u));
}
/** A ring broken long ago: the pieces drift apart and find their places again. */
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  vec4 sum = vec4(0.0);
  float base = floor(th * PIECES), gap = open_(th, t), wave = 0.75 + 0.25 * sin(TAU * (3.0 * th - 6.0 * t)), seam = 0.0;
  if (D > 0.58 && D < 0.92) for (int n = -2; n < 2; n++) {
    float i = base + float(n), a = cut(i), b = cut(i + 1.0), mid = a + 0.5 * fract(b - a), away = open_(mid, t);
    vec3 luck = dice(vec2(whole(i, PIECES), 5.0), 11.0);
    float life = away * (1.0 + 0.1 * sin(TAU * (t * 7.0 + luck.x))), r = (luck.y - 0.5) * 0.6 * life + 0.05 * away * sin(TAU * (t * 5.0 + luck.x));
    vec2 way = vec2(cos(mid * TAU), sin(mid * TAU)), middle = MIDDLE * way;
    vec2 v = q - middle - way * 0.066 * (0.6 + 0.65 * luck.z) * life - vec2(-way.y, way.x) * (luck.x - 0.5) * 0.044 * life;
    v = vec2(v.x * cos(r) + v.y * sin(r), v.y * cos(r) - v.x * sin(r)) + middle;
    float d = length(v), rho = (d - INNER) / (OUTER - INNER), turn_ = atan(v.y, v.x) / TAU;
    if (d < INNER || d > OUTER || abs(apart(turn_, mid)) > 0.08) continue;
    vec3 map = at_(ringMap, v, 0.0).rgb; // rune, its light, how the crack wanders
    float ragged = (map.b - 0.502) * 0.03, left = apart(turn_, a) + ragged + slant(i) * (rho - 0.5), right = -(apart(turn_, b) + ragged + slant(i + 1.0) * (rho - 0.5));
    float side = min(left, right) * TAU * d;
    if (left > -0.006 && right > -0.006) seam = max(seam, exp(-side * side / 0.00003));
    vec4 made = at_(ringArt, v, 0.0);
    float here = smoothstep(0.0, max(0.0022, 1.4 * e), side) * made.a;
    if (here <= 0.0) continue;
    vec3 c = plain(made), gold = polished(c, turn_, t);
    c = mix(gold, toned(c), smoothstep(0.155, 0.175, 0.5 - abs(rho - 0.5)));
    float burning = clamp(0.6 + 0.15 * sin(TAU * (3.0 * mid - 9.0 * t)) + 0.4 * away, 0.0, 1.0);
    c = lit_(c, toned(vec3(1.0, 0.5, 0.24)) * min(map.g * 1.3, 1.0) * burning);
    c = mix(c, mix(toned(vec3(1.0, 0.62, 0.32)), vec3(1.0, 0.94, 0.8), 0.35 + 0.45 * away), map.r * burning);
    c = lit_(c, toned(vec3(1.0, 0.55, 0.28)) * exp(-side / 0.005) * 0.75 * away); // the break still glows
    sum = over(vec4(clamp(c, 0.0, 1.0), 1.0) * here, sum);
  }
  float core = (D - MIDDLE) / 0.007, wide = (D - MIDDLE) / 0.04, thread = exp(-core * core) * 0.95 * gap * wave;
  float crack = seam * (0.6 + 0.2 * sin(TAU * 4.0 * t)) * clamp(1.0 - 1.5 * gap, 0.0, 1.0);
  glow = over(vec4(mix(toned(vec3(0.62, 0.33, 0.2)), toned(vec3(1.0, 0.8, 0.6)), min(thread, 1.0)), 1.0) * min(thread + crack, 1.0), vec4(toned(vec3(0.898, 0.541, 0.525)), 1.0) * exp(-wide * wide) * 0.35 * gap);
  return sum;
}
#endif

#ifdef RING_EMBERS
const vec3 SKY0 = vec3(0.035, 0.03, 0.04), SKY1 = vec3(0.23, 0.075, 0.045);
const float VENTS = 6.0; // eruptions in a turn, each in a place of its own
vec2 vent(float id) { return vec2(fract(0.36 + id * 0.382 + 0.08 * dice(vec2(id, 1.0), 23.0).x), 0.8 + 0.35 * dice(vec2(id, 2.0), 23.0).y); }
/** An eruption swells, breaks out and dies down while the next one is already swelling. */
float swell(float u) { return smoothstep(0.0, 0.5, u) * (1.0 - smoothstep(0.62, 1.7, u)); }
float quake(float th, float t) {
  float now = t * VENTS, sum = 0.0;
  for (int n = 0; n < 2; n++) {
    vec2 v = vent(whole(floor(now) - float(n), VENTS));
    float far = apart(th, v.x) / 0.115;
    sum += swell(fract(now) + float(n)) * v.y * exp(-far * far);
  }
  return min(sum, 1.2);
}
vec3 molten(float w) {
  vec3 c = mix(vec3(0.16, 0.015, 0.01), vec3(0.72, 0.1, 0.015), smoothstep(0.0, 0.3, w));
  c = mix(c, vec3(1.0, 0.37, 0.05), smoothstep(0.25, 0.55, w));
  c = mix(c, vec3(1.0, 0.72, 0.22), smoothstep(0.5, 0.8, w));
  return toned(mix(c, vec3(1.0, 0.94, 0.72), smoothstep(0.78, 1.1, w)));
}
/** The middle of the plate of crust that lies here, z is 0 where there is none. */
vec3 plate(vec2 q) {
  ivec2 at = ivec2(floor((q / ${(2 * SPAN).toFixed(1)} + 0.5) * ${TEXELS}.0));
  vec2 m = texelFetch(ringMap, at, 0).rg * 255.0;
  if (m.x < 0.5) return vec3(0.0);
  return vec3(((vec2(at) + 0.5) / ${TEXELS}.0 - 0.5) * ${(2 * SPAN).toFixed(1)} + (m - 128.0) * 0.13 / 127.0, 1.0);
}
/** Crust on lava: it splits along the middle, the plates move apart in jolts and fire comes up between them. */
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  glow = vec4(0.0);
  if (textureSize(ringMap, 0).x < 8) return vec4(0.0);
  vec2 way = q / D;
  float burst = quake(th, t), beat = 0.5 + 0.5 * sin(TAU * (20.0 * t - th)), slow = 0.5 + 0.5 * sin(TAU * (7.0 * t + 2.0 * th));
  beat *= beat;
  float open_ = 0.003 + 0.0085 * beat + 0.003 * slow + 0.034 * burst;
  float far = (max(D - OUTER - open_, 0.0) + max(INNER - open_ - D, 0.0)) / (0.045 + 0.035 * burst);
  glow = vec4(toned(vec3(1.0, 0.34, 0.07)), 1.0) * exp(-far) * smoothstep(0.5, 0.62, D) * min(0.12 + 0.22 * beat + 0.5 * burst, 0.8);

  // fire above the ring
  float high = 0.036 + 0.014 * slow + 0.014 * beat + 0.14 * burst, up = (D - OUTER + 0.03) / high;
  if (up > 0.0 && up < 1.6) {
    vec2 g = vec2(fract(th) * 54.0, D * 21.0 - t * 66.0);
    g.x += 0.8 * sin(TAU * (D * 5.0 - t * 23.0));
    float n = 0.6 * licks(g, vec2(54.0, 66.0), 31.0) + 0.4 * licks(g * 2.0, vec2(108.0, 132.0), 32.0);
    float tongue = n * 1.25 + 0.3 - up * 0.85;
    glow = over(vec4(molten(0.26 + 0.75 * tongue), 1.0) * smoothstep(0.08, 0.36, tongue) * (0.7 + 0.25 * min(burst, 1.0)), glow);
  }

  // lava under the crust
  float ragged = 0.006 * (melt(q, t, 26.0, 5.0, 33.0) - 0.5), bed = smoothstep(-e, e, min(D - INNER - 0.013 + open_, OUTER - 0.013 + open_ - D) + ragged);
  float flow = melt(q, t, 34.0, 6.0, 34.0), core = (D - MIDDLE + ragged) / (0.004 + 0.75 * open_);
  vec4 sum = vec4(molten(0.22 + 0.2 * beat + 0.32 * min(burst, 1.0) + 0.95 * (flow - 0.5) + 0.36 * exp(-core * core)), 1.0) * bed;

  // the crust: the outer row goes outwards, the inner one inwards
  for (int n = 0; n < 2; n++) {
    float side = n == 0 ? 1.0 : -1.0;
    vec2 v = q - way * open_ * side;
    vec3 own = plate(v);
    if (own.z == 0.0 || (length(own.xy) - MIDDLE) * side < 0.0) continue;
    vec2 luck = sin(vec2(dot(own.xy, vec2(61.0, 43.0)), dot(own.xy, vec2(37.0, -71.0))));
    float shake = quake(atan(own.y, own.x) / TAU, t), less = (0.04 + 0.08 * beat + 0.28 * shake) * (0.8 + 0.4 * luck.x), r = 0.22 * shake * luck.y + 0.05 * shake * sin(TAU * (29.0 * t + luck.x));
    v = (v - own.xy) * (1.0 + less);
    v = vec2(v.x * cos(r) + v.y * sin(r), v.y * cos(r) - v.x * sin(r)) + own.xy;
    vec3 still = plate(v);
    if (still.z == 0.0 || length(still.xy - own.xy) > 0.006) continue;
    float rim = at_(ringMap, v, 0.0).b * 0.04, here = smoothstep(0.0012, 0.0012 + max(0.002, 1.4 * e), rim);
    if (here <= 0.0) continue;
    vec3 c = plain(at_(ringArt, v, 0.0));
    float warm = 0.25 + 0.4 * beat + 0.75 * shake;
    c = lit_(c, toned(vec3(1.0, 0.3, 0.05)) * min(warm * (0.8 * exp(-rim / 0.008) + 0.42 * exp(-rim / 0.026)), 1.0));
    c = mix(c, molten(0.42 + 0.2 * shake), smoothstep(0.006, 0.0015, rim) * min(0.35 + 0.6 * shake, 0.9));
    sum = over(vec4(c, 1.0) * here, sum);
  }

  // drops of lava thrown out of the vent
  if (burst > 0.02 || D > OUTER) for (int n = 0; n < 2; n++) {
    float now = t * VENTS, id = whole(floor(now) - float(n), VENTS), u = fract(now) + float(n);
    vec2 v = vent(id);
    if (abs(apart(th, v.x)) > 0.16) continue;
    for (int k = 0; k < 11; k++) {
      vec3 luck = dice(vec2(float(k), id), 37.0);
      float a = (u - 0.22 - 0.75 * luck.x) / (0.22 + 0.1 * luck.z);
      if (a <= 0.0 || a >= 1.0) continue;
      float turn_ = (v.x + (luck.y - 0.5) * 0.15) * TAU;
      vec2 where = vec2(cos(turn_), sin(turn_)) * (MIDDLE + (0.2 + 0.1 * luck.z) * a * (1.6 - 0.6 * a)) + vec2(0.0, 0.1 * a * a);
      float off = length(q - where), size = (0.0055 + 0.0055 * luck.z) * (1.0 - 0.6 * a) * smoothstep(0.0, 0.08, a);
      glow = over(vec4(toned(vec3(1.0, 0.36, 0.06)), 1.0) * 0.5 * exp(-off * off / (size * size * 9.0 + 0.00001)) * (1.0 - a), glow);
      sum = over(vec4(molten(1.0 - 0.65 * a), 1.0) * smoothstep(size + e, size - e, off) * smoothstep(1.0, 0.8, a), sum);
    }
  }
  return sum;
}
#endif

${BANDS}
#ifndef SHADE
#define SHADE 1.0
#endif
#ifndef REACH
#define REACH 1.0 // nothing of the ring is farther out
#endif
#ifndef BACK
#define BACK(b) b // how solid the background is
#endif
#ifndef FLOOR
#define FLOOR (INNER + 0.02) // where the background ends: under the ring
#endif
#ifdef COVER
uniform vec4 ringCut[${TURNS / 4}];
float cut_(int turn_, int row) { // whole numbers, 24 bits in each: exp2() may be a hair off on some cards
  int n = turn_ & ${TURNS - 1};
  highp int bits = int(ringCut[n >> 2][n & 3]);
  return float(bits >> row & 1);
}
/** Whether the ring lies over the figure here. */
float covers(vec2 p) {
  vec2 q = (p + 0.5 - ringPlace.xy) / ringPlace.z;
  vec2 g = vec2(atan(q.y, q.x) / TAU * ${TURNS}.0, (length(q) - ${NEAR}) / ${STEP}), f = fract(g);
#ifdef FARTHER
  float ends = smoothstep(-FARTHER, 1.0 - FARTHER, g.y); // something thin reaches in still farther
  g.y = max(g.y, 0.0);
  f.y = g.y > 0.0 ? f.y : 0.0;
#else
  const float ends = 1.0;
#endif
  if (g.y < 0.0 || g.y > ${ROWS - 1}.0) return 0.0;
  ivec2 i = ivec2(floor(g));
  int up = min(i.y + 1, ${ROWS - 1});
  return ends * smoothstep(0.3, 0.7, mix(mix(cut_(i.x, i.y), cut_(i.x + 1, i.y), f.x), mix(cut_(i.x, up), cut_(i.x + 1, up), f.x), f.y));
}
/** Its shadow on the figure. */
float shade_(vec2 p) { return 0.5 * at_(ringArt, (p + 0.5 - ringPlace.xy) / ringPlace.z - vec2(0.006, 0.009), 3.0).a; }
#endif
/** The ring itself and what lies behind it. */
vec4 ring(vec2 p, out vec4 front) {
  front = vec4(0.0);
  vec2 q = (p + 0.5 - ringPlace.xy) / ringPlace.z;
  float D = length(q), e = max(0.7 * exp2(level) / ringPlace.z, 0.0012);
  if (D > REACH) return vec4(0.0);
  float dark = (1.0 - 0.3 * smoothstep(0.3, INNER, D)) * (1.0 - 0.6 * exp(-max(INNER - length(q - vec2(0.018, 0.024)), 0.0) / 0.05)); // the ring throws its shadow inside
  vec4 back = vec4(toned(mix(SKY0, SKY1, smoothstep(-0.7, 0.8, q.y / INNER))) * dark, 1.0) * BACK(ringBack) * smoothstep(e, -e, D - FLOOR);
#ifndef DEEP
  if (D < 0.5) return back;
#endif
  back = over(back, vec4(0.0, 0.0, 0.0, 0.42 * at_(ringArt, q - vec2(0.009, 0.013), 3.0).a * smoothstep(0.58, 0.63, D) * SHADE));
  vec4 glow;
  front = band(q, D, atan(q.y, q.x) / TAU, ringPlace.w, e, glow);
  if (REACH > 1.0) { // the picture of the token may end sooner
    vec2 rest = min(p, size - p) / ringPlace.z;
    float near = smoothstep(0.0, 0.08, min(rest.x, rest.y));
    front *= near;
    glow *= near;
  }
  if (ringFlash.a > 0.0) {
    front.rgb = mix(front.rgb, ringFlash.rgb * (0.45 * front.a + 0.9 * dot(front.rgb, vec3(0.3, 0.59, 0.11))), ringFlash.a);
    glow.rgb = mix(glow.rgb, ringFlash.rgb * glow.a, ringFlash.a);
  }
  return over(glow * smoothstep(REACH, REACH - 0.1, D), back);
}
#endif
`;
