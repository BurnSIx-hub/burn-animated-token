import { DICE, GLSL as EFFECTS, defines } from "./effects.mjs";
import { GLSL as BLINK } from "./blink.mjs";
import { GLSL as LIMBS } from "./limbs.mjs";
import { GLSL as FINGERS } from "./fingers.mjs";
import { GLSL as RING, defines as definesRing } from "./ring.mjs";

/** Builds the shader of a live token. Only the parts the character has are compiled in. */
export const VERTEX = `#version 300 es
precision highp float;
in vec2 aVertexPosition;
in vec2 aUv;
out vec2 vUv;
uniform mat3 translationMatrix, projectionMatrix;
void main() {
  vUv = aUv;
  gl_Position = vec4((projectionMatrix * translationMatrix * vec3(aVertexPosition, 1.0)).xy, 0.0, 1.0);
}`;

/**
 * Coordinates are pixel numbers of the full picture, colours are premultiplied.
 * Every lookup names its mip level: inside branches the GPU cannot choose one by itself.
 * A part calls the one below it from a single place: the compiler copies the whole chain into every call.
 */
const HEAD = `
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 color;
uniform sampler2D image;
uniform vec2 size;
uniform float turn, level, imageLevel, inhale;
uniform vec4 breath;
uniform vec2 chest, spread;

vec2 at(vec2 p, vec4 r) { return (p - r.xy + 0.5) / r.zw; }
bool inside(vec2 u) { return u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0; }
vec4 pick(sampler2D t, vec2 u) { return textureLod(t, u, level); }

#if defined(PAINT) || defined(LIMBS)
uniform sampler2D masks; // the masks one under another: a video card takes 16 pictures at most, and they are all needed
uniform float masksRows;
vec3 mask(vec2 p, float row) {
  float edge = 0.5 * masksRows / float(textureSize(masks, 0).y);
  vec2 u = (p + 0.5) / size;
  return textureLod(masks, vec2(u.x, (clamp(u.y, edge, 1.0 - edge) + row) / masksRows), 0.0).rgb;
}
#endif

#ifdef PATCH
uniform sampler2D patchArt;
uniform vec4 patchBox;
#endif
vec4 still(vec2 p) {
#ifdef PATCH
  vec2 u = at(p, patchBox);
  if (inside(u)) return pick(patchArt, u);
#endif
  return textureLod(image, (p + 0.5) / size, imageLevel);
}
`;

const HAIR = `
#ifdef HAIR
uniform sampler2D hairBody, hairLock, hairMove, hairShade;
uniform vec4 hairBox, hairShadow;
uniform vec2 hairAmp, hairPhase;
vec4 hair(vec2 p) {
  vec4 base = still(p);
  vec2 u = at(p, hairBox);
  if (!inside(u)) return base;
  vec3 m = pick(hairMove, u).rgb;
  if (m.b < 0.002) return base;
  vec2 a = m.rg * hairAmp, p1 = -p.y / 95.0 + hairPhase, p2 = -p.y / 46.0 + p.x / 23.0 + 2.3 * hairPhase;
  vec2 d = vec2(dot(a, 0.8 * sin(turn + p1) + 0.28 * sin(2.0 * turn + p2)), 0.22 * dot(a, sin(turn + p1 + 1.3)));
  vec4 body = pick(hairBody, u), lock = pick(hairLock, at(p - d, hairBox));
  vec3 s = pick(hairShade, u).rgb; // pinned pixels, shadow of the body, shadow of the lock
  vec4 figure = mix(body * (1.0 - lock.a) + lock, body, s.r);
  float thrown = pick(hairShade, at(p - d - hairShadow.xy, hairBox)).b;
  float dark = hairShadow.w * (1.0 - (1.0 - s.g) * (1.0 - thrown));
  figure.a += dark * (1.0 - figure.a);
  return mix(base, figure, m.b);
}
#else
#define hair still
#endif

#ifdef FRINGE
uniform sampler2D fringeMove, fringeSkin;
uniform vec4 fringeBox;
uniform float fringeAmp, fringePhase;
float loose = 0.0; // how much of the pixel is a lock over the face: the lid goes under it
vec4 fringe(vec2 p) {
  vec4 src = hair(p);
  vec2 u = at(p, fringeBox);
  loose = 0.0;
  if (!inside(u)) return src;
  vec3 f = pick(fringeMove, u).rgb; // strength, hair, face
  loose = f.g;
  vec4 base = still(p), gap = abs(src - base);
  if (f.b > 0.5 && max(max(gap.r, gap.g), max(gap.b, gap.a)) < 0.12) src = base;
  float q = -p.y / 95.0 + p.x / 70.0 + fringePhase;
  float d = f.r * fringeAmp * (sin(turn + q) + 0.22 * sin(2.0 * turn + 2.0 * q + 1.0));
  if (abs(d) < 0.02) return src;
  vec2 from = p + vec2(-d, 0.35 * d);
  vec4 under = mix(vec4(pick(fringeSkin, u).rgb, 1.0), src, f.b);
  loose = pick(fringeMove, at(from, fringeBox)).g;
  return mix(under, hair(from), loose);
}
#else
#define fringe hair
#define loose 0.0
#endif
`;

const REST = `
#ifdef TAIL
uniform sampler2D tailMove;
uniform vec4 tailBox;
uniform float tailAmp, tailLag;
vec4 tail(vec2 p) {
  vec2 u = at(p, tailBox);
  if (inside(u)) {
    vec3 m = textureLod(tailMove, u, 0.0).rgb;
    p -= (m.rg * 255.0 - 128.0) / 127.0 * tailAmp * sin(turn - tailLag * m.b);
  }
  return blink(p);
}
#else
#define tail blink
#endif

#ifdef DROP
uniform vec4 dropA, dropB; // x, y of the sharp end, width, length
uniform vec2 dropAlpha;
vec4 drop(vec2 p, vec4 k) {
  vec2 q = p + 0.5 - k.xy;
  float r = k.z / 2.0, d = max(k.w - r, r * 1.01), s = r / d, c = sqrt(1.0 - s * s);
  vec2 a = vec2(abs(q.x), q.y);
  float t = a.x * s + a.y * c;
  float edge = t < 0.0 ? length(a) : t > d * c ? length(a - vec2(0.0, d)) - r : a.x * c - a.y * s;
  float px = exp2(level);
  float body = clamp(0.5 - edge / px, 0.0, 1.0);
  float inner = clamp((1.0 / (1.0 + exp(1.7 * edge / (r * 0.45))) - 0.45) * 2.2, 0.0, 1.0);
  float g = length((q - vec2(0.22 * r, d - 0.2 * r)) / vec2(0.2 * r, 0.35 * r));
  vec3 rgb = mix(mix(vec3(108.0, 134.0, 50.0), vec3(50.0, 74.0, 18.0), inner), vec3(236.0, 242.0, 206.0), smoothstep(1.5, 0.5, g));
  return vec4(rgb / 255.0, 1.0) * body;
}
vec4 drops(vec2 p) {
  vec4 c = tail(p);
  c += drop(p, dropA) * dropAlpha.x * (1.0 - c.a);
  if (dropAlpha.y > 0.0) c += drop(p, dropB) * dropAlpha.y * (1.0 - c.a);
  return c;
}
#else
#define drops tail
#endif

#ifdef CAPE
uniform sampler2D capeCloth, capeUnder, capeMove;
uniform vec4 capeBox;
uniform float capeAmp, capeRate, capeReach;
vec4 cape(vec2 p) {
  vec2 u = at(p, capeBox), m = inside(u) ? textureLod(capeMove, u, 0.0).rg : vec2(0.0);
  float a = m.r * capeAmp, q = capeRate * turn - m.g * capeReach;
  bool rests = a < 0.02, needed = rests;
#ifdef BLINK
  needed = rests || blinkShut > 0.0 || blinkGleam.y > 0.0; // the picture under the cape has the eyes open
#endif
  vec4 below = vec4(0.0);
  if (needed) below = drops(p);
  if (rests) return below;
  vec4 cloth = pick(capeCloth, at(p - a * vec2(sin(q), 0.8 * sin(q + 1.3)), capeBox));
  vec4 under = pick(capeUnder, u);
#ifdef BLINK
  under.rgb += lidded;
#endif
  return cloth + under * (1.0 - cloth.a);
}
#else
#define cape drops
#endif

#ifdef PAINT
uniform vec4 paintArrow[5]; // root, direction from the root to the tip
uniform vec4 paintMove[5]; // reach, turn, 1 / length, 1 for cloth
uniform vec4 paintWind[5]; // turns of four slow waves
uniform float paintGust[5]; // 0 is an even breeze, 1 is a wind that comes and goes
/** How far the paint moves this point. */
vec2 sway(vec2 p) {
  vec2 d = vec2(0.0);
  vec3 a = mask(p, 0.0), b = mask(p, 1.0); // how much each of the five painted areas moves here
  float weight[5] = float[5](a.r, a.g, a.b, b.r, b.g);
  for (int i = 0; i < 5; i++) {
    if (weight[i] < 0.003) continue;
    vec4 arrow = paintArrow[i], move = paintMove[i];
    vec2 r = p - arrow.xy, side = vec2(-arrow.w, arrow.z);
    float along = dot(r, arrow.zw), across = dot(r, side), gust = paintGust[i];
    // A gust runs from the root to the tip, and the locks do not keep step with each other
    vec4 wind = sin(paintWind[i] - along / 260.0);
    float force = 0.5 + 0.3 * wind.x + 0.2 * wind.y;
    float blow = mix(1.0, 0.3 + 1.9 * force * force, gust), lean = gust * (1.5 * force * force - 0.35) * (0.7 + 0.3 * wind.w);
    float w = move.y + gust * 0.9 / (1.0 + move.x / 20.0) * sin(across / 70.0 + 1.3 * sin(across / 131.0 + float(i)) + 0.8 * wind.z);
    float grow = weight[i] * move.x * smoothstep(0.0, 1.0, along * move.z);
    d += grow * lean * side + grow * blow * (move.w > 0.5
      ? side * (0.75 * sin(w - along / 130.0) + 0.3 * sin(2.0 * w - along / 70.0 + across / 60.0)) + arrow.zw * 0.3 * sin(w - along / 130.0 + 1.3)
      : side * (0.8 * sin(w - along / 95.0) + 0.28 * sin(2.0 * w - along / 46.0 + across / 40.0)) + arrow.zw * 0.22 * sin(w - along / 95.0 + 1.3));
  }
  return d;
}
#else
#define sway(p) vec2(0.0)
#endif

#ifdef HELD
uniform sampler2D heldMap;
uniform vec4 heldBox;
#endif
void main() {
  vec2 p = vUv * size - 0.5, place = p; // the ring does not breathe
  float u = clamp((breath.w - p.y) / (breath.w - breath.z), 0.0, 1.0);
  float off = (p.x - chest.x) / spread.x, band = (p.y - chest.y) / spread.y;
  vec2 d = vec2(-breath.y * off * exp(0.5 - off * off / 2.0 - band * band), breath.x * u * u * (3.0 - 2.0 * u));
#ifdef HELD
  vec2 h = at(p, heldBox);
  if (inside(h)) d *= 1.0 - textureLod(heldMap, h, 0.0).r;
#endif
  p += inhale * d;
#ifdef LIMBS
  p = bend(p); // hair, eyes and effects go with the head and the arms
#endif
  vec2 from = p - sway(p);
  color = cape(from);
#ifdef FINGERS
  color = fingers(color, from);
#endif
#ifdef LIMBS
  color *= shown;
#endif
#ifdef EFFECTS
  color = effects(color, p, from);
#endif
#ifdef RING
  vec4 front, back = ring(place, front);
#ifdef COVER
  float covered = covers(place);
  color.rgb *= 1.0 - covered * shade_(place);
  color = color * (1.0 - covered * front.a) + covered * front;
#endif
  color = min(color + over(front, back) * (1.0 - color.a), 1.0);
#endif
}`;

export const PARTS = ["patch", "hair", "fringe", "blink", "tail", "drop", "cape", "paint", "effects", "held", "limbs", "ring", "fingers"];

/** @param {object} data  The contents of a .live.json file */
export const fragment = (data) => `#version 300 es
${PARTS.filter((part) => data[part]).map((part) => `#define ${part.toUpperCase()}`).join("\n")}
${definesRing(data.ring)}
${defines(data.effects?.kinds ?? data.effects?.parts.map((part) => part.kind) ?? [])}
${HEAD}${DICE}${HAIR}${BLINK}${EFFECTS}${RING}${LIMBS}${FINGERS}${REST}`;
