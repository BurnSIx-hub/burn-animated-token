/** Drumming fingers: when each of them goes up, and the shader that lifts them off what they lie on. */
import { chance } from "./blink.mjs";

export const FINGERS = 10; // as many as the shader takes
export const HALF = 384; // the map holds two squares of this side: what is under the fingers, and where the fingers are
const EDGE = 4; // pixels of a square that are left empty, or the squares would run into each other when they get small

const PERIOD = 7, GAP = 0.62, STEP = 0.085; // seconds: a run of drumming in each period, between two rolls, between two fingers
const RISE = 0.2, WAIT = 0.085, FALL = 0.075, BOUNCE = 0.13; // seconds in the life of one tap
const LEAD = RISE + WAIT + FALL;
const PULL = 0.62, FOLLOW = 0.16; // how much a finger takes along the one that taps before it, and the one after

const ramp = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x); };
const within = (value, least, most) => Number.isFinite(value) && value >= least && value <= most;
const point = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => within(v, -8192, 8192));

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Whether both bones of a finger are long enough to point somewhere. */
export const jointed = ({ root, bend, tip }, least = 4) => Math.min(far(root, bend), far(bend, tip)) >= least;

/** Whether the fingers of a .live.json file make sense: anyone may have edited it. */
export const sound = (fingers) => fingers == null || (Array.isArray(fingers.parts) && fingers.parts.length > 0 && fingers.parts.length <= FINGERS && !!fingers.layers?.Map
  && within(fingers.intensity, 0, 10) && within(fingers.speed, 0.01, 100) && within(fingers.often, 0.01, 100) && within(fingers.edge, 0.1, 100)
  && Array.isArray(fingers.box) && fingers.box.length === 3 && fingers.box.every((v) => within(v, -8192, 8192)) && fingers.box[2] > 0
  && fingers.parts.every((part) => !!part && point(part.root) && point(part.bend) && point(part.tip) && jointed(part, 0.1)));

export const blank = () => ({ fingersAt: new Float32Array(FINGERS * 4), fingersTip: new Float32Array(FINGERS * 4), fingersUp: new Float32Array(FINGERS), fingersCount: 0, fingersBox: [0, 0, 1], fingersEdge: 1, fingersLift: 0 });

const long = ({ root, bend, tip }) => far(root, bend) + far(bend, tip);

/** Fingers that lie next to each other belong to one hand. @returns {number[][]} Numbers of the fingers of each hand, in the order they were drawn */
function hands(parts) {
  const all = [];
  for (const [i, part] of parts.entries()) {
    const near = all.filter((hand) => hand.some((n) => far(parts[n].root, part.root) < 0.9 * Math.max(long(parts[n]), long(part))));
    const one = [...near.flat(), i];
    all.splice(0, all.length, ...all.filter((hand) => !near.includes(hand)), one);
  }
  return all;
}

/** Which of the three colours of the map each finger has: those who share one lie as far apart as they can, in whatever order they were drawn. */
export function colours(parts) {
  const places = parts.map(({ root, bend, tip }) => [root, bend, tip]), apart = places.map((one) => places.map((other) => Math.min(...one.flatMap((a) => other.map((b) => far(a, b))))));
  const own = [];
  let best = [], most = -1;
  const next = (least) => {
    if (least <= most) return;
    const n = own.length;
    if (n === parts.length) [best, most] = [[...own], least];
    else for (let colour = 0; colour < 3 && colour <= n; colour++) {
      const close = Math.min(least, ...own.map((other, k) => other === colour ? apart[k][n] : Infinity));
      own.push(colour);
      next(close);
      own.pop();
    }
  };
  next(Infinity);
  return best;
}

/** Tell the shader where the fingers are. @returns {number[][]} The hands */
export function tuneFingers(fingers, uniforms) {
  const { fingersAt, fingersTip } = uniforms, parts = fingers?.parts ?? [], all = hands(parts), own = colours(parts);
  uniforms.fingersCount = parts.length;
  if (!parts.length) return all;
  uniforms.fingersBox = fingers.box;
  uniforms.fingersEdge = fingers.edge;
  for (const hand of all) {
    // A finger goes up against its own bend. Straight ones go up on the screen
    let bent = 0, right = 0;
    for (const n of hand) {
      const { root, bend, tip } = parts[n], u = [bend[0] - root[0], bend[1] - root[1]], v = [tip[0] - bend[0], tip[1] - bend[1]];
      bent += (u[0] * v[1] - u[1] * v[0]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
      right += tip[0] - root[0];
    }
    const way = Math.abs(bent) > 0.08 * hand.length ? -Math.sign(bent) : right < 0 ? 1 : -1;
    for (const n of hand) {
      const { root, bend, tip } = parts[n];
      fingersAt.set([...root, ...bend], n * 4);
      fingersTip.set([...tip, way * (own[n] + 1), long(parts[n])], n * 4);
    }
  }
  return all;
}

/** How high a finger is, `t` seconds after it was to touch the cloth. */
const height = (t) => t <= -LEAD || t >= BOUNCE ? 0 : t < 0 ? ramp((t + LEAD) / RISE) * (1 - Math.min(Math.max((t + FALL) / FALL, 0), 1) ** 2) : 0.1 * Math.sin(Math.PI * t / BOUNCE);

/**
 * Lift the fingers for this moment. They roll in the order they were drawn, then rest: every time for as long as it happens.
 * @param {boolean} on  No rests, to look at it in the editor
 */
export function drum(seconds, { parts, intensity, speed, often }, all, uniforms, on = false) {
  const { fingersUp } = uniforms;
  fingersUp.fill(0);
  uniforms.fingersLift = 0;
  if (!all.length) return;
  const [x, y] = parts[0].root, most = Math.max(...all.map((hand) => hand.length)), roll = (LEAD + STEP * most + BOUNCE) / speed;
  const period = on ? 2 * GAP / speed + roll + 0.5 : Math.max(PERIOD / often, 2 * GAP / speed + roll + 0.6), turn = Math.floor(seconds / period), luck = (n) => chance(turn, n, x, y);
  const rolls = on ? 2 : 1 + (luck(1) > 0.15) + (luck(2) > 0.75), room = period - (rolls - 1) * GAP / speed - roll;
  const t = (seconds - turn * period - (on ? 0 : luck(3) * room)) * speed - LEAD;
  for (const hand of on ? all : [all[Math.min(all.length - 1, Math.floor(luck(4) * all.length))]]) {
    const own = hand.map((_, k) => {
      let up = 0;
      for (let n = 0; n < rolls; n++) up = Math.max(up, (1 - 0.12 * n) * (0.85 + 0.3 * luck(10 + 10 * n + k)) * height(t - n * GAP - k * STEP));
      return up;
    });
    hand.forEach((n, k) => { fingersUp[n] = intensity * Math.max(own[k], PULL * (own[k + 1] ?? 0), FOLLOW * (own[k - 1] ?? 0)); });
  }
  uniforms.fingersLift = Math.max(...fingersUp);
}

/** The map: on the left the picture without the fingers, on the right how deep inside a finger the point is. Neighbours are in different colours. */
export const GLSL = `
#ifdef FINGERS
uniform sampler2D fingersMap;
uniform vec4 fingersAt[${FINGERS}], fingersTip[${FINGERS}]; // knuckle and the joint in the middle; tip, 1–3 for its colour in the map and less than nothing if up is the other way, length
uniform float fingersUp[${FINGERS}], fingersEdge;
uniform vec3 fingersBox; // corner and units in a pixel of the map
uniform int fingersCount;
uniform float fingersLift; // the highest of them
vec4 felt(vec2 p, float side, float blur) {
  vec2 texel = clamp((p + 0.5 - fingersBox.xy) / fingersBox.z, ${EDGE}.0, ${HALF - EDGE}.0) + vec2(side * ${HALF}.0, 0.0);
  return textureLod(fingersMap, texel / vec2(${HALF * 2}.0, ${HALF}.0), clamp(blur, 0.0, 3.0));
}
vec2 swing(vec2 p, vec2 about, float a) {
  float s = sin(a), c = cos(a);
  vec2 r = p - about;
  return about + vec2(c * r.x - s * r.y, s * r.x + c * r.y);
}
/** Where along the finger: 0 at the knuckle, 1 at the joint, 2 at the tip; and how far from its bones. */
vec2 along_(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 u = b - a, v = c - b;
  float s = dot(p - a, u) / dot(u, u), t = dot(p - b, v) / dot(v, v);
  float first = length(p - a - clamp(s, 0.0, 1.0) * u), second = length(p - b - clamp(t, 0.0, 1.0) * v);
  return first <= second ? vec2(min(s, 1.0), first) : vec2(1.0 + max(t, 0.0), second);
}
float layer(vec3 m, float own) { own = abs(own); return own < 1.5 ? m.r : own < 2.5 ? m.g : m.b; }
vec4 fingers(vec4 c, vec2 p) {
  vec2 box = (p + 0.5 - fingersBox.xy) / fingersBox.z;
  if (fingersLift < 0.002 || min(box.x, box.y) < ${EDGE}.0 || max(box.x, box.y) > ${HALF - EDGE}.0) return c;
  float blur = max(0.0, level - log2(fingersBox.z)), haze = max(0.4 * fingersEdge, 0.7 * exp2(level)), deep = 6.0 * fingersEdge; // the whole scale of the map
  vec3 here = felt(p, 1.0, blur).rgb;
  float hole = 0.0, dark = 0.0;
  for (int i = 0; i < ${FINGERS}; i++) {
    if (i >= fingersCount) break;
    float up = fingersUp[i];
    if (up < 0.002) continue;
    vec4 at = fingersAt[i], tip = fingersTip[i];
    vec2 k = along_(p, at.xy, at.zw, tip.xy);
    if (k.y > 0.4 * tip.w) continue;
    hole = max(hole, clamp(0.5 + ((layer(here, tip.z) - 0.5) * deep + 2.5 * fingersEdge) / haze, 0.0, 1.0) * clamp((k.x - 0.1) / 0.2, 0.0, 1.0) * min(1.0, 10.0 * up));
    // Its shadow stays on the cloth and grows softer and longer as it goes up
    vec2 low = p - vec2(0.033, 0.019) * tip.w * up;
    vec2 q = along_(low, at.xy, at.zw, tip.xy);
    float soft_ = fingersEdge * (0.9 + 1.2 * up), thrown_ = (layer(felt(low, 1.0, log2(max(soft_ / fingersBox.z, 1.0))).rgb, tip.z) - 0.5) * deep;
    if (q.y < 0.3 * tip.w) dark = max(dark, 0.36 * min(1.0, 3.0 * up) * clamp(q.x / 1.4, 0.0, 1.0) * smoothstep(-soft_, 1.6 * soft_, thrown_ - 0.4 * soft_));
  }
  if (hole > 0.0) c = mix(c, felt(p, 0.0, blur), hole);
  c.rgb *= 1.0 - dark;
  for (int i = 0; i < ${FINGERS}; i++) {
    if (i >= fingersCount) break;
    float up = fingersUp[i];
    vec4 at = fingersAt[i], tip = fingersTip[i];
    float first = 0.127 * up * sign(tip.z), second = 0.135 * up * sign(tip.z); // radians at the knuckle and at the joint
    vec2 joint = swing(at.zw, at.xy, first), last = swing(tip.xy, at.xy, first) - joint, bone = at.zw - at.xy;
    vec2 q = swing(p, joint, -second * smoothstep(0.0, 1.0, dot(p - joint, last) / dot(last, last) / 0.35 + 0.35));
    q = swing(q, at.xy, -first * smoothstep(0.0, 1.0, dot(q - at.xy, bone) / dot(bone, bone) / 0.45 + 0.05));
    vec2 k = along_(q, at.xy, at.zw, tip.xy);
    if (k.y > 0.4 * tip.w || k.x < -0.05) continue;
    float a = clamp(0.5 + (layer(felt(q, 1.0, blur).rgb, tip.z) - 0.5) * deep / haze, 0.0, 1.0) * clamp((k.x + 0.05) / 0.12, 0.0, 1.0);
    if (a > 0.0) c = mix(c, still(q), a);
  }
  return c;
}
#endif
`;
