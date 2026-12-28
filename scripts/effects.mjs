/** Glow, haze, fire and the like. Each is painted with the same brush as hair and cloth and drawn over the token or behind it. */

import { GLSL as FIRE } from "./fire.mjs";

export const EFFECTS = 6; // as many as the shader takes
const FADE = 10; // mask pixels over which an effect fades towards the edge of the picture

/**
 * `colour` is what the effect looks like until the user picks another one.
 * `rise` is how far above the paint it climbs, in mask pixels, `soft` is how soft the edge of the paint is.
 */
export const KINDS = {
  glow: { colour: "#ffd68a", icon: "fa-sun" },
  haze: { colour: "#c3cfde", icon: "fa-smog", soft: 9 },
  smoke: { colour: "#3a3640", icon: "fa-cloud", soft: 7, rise: 95 },
  fire: { colour: "#ff6a14", icon: "fa-fire", soft: 4, rise: 80 },
  sparks: { colour: "#ff7a1f", icon: "fa-burst", soft: 5, rise: 120 },
  shimmer: { colour: "#a9e4ff", icon: "fa-star", soft: 4 },
  lightning: { colour: "#7db8ff", icon: "fa-bolt", soft: 6 },
  bubbles: { colour: "#86d63c", icon: "fa-droplet", soft: 4, rise: 55 },
  snow: { colour: "#eef7ff", icon: "fa-snowflake", soft: 7 }
};
const ORDER = Object.keys(KINDS);

export const colourOf = ({ kind, colour }) => colour ?? KINDS[kind].colour;
export const isEffect = (area) => Object.hasOwn(KINDS, area.kind);

/** Paint of an effect → how much of it there is at each pixel. Unlike movement, it may leave the figure. */
export function spread(paint, width, height, { kind, scale, behind }, blur) {
  const { rise = 0, soft } = KINDS[kind];
  let out;
  if (kind === "glow") { // several widths together look like real light: bright near the source, fading slowly
    out = new Float32Array(paint.length);
    for (const [sigma, share] of [[2, 0.4], [7 * scale, 0.3], [20 * scale, 0.3]]) {
      const wide = blur(paint, width, height, sigma), most = wide.reduce((a, b) => Math.max(a, b), 0) || 1;
      for (let i = 0; i < out.length; i++) out[i] += wide[i] / most * share;
    }
  } else {
    const tall = Float32Array.from(paint), step = 1 / (rise * scale || 1);
    if (rise) for (let i = width * (height - 1) - 1; i >= 0; i--) tall[i] = Math.max(tall[i], tall[i + width] - step);
    // Behind the token only what sticks out is seen, so there it reaches further
    out = blur(tall, width, height, soft * (behind ? 2.2 : 1));
    if (behind) out = out.map((v) => Math.min(1, v * 1.8));
  }
  for (let y = 0, i = 0; y < height; y++) {
    const v = Math.min(y, height - 1 - y);
    for (let x = 0; x < width; x++, i++) out[i] *= Math.min(1, v / FADE, Math.min(x, width - 1 - x) / FADE);
  }
  return out;
}

/** What the shader needs to know about the effects. The time is added when a frame is drawn. */
export function tuneEffects(parts, uniforms) {
  uniforms.fxMove.fill(0);
  for (const [i, part] of parts.entries()) {
    if (!isEffect(part)) continue; // from a newer version: the rest of the token still moves
    const n = parseInt(colourOf(part).slice(1), 16);
    uniforms.fxColour.set([(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, part.behind ? 1 : 0], i * 4);
    uniforms.fxMove.set([part.reach, 0, part.scale, ORDER.indexOf(part.kind) + 1], i * 4);
  }
}

const within = (value, least, most) => Number.isFinite(value) && value >= least && value <= most;
export const sound = (part) => !!part && /^\w+$/.test(part.kind) && within(part.reach, 0, 20) && within(part.speed, 0, 100)
  && within(part.scale, 0.01, 20) && (part.colour == null || /^#[0-9a-f]{6}$/i.test(part.colour));

/** Only the kinds in use are compiled in. */
export const defines = (kinds) => ORDER.filter((kind) => kinds.includes(kind)).map((kind) => `#define FX_${kind.toUpperCase()} ${ORDER.indexOf(kind) + 1}`).join("\n");

/** Three random numbers for a cell. The ring needs them as well. */
export const DICE = `
#if defined(EFFECTS) || defined(RING)
vec3 dice(vec2 cell, float salt) {
  uvec3 v = uvec3(ivec3(ivec2(floor(cell)), int(salt))) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) / 4294967295.0;
}
#endif
`;

/** Every kind gives a premultiplied colour. With less opacity than colour it adds light, with more it covers. */
export const GLSL = `
#ifdef EFFECTS
uniform sampler2D effectsMaskA, effectsMaskB; // how much of each of the six effects there is
uniform vec4 fxColour[6]; // colour, 1 if behind the token
uniform vec4 fxMove[6]; // strength, seconds, size, kind
uniform float fxCount; // how many effects there are

float grain(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dice(i, 0.0).x, dice(i + vec2(1.0, 0.0), 0.0).x, f.x), mix(dice(i + vec2(0.0, 1.0), 0.0).x, dice(i + 1.0, 0.0).x, f.x), f.y);
}
float cloud(vec2 p) {
  float sum = 0.0, k = 0.5;
  for (int i = 0; i < 4; i++) { sum += k * grain(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; k *= 0.5; }
  return sum / 0.9375;
}
float mask(int n, vec2 p) {
  vec2 u = (p + 0.5) / size;
  if (!inside(u)) return 0.0;
  return n < 3 ? textureLod(effectsMaskA, u, 0.0)[n] : textureLod(effectsMaskB, u, 0.0)[n - 3];
}
// One small thing per cell of a drifting grid. Gives the way to its middle in cells, its luck, and how much paint there is under it
bool speck(int n, vec2 p, float cell, vec2 drift, float share, float sway, float salt, out vec2 way, out vec3 luck, out float there) {
  float column = floor(p.x / cell);
  vec2 q = p / cell - drift * (0.7 + 0.6 * dice(vec2(column, 7.0), salt).x);
  vec2 id = vec2(column, floor(q.y));
  luck = dice(id, salt);
  if (luck.z > share) return false;
  vec2 middle = vec2(0.5 + (luck.x - 0.5) * 0.4 + sway * sin(q.y * 2.0 + luck.y * 6.3), 0.5 + (luck.y - 0.5) * 0.3);
  way = vec2(fract(p.x / cell), fract(q.y)) - middle;
  there = mask(n, p - way * cell);
  luck.z /= share;
  return there > 0.02;
}
${FIRE}
vec4 effect(int n, vec2 p, vec2 pinned, vec4 under) {
  vec3 tone = fxColour[n].rgb;
  float force = fxMove[n].x, t = fxMove[n].y, s = fxMove[n].z, px = exp2(level);
  int kind = int(fxMove[n].w);
  vec3 pale = mix(tone, vec3(1.0), 0.7);
#ifdef FX_GLOW
  if (kind == FX_GLOW) {
    float m = mask(n, pinned) * force * (0.86 + 0.14 * sin(1.6 * t));
    float shine = dot(under.rgb, vec3(0.3, 0.6, 0.1));
    vec3 light = mix(tone, pale, smoothstep(0.75, 1.3, m)) * m;
    return vec4(light * mix(0.8, 0.3 + 0.9 * shine, under.a), 0.35 * min(m, 1.0) * (1.0 - under.a));
  }
#endif
  float m = mask(n, p);
#ifdef FX_HAZE
  if (kind == FX_HAZE) {
    if (m < 0.004) return vec4(0.0);
    vec2 q = p / (230.0 * s) + vec2(-0.13 * t, 0.02 * t);
    float c = cloud(q + 1.4 * vec2(cloud(q * 0.8 + 0.06 * t), cloud(q * 0.8 + 9.1 - 0.05 * t)));
    float a = clamp(m * smoothstep(0.3, 0.72, c) * force * 0.85, 0.0, 1.0);
    return vec4(tone * (0.82 + 0.3 * c), 1.0) * a;
  }
#endif
#ifdef FX_SMOKE
  if (kind == FX_SMOKE) {
    if (m < 0.004) return vec4(0.0);
    vec2 q = p / (150.0 * s) + vec2(0.25 * sin(0.4 * t + p.y / 300.0), 0.42 * t);
    float c = cloud(q + 0.9 * vec2(cloud(q * 1.3 - 0.1 * t), 0.0));
    float a = clamp(smoothstep(0.62 - 0.5 * m, 1.02 - 0.42 * m, c) * smoothstep(0.0, 0.35, m) * force * 0.9, 0.0, 1.0);
    return vec4(tone * (0.6 + 0.9 * c), 1.0) * a;
  }
#endif
#ifdef FX_FIRE
  if (kind == FX_FIRE) return m < 0.002 ? vec4(0.0) : fire(n, m, p, tone, force, t, s);
#endif
  vec4 sum = vec4(0.0);
  vec2 way; vec3 luck; float there;
#ifdef FX_SPARKS
  if (kind == FX_SPARKS) {
    // The air carries them along winding paths
    vec2 q = p + vec2(sin(p.y / (150.0 * s) + 0.9 * t) + 0.5 * sin(p.y / (61.0 * s) - 1.7 * t), 0.0) * 26.0 * s;
    float lean = 26.0 * (cos(p.y / (150.0 * s) + 0.9 * t) / 150.0 + 0.5 * cos(p.y / (61.0 * s) - 1.7 * t) / 61.0);
    for (int k = 0; k < 4; k++) {
      float cell = (48.0 + 38.0 * float(k)) * s, up = (5.4 - 1.0 * float(k)) * t;
      if (!speck(n, q, cell, vec2(0.0, -up), 0.6, 0.1, float(k), way, luck, there)) continue;
      // Few of them get high, and those have cooled down
      if (0.12 + luck.x * 0.88 > there) continue;
      float life = smoothstep(0.0, 0.8, there), beat = 0.7 + 0.3 * sin(17.0 * t + 40.0 * luck.y);
      // Most are tiny, a few are bright and leave a thin trail
      float big = luck.z * luck.z, thick = max(cell * (0.021 + 0.027 * big) * (0.5 + 0.5 * life), 0.9 * px);
      vec2 w = way * cell;
      w.x += lean * w.y;
      float along = w.y > 0.0 ? w.y / (cell * (0.09 + 0.25 * big)) : -w.y / thick, d = length(vec2(w.x / (thick * (1.0 - 0.6 * min(along, 1.0) * step(0.0, w.y))), along));
      float core = smoothstep(1.0, 0.35, d), round_ = length(way * cell) / thick;
      float halo = (0.25 + 0.35 * big) * exp(-round_ * round_ / 11.0) * smoothstep(0.38, 0.15, max(abs(way.x), abs(way.y)));
      vec3 ember = pow(max(tone, 0.004), vec3(mix(1.5, 0.14, core * (0.35 + 0.65 * life) * (0.6 + 0.4 * big))));
      float a = beat * force * smoothstep(0.05, 0.3, there);
      sum += vec4((ember * core * 1.2 + tone * halo) * a, min((core + halo * 0.5) * a, 1.0));
    }
  }
#endif
#ifdef FX_SHIMMER
  if (kind == FX_SHIMMER) for (int k = 0; k < 2; k++) {
    float cell = (74.0 + 46.0 * float(k)) * s, turn_ = t * 0.45;
    vec2 g = p / cell + 0.37 * float(k), id = floor(g);
    float shift = dice(id, 40.0 + float(k)).x, life = fract(turn_ + shift);
    luck = dice(id, 50.0 + float(k) + 2.0 * mod(floor(turn_ + shift), 64.0));
    if (luck.z > 0.55) continue;
    way = fract(g) - 0.5 - (luck.xy - 0.5) * 0.4;
    there = mask(n, p - way * cell);
    float beat = sin(3.1416 * life), r = 0.28 * beat * (0.6 + 0.4 * luck.x);
    vec2 w = abs(way);
    float thin = 0.012 + 0.6 * px / cell;
    float star = max(smoothstep(r, 0.0, w.x) * smoothstep(thin * 2.0, 0.0, w.y), smoothstep(r, 0.0, w.y) * smoothstep(thin * 2.0, 0.0, w.x));
    float d = length(way), core = exp(-d * d / (0.0016 + 0.0004 * beat)), halo = 0.3 * exp(-d * d / 0.012);
    float a = (star + core + halo) * beat * there * force;
    sum += vec4(mix(tone, vec3(1.0), clamp(star + core, 0.0, 1.0) * 0.7) * a, 0.45 * min(a, 1.0));
  }
#endif
#ifdef FX_LIGHTNING
  if (kind == FX_LIGHTNING) {
    if (m < 0.004) return vec4(0.0);
    // The bolts crawl and glow evenly: flashes look worse and are dangerous for some people
    float wide = 120.0 * s, thick = max(1.6, px);
    for (int k = 0; k < 2; k++) {
      float far = abs(cloud(p / wide + vec2(23.0 * float(k), 0.09 * t)) - 0.5) * wide, bolt = smoothstep(1.9 * thick, 0.2 * thick, far);
      float a = (0.8 * bolt + 0.4 * exp(-far / (8.0 * s))) * smoothstep(0.05, 0.6, m) * force;
      sum += vec4(mix(tone, vec3(1.0), 0.6 * bolt * bolt) * a, 0.5 * min(a, 1.0));
    }
  }
#endif
#ifdef FX_BUBBLES
  if (kind == FX_BUBBLES) for (int k = 0; k < 3; k++) {
    float cell = (46.0 + 24.0 * float(k)) * s;
    if (!speck(n, p, cell, vec2(0.0, -(0.85 - 0.16 * float(k)) * t), 0.4, 0.1, 20.0 + float(k), way, luck, there)) continue;
    float r = (0.1 + 0.11 * luck.x) * smoothstep(0.0, 0.3, there), d = length(way), e = px / cell + 0.01;
    float body = smoothstep(r + e, r - e, d), rim = body * smoothstep(r * 0.55, r, d);
    float spot = min(force, 1.0) * smoothstep(r * 0.3 + e, r * 0.1, length(way + r * vec2(0.35, 0.38)));
    float a = clamp((0.28 * body + 0.62 * rim) * force, 0.0, 1.0);
    vec4 one = vec4(tone * (0.75 + 0.35 * rim) * a + spot * 0.75 * body, max(a, spot * 0.75 * body));
    sum = one + sum * (1.0 - one.a);
  }
#endif
#ifdef FX_SNOW
  if (kind == FX_SNOW) for (int k = 0; k < 3; k++) {
    float cell = (32.0 + 20.0 * float(k)) * s;
    if (!speck(n, p, cell, vec2(0.0, (0.9 + 0.1 * float(k)) * t), 0.5, 0.14, 30.0 + float(k), way, luck, there)) continue;
    float r = 0.07 + 0.07 * luck.x, a = clamp(smoothstep(r + px / cell, r * 0.25, length(way)) * there * force, 0.0, 1.0);
    sum += vec4(tone, 1.0) * a * 0.95;
  }
#endif
  return vec4(sum.rgb, min(sum.a, 1.0));
}

vec4 effects(vec4 token, vec2 p, vec2 pinned) {
  vec4 back = vec4(0.0), front = vec4(0.0);
  for (int n = 0; n < int(fxCount); n++) {
    if (fxMove[n].w < 0.5 || fxMove[n].x <= 0.0) continue;
    bool behind = fxColour[n].a > 0.5;
    vec4 e = effect(n, p, pinned, behind ? vec4(0.0) : token);
    if (behind) back = e + back * (1.0 - e.a);
    else front = e + front * (1.0 - e.a);
  }
  return min(front + (token + back * (1.0 - token.a)) * (1.0 - front.a), 1.0);
}
#endif
`;
