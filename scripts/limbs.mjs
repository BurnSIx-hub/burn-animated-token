/** The head and the arms: they turn on their joints, each in its own time, not in step with the breath. */

export const LIMBS = 3; // as many as the picture with their masks has colours

/**
 * `edge` is how soft the edge of the mask is, in mask pixels. It does not grow with the intensity: a wide one would reach over
 * the gap between a blade and the body and bend the blade. `sharp` is how many times sooner than its paint fades the part
 * becomes whole: a face must not stretch, so all of it moves as one.
 */
export const PARTS_OF_BODY = {
  head: { icon: "fa-solid fa-user", edge: 4.5, sharp: 2.4 },
  arm: { icon: "fa-solid fa-hand", edge: 3.5, sharp: 1.5 }
};

const HEAD = 1.5, SHIFT = 0.008, ARM = 2.4, HAND = 3.2; // degrees at an intensity of 1, the shift of the head is a share of its height
const FULL = 1.5, ELBOW = 3.5; // the shoulder swings no wider than at this intensity, or the arm would tear off the body: the rest goes to the elbow, degrees
const LATE = 0.8; // how far the hand is behind the arm, radians
const RHYTHM = [[6.7, 3.9, 0.4], [5.3, 3.1, 1.2], [6.1, 3.7, 3.4]]; // two waves of each limb, seconds, and where they begin

export const isLimb = ({ kind }) => Object.hasOwn(PARTS_OF_BODY, kind);

const within = (value, least, most) => Number.isFinite(value) && value >= least && value <= most;
const point = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => within(v, -8192, 8192));
const whole = (part) => !!part && typeof part === "object" && isLimb(part) && within(part.intensity, 0, 10) && within(part.speed, 0, 100) && point(part.root) && point(part.tip);
/** Whether the limbs of a .live.json file make sense: anyone may have edited it. */
export const sound = (limbs) => limbs == null || (Array.isArray(limbs.parts) && limbs.parts.length <= LIMBS && !!limbs.layers && within(limbs.solid ?? 1, 0.01, 1) && limbs.parts.every(whole));

export const blank = () => ({ limbsJoint: new Float32Array(LIMBS * 4).fill(1), limbsTurn: new Float32Array(LIMBS * 4), limbsHead: new Float32Array(LIMBS), limbsSolid: 1 });

/** Where the joints are. The angles are found when a frame is drawn. */
export function tuneLimbs({ parts, solid }, uniforms) {
  const { limbsJoint, limbsHead, limbsTurn } = uniforms;
  uniforms.limbsSolid = solid ?? 1;
  limbsTurn.fill(0);
  limbsJoint.fill(1); // none here
  for (const [i, { kind, root, tip }] of parts.entries()) {
    const near = Math.hypot(tip[0] - root[0], tip[1] - root[1]) < 1; // an arrow that has just been started
    limbsJoint.set([...root, ...near ? [root[0], root[1] + 1] : tip], i * 4);
    limbsHead[i] = kind === "head" ? 1 : 0;
  }
}

export function turnLimbs(parts, seconds, { limbsTurn }) {
  for (const [i, { kind, intensity, speed, root, tip }] of parts.entries()) {
    const [a, b, start] = RHYTHM[i], time = 2 * Math.PI * seconds * speed, k = intensity * Math.PI / 180, most = FULL * Math.PI / 180;
    const wave = (late) => 0.68 * Math.sin(time / a + start - late) + 0.32 * Math.sin(time / b + 2.1 * start - late);
    const nod = intensity * SHIFT * Math.hypot(tip[0] - root[0], tip[1] - root[1]);
    limbsTurn.set(kind === "head" ? [k * HEAD * wave(0), 0, nod * Math.sin(time / 8.3 + 2), nod * Math.sin(time / 5.9 + 1)]
      : [Math.min(k, most) * ARM * wave(0), k * HAND * wave(LATE), Math.max(k - most, 0) * ELBOW * wave(LATE / 2), 0], i * 4);
  }
}

export const GLSL = `
#ifdef LIMBS
uniform vec4 limbsJoint[${LIMBS}]; // neck or shoulder, crown or wrist
uniform vec4 limbsTurn[${LIMBS}]; // angle at the first joint, angle at the wrist, then the shift of a head or the angle at an elbow
uniform float limbsHead[${LIMBS}]; // 1 for a head: it turns as a whole, an arm bends
uniform float limbsSolid; // how solid the whole figure is: a ghost is not air
vec2 spin(vec2 r, float a) {
  float s = sin(a), c = cos(a);
  return vec2(c * r.x + s * r.y, c * r.y - s * r.x);
}
/** Where this point was before one limb moved, if the share k of the movement is felt here. */
vec2 back(vec2 p, int i, float k) {
  vec4 turned = limbsTurn[i] * k;
  vec2 root = limbsJoint[i].xy, tip = limbsJoint[i].zw, arm = tip - root;
  float far = length(arm), along = length(p - root) / far;
  p = root + spin(p - root - turned.zw * limbsHead[i], turned.x * max(limbsHead[i], smoothstep(-0.1, 0.75, along)));
  vec2 elbow = 0.5 * (root + tip);
  p = elbow + spin(p - elbow, turned.z * (1.0 - limbsHead[i]) * smoothstep(-0.1, 0.35, dot(p - elbow, arm) / (far * far)));
  return tip + spin(p - tip, turned.y * smoothstep(-0.15, 0.15, dot(p - tip, arm) / (far * far)));
}
float shown = 1.0; // 0 where nothing is left
float solid(vec2 p) { return textureLod(image, (p + 0.5) / size, imageLevel).a; }
float share(vec2 p, int i) { // how much this limb moves here
  vec3 all = mask(p, masksRows - 1.0);
  return i == 0 ? all.r : i == 1 ? all.g : all.b;
}
/** Where the picture had this point before the limbs moved. */
vec2 bend(vec2 p) {
  vec2 here = p;
  for (int i = 0; i < ${LIMBS}; i++) {
    if (limbsJoint[i] == vec4(1.0)) break; // no more of them
    float k = share(here, i);
    vec2 whole = back(here, i, 1.0);
    bool came = share(whole, i) > 0.95; // what the limb brings here, be it only the air around it
    float there = solid(whole);
    if (came && (there > 0.5 * limbsSolid || there > solid(back(p, i, k)))) { // it covers what was here, wherever another limb has gone
      p = whole;
      shown = 1.0;
      continue;
    }
    if (k > 0.003) {
      float first = share(back(p, i, k), i), second = share(back(p, i, first), i); // the share of the place it came from, not of this one
      if (abs(second - first) < 0.08) k = second;
      else if (min(solid(p), there) < 0.5 * limbsSolid) { // no such place: air beside the limb, and no scraps may show there
        if (!came && k > 0.5) shown = 0.0; // the limb has left, and its outline must not stay
        k = came ? 1.0 : 0.0;
      }
    }
    if (k > 0.003) p = back(p, i, k);
  }
  return p;
}
#endif
`;
