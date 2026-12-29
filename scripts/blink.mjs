/** Blinking: when the eyes close, what the numbers of an eye mean to the shader, and the shader itself. */

export const EYES = 4; // as many as the shader takes
export const STRANDS = 6; // locks of hair over an eye, each takes a while to study
export const SHEET = 160, ZOOM = 80; // side of the sheet of an eye in pixels, and pixels in the width of an eye
export const LEFT = -0.5, ABOVE = 0.55; // the sheet starts this far from the inner corner and above the upper lid, in widths of the eye
const VECTORS = 9; // vec4 for each eye
const PERIOD = 4.4; // seconds, there is a blink in each
const CLOSE = 0.09, HOLD = 0.035, OPEN = 0.2, TWICE = 0.38; // seconds
const COLOURS = ["fold", "foldOut", "cheek", "cheekOut", "lash"];

const ramp = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

/** The frame of an eye: `s` goes from the inner corner to the outer one, `h` down, both in widths of the eye. */
export function frame({ inner, outer, top, bottom }) {
  const dx = outer[0] - inner[0], dy = outer[1] - inner[1], w = Math.hypot(dx, dy) || 1, x = [dx / w, dy / w];
  const flip = (bottom[0] - top[0]) * -x[1] + (bottom[1] - top[1]) * x[0] < 0 ? -1 : 1, y = [-x[1] * flip, x[0] * flip];
  const to = (p) => { const a = p[0] - inner[0], b = p[1] - inner[1]; return [(a * x[0] + b * x[1]) / w, (a * y[0] + b * y[1]) / w]; };
  const from = (s, h) => [inner[0] + (s * x[0] + h * y[0]) * w, inner[1] + (s * x[1] + h * y[1]) * w];
  const [su, hu] = to(top), [sl, hl] = to(bottom), within = (s) => Math.min(0.9, Math.max(0.1, s));
  return { w, x, y, flip, to, from, su: within(su), hu: Math.min(hu, -0.02), sl: within(sl), hl: Math.max(hl, 0) };
}

/** Whether the part of a file about blinking makes sense. Without it the rest of the token still moves. */
export function sound(blink) {
  if (blink == null) return true;
  const number = Number.isFinite, list = (v, n, good = number) => Array.isArray(v) && v.length === n && v.every(good);
  const within = (most) => (v) => number(v) && v >= 0 && v <= most;
  return Array.isArray(blink.parts) && blink.parts.length > 0 && blink.parts.length <= EYES && !!blink.layers?.Map
    && within(3)(blink.rate) && blink.rate > 0 && (blink.gleam == null || within(1)(blink.gleam))
    && blink.parts.every((eye) => eye && ["inner", "outer", "top", "bottom"].every((key) => list(eye[key], 2)) && within(1)(eye.lid) && within(1)(eye.grain)
      && (eye.iris == null || list(eye.iris, 4, (v) => number(v) && Math.abs(v) < 4))
      && COLOURS.every((key) => list(eye[key], 3, within(1))) && Array.isArray(eye.strands) && eye.strands.length <= STRANDS
      && eye.strands.every((line) => Array.isArray(line) && line.length <= 64 && line.every((p) => list(p, 2))));
}

export const blank = () => ({ blinkEye: new Float32Array(EYES * VECTORS * 4), blinkCount: 0, blinkShut: 0, blinkSeen: 1, blinkGleam: [0, 0] });

export function tuneBlink(parts, uniforms) {
  uniforms.blinkCount = parts.length;
  for (const [i, eye] of parts.entries()) {
    const { w, x, flip, su, hu, sl, hl } = frame(eye);
    uniforms.blinkEye.set([...eye.inner, ...x, w, flip, su, sl, hu, hl, eye.lid, hu - ABOVE,
      ...COLOURS.flatMap((key, n) => [...eye[key], n ? 0 : eye.grain]), ...(eye.iris ?? [0, 0, 0, 1])], i * VECTORS * 4);
  }
}

/** The same number for the same question, from 0 to 1. */
export function chance(...of) {
  let hash = 0x811c9dc5;
  for (const n of of) for (let v = Math.round(n * 8) | 0, i = 0; i < 4; i++) hash = Math.imul(hash ^ (v >> (i * 8) & 255), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32;
}

/**
 * How far the eyes are closed at this moment, 0–1. Every character has moments of its own.
 * @param {number} seen  Screen pixels in the width of the eye. The smaller the drawing, the longer the gesture must last to be noticed
 */
export function shut(seconds, { parts, rate }, seen) {
  if (!parts.length) return 0;
  const period = PERIOD / rate, turn = Math.floor(seconds / period), [x, y] = parts[0].inner;
  const slow = 1 - ramp(4, 10, seen), close = CLOSE * (1 + 0.3 * slow), hold = HOLD + 0.1 * slow, open = OPEN * (1 + 0.4 * slow);
  const once = (t) => t <= 0 ? 0 : t < close ? ramp(0, close, t) : t < close + hold ? 1 : 1 - ramp(0, open, t - close - hold);
  const start = 0.1 + chance(turn, x, y) * Math.max(0, period - 1.2), t = seconds - turn * period - start;
  return Math.max(once(t), chance(turn, y, x) < 0.15 ? once(t - TWICE) : 0);
}

/** Where on the iris the light lies now, as an angle, and how strong it is. It wanders and never quite repeats itself. */
export function gleam(seconds, { gleam: force = 0 }) {
  const wave = (speed, shift) => Math.sin((seconds * speed + shift) % (2 * Math.PI));
  return [Math.PI / 2 + 1.1 * wave(0.43, 0) + 0.7 * wave(0.27, 1.9), force * (0.8 + 0.2 * wave(0.61, 0.7))];
}

/**
 * The sheet of an eye holds two pictures side by side: the skin without upper lashes,
 * and three masks: what to cover with that skin, the lashes, hair hanging over the eye.
 */
export const GLSL = `
#ifdef BLINK
uniform sampler2D blinkMap;
uniform vec4 blinkEye[${EYES * VECTORS}];
uniform float blinkShut, blinkSeen;
uniform vec2 blinkGleam; // angle of the light in the eyes, its strength
uniform int blinkCount;
float ramp(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float arch(float s, float top) { float k = s < top ? (top - s) / top : (s - top) / (1.0 - top); return 1.0 - k * k; }
float bright(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
vec3 sheet(int eye, float side, vec2 at, float blur) {
  vec2 texel = clamp(at * ${ZOOM}.0, 4.0, ${SHEET - 4}.0) + vec2(side, float(eye)) * ${SHEET}.0;
  return textureLod(blinkMap, texel / vec2(textureSize(blinkMap, 0)), blur).rgb;
}
/** The still picture, blurred to a given level. */
vec4 soft(vec2 p, float lod) {
  float more = max(0.0, lod - level);
#ifdef PATCH
  vec2 u = at(p, patchBox);
  if (inside(u)) return textureLod(patchArt, u, level + more);
#endif
  return textureLod(image, (p + 0.5) / size, imageLevel + more);
}
vec3 lidded = vec3(0.0); // what the lids have changed in the pixel
vec4 blink(vec2 p) {
  vec4 c = fringe(p), bare = c, open = c;
  lidded = vec3(0.0);
  if (blinkShut <= 0.0 && blinkGleam.y <= 0.0) return c;
  for (int i = 0; i < ${EYES}; i++) {
    if (i >= blinkCount) break;
    vec4 a = blinkEye[i * ${VECTORS}], b = blinkEye[i * ${VECTORS} + 1], e = blinkEye[i * ${VECTORS} + 2];
    float w = b.x, seen = w * blinkSeen;
    vec2 down = vec2(-a.w, a.z) * b.y, r = p + 0.5 - a.xy;
    float s = dot(r, a.zw) / w, h = dot(r, down) / w;
    if (s < ${LEFT} || s > ${LEFT + SHEET / ZOOM} || h < e.w || h > e.w + max(${(SHEET / ZOOM).toFixed(1)}, e.y - e.x + 1.0)) continue;
    vec4 iris = blinkEye[i * ${VECTORS} + 8];
    if (blinkGleam.y > 0.0 && iris.z > 0.0) {
      vec2 k = (r - (iris.x * a.zw + iris.y * down) * w) / (iris.z * w);
      float d = length(k), t = clamp(s, 0.0001, 0.9999), haze = 0.5 * exp2(level) / w;
      float within_ = ramp(-0.01 - haze, 0.03 + haze, h - e.x * arch(t, b.z)) * ramp(-0.01 - haze, 0.03 + haze, e.y * arch(t, b.w) - h) * step(0.0, s) * step(s, 1.0);
      if (d < 1.1 && within_ > 0.0) {
        // The light makes the colour of the iris itself brighter, so the pupil and the lashes stay dark
        float lit = exp(2.4 * (dot(k / max(d, 0.001), vec2(cos(blinkGleam.x), sin(blinkGleam.x))) - 1.0)) * ramp(0.2, 0.55, d) * ramp(1.08, 0.82, d);
        float hoop = (d - 0.52) / 0.15, more = blinkGleam.y * within_ * (1.0 - loose) * (1.9 * lit + 0.45 * exp(-hoop * hoop));
        float value = bright(c.rgb) - 0.3 * (max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)));
        more *= ramp(iris.w * 1.05, iris.w * 0.7, value); // the white of the eye does not shine
        if (more > 0.002) {
          more *= 1.0 - sheet(i, 1.0, vec2(s - ${LEFT}, h - e.w), clamp(level + log2(${ZOOM}.0 / w), 0.0, 3.0)).b;
          vec3 tone = c.rgb / max(max(c.r, max(c.g, c.b)), 0.02);
          c.rgb = min(c.rgb * (1.0 + more) + tone * tone * 0.1 * more * c.a, vec3(c.a));
          open.rgb = c.rgb;
        }
      }
    }
    float close = blinkShut * ramp(2.2, 3.0, seen); // an eye of two pixels does not blink
    if (close <= 0.0) continue;
    float big = 1.0 - ramp(4.0, 10.0, seen), pixel = 1.0 / seen, edge = 0.6 * exp2(level) / w;
    vec2 at = vec2(s - ${LEFT}, h - e.w);
    float blur = clamp(level + log2(${ZOOM}.0 / w), 0.0, 3.0), begun = ramp(0.0, 0.12, close);
    float t = clamp(s, 0.0001, 0.9999), upper = e.x * arch(t, b.z), lower = e.y * arch(t, b.w) + 0.07 * big;
    float lid = mix(upper, lower, close), middle = 1.0 - (2.0 * t - 1.0) * (2.0 * t - 1.0);
    float fold = upper - (e.z + 0.05 * big) * sqrt(middle), v = clamp((h - fold) / max(lid - fold, 0.001), 0.0, 1.0);
    // The lid: from the colour of the fold to that of the cheek, darker towards the corners
    float side = ramp(0.15, 0.85, t);
    vec3 above = mix(blinkEye[i * ${VECTORS} + 3].rgb, blinkEye[i * ${VECTORS} + 4].rgb, side);
    vec3 below = mix(blinkEye[i * ${VECTORS} + 5].rgb, blinkEye[i * ${VECTORS} + 6].rgb, side), lash = blinkEye[i * ${VECTORS} + 7].rgb;
    vec3 skin = mix(above * 0.97, mix(above * 0.42 + below * 0.53, below, 0.6 * big), ramp(0.05, 0.75, v));
    float bulge = (v - 0.55) / 0.22;
    skin *= 1.0 - 0.22 * (1.0 - ramp(0.0, 0.3, t) * ramp(1.0, 0.7, t)) * (1.0 - big);
    skin *= 1.0 + 0.07 * exp(-bulge * bulge) * middle - 0.12 * (1.0 - big) * ramp(0.72, 1.0, v);
    // Brush strokes, fur or scales from a strip under the eye ride on the lid
    float strip = mod(h - e.x + e.z + (1.0 - close) * (e.y - e.x), 0.38), join = ramp(0.24, 0.38, strip), grain = 0.0, whole = 1.0;
    for (int k = 0; k < 2; k++) {
      vec2 from = a.xy - 0.5 + (s * a.zw + (e.y + 0.26 + strip - 0.38 * float(k)) * down) * w;
      vec4 fine = soft(from, 0.0), rough = soft(from, log2(0.15 * w));
      grain += (k == 0 ? 1.0 - join : join) * (bright(fine.rgb) + 0.03) / (bright(rough.rgb) + 0.03);
      whole = min(whole, step(0.9, rough.a));
    }
    skin *= 1.0 + blinkEye[i * ${VECTORS} + 3].w * (clamp(grain, 0.55, 1.6) - 1.0) * ramp(0.0, 0.25, v) * (1.0 - 0.6 * ramp(0.8, 1.0, v)) * whole;
    // The open lashes go, the lid throws its shadow on the eye and covers it
    vec3 mask = sheet(i, 1.0, at, blur), now = mix(c.rgb, sheet(i, 0.0, at, blur) * c.a, mask.r * begun * 0.92);
    if (h > lid && h < lower + 0.02 && s > 0.0 && s < 1.0) now *= 1.0 - 0.4 * sqrt(close) * exp((lid - h) / 0.07);
    float cover = ramp(-0.07, 0.09, h - fold) * ramp(edge, -edge, h - lid) * ramp(0.0, 0.16, s) * ramp(1.0, 0.84, s) * ramp(0.0, 0.22, close);
    now = mix(now, skin * c.a, cover);
    float thick = max(0.016 + 0.026 * middle, 0.42 * pixel * sqrt(middle)), fuzzy = max(0.025 + 0.25 * pixel * big, edge);
    float line = ramp(thick + fuzzy, thick - 0.7 * fuzzy, abs(h - lid + 0.008)) * ramp(-0.01, 0.1, s) * ramp(1.01, 0.9, s) * ramp(0.0, 0.2, close);
    now = mix(now, lash * c.a, 0.92 * line);
    // The lashes ride on the edge of the lid and turn from up to down
    float turned = 1.0 - 1.75 * close;
    turned = (turned < 0.0 ? -1.0 : 1.0) * max(abs(turned), 0.16);
    float up = (h - lid) / turned;
    if (up < 0.05 && upper + up > e.w + 0.05) now = mix(now, lash * c.a, 0.95 * begun * sheet(i, 1.0, vec2(at.x, upper + up - e.w), blur).g);
    c.rgb = mix(now, open.rgb, max(mask.b, loose));
  }
  lidded = c.rgb - bare.rgb;
  return c;
}
#else
#define blink fringe
#endif
`;
