/** Six wings of a seraph on a golden band: they fold and unfold from the sun down, and holy fire runs through the feathers. The picture holds the band, one wing in the empty middle,
 * two loose feathers and the sun in its corners. The map is the same picture ablaze. */
export const WINGS = `
#ifdef RING_WINGS
#define DEEP
#define COVER
#define SHADE smoothstep(0.87, 0.845, length(q)) // the corners of the picture are not a part of the ring
const vec3 SKY0 = vec3(0.03, 0.026, 0.07), SKY1 = vec3(0.2, 0.13, 0.17);
const vec2 PIVOT = vec2(-0.41754, 0.36372), CROWN = vec2(0.0, -0.735); // the wing in the picture is bent round this point; the place of the sun
const float FAR = 0.80693, BEATS = 4.0; // how far its front edge is from there; beats in a turn
/** How far a pair of wings has opened: the upper ones begin. */
float opened(float n, float t) {
  float u = fract(BEATS * t), late = 0.045 * n, go = u - 0.05 - late;
  float o = smoothstep(0.0, 0.17, go) * smoothstep(0.84 + 0.4 * late, 0.52 + 0.4 * late, u);
  o += 0.09 * sin(TAU * go * 7.0) * exp(-max(go - 0.13, 0.0) / 0.06) * smoothstep(0.1, 0.17, go); // the feathers spring back a little
  return o + 0.05 * sin(TAU * (12.0 * t - 0.13 * n)) + 0.05;
}
/** How bright the fire is so far from the sun, 0 above and 1 below: it runs down and dies away slowly. */
float ablaze(float far, float t, out float crest) {
  float u = fract(BEATS * t), front = 1.55 * smoothstep(0.02, 0.4, u) - 0.12, from = front - far;
  crest = exp(-from * from / 0.006) * smoothstep(0.03, 0.08, u) * smoothstep(0.5, 0.36, u);
  return smoothstep(0.0, 0.2, from) * smoothstep(0.92, 0.5, u - 0.06 * far);
}
/** Where in the picture the wing is that begins at this angle: its feathers turn about the shoulder. Then how far along it, how deep in it. */
vec2 plume(vec2 q, float root, float n, float t, out vec2 at) {
  float o = opened(n, t), wide = 0.835 + 0.045 * o, bend = 1.0 - 0.21 * o, R = wide / bend;
  vec2 way = vec2(sin(root), -cos(root)), v = q - way * (wide - R);
  float turn_ = atan(way.x * v.y - way.y * v.x, dot(way, v)), s = turn_ * R / wide, deep = (R - length(v)) / ((0.5 + 0.21 * o) * wide);
  at = vec2(9.0);
  if (abs(turn_) > 2.2 || deep < -0.08 || deep > 0.62) return vec2(9.0);
  s = s / 0.86 - (0.42 - 0.3 * o) * deep;
  // Every feather stirs, the tips most of all
  float loose_ = smoothstep(0.25, 1.4, s) + 0.7 * smoothstep(0.15, 0.4, deep);
  s += 0.011 * loose_ * sin(TAU * (2.2 * s + 1.4 * deep - 14.0 * t + 0.3 * n));
  deep += 0.007 * loose_ * sin(TAU * (3.4 * s - 19.0 * t + 0.4 * n));
  at = vec2(s, deep);
  vec2 from = PIVOT + FAR * (1.0 - deep) * vec2(sin(s), -cos(s));
  return dot(from, from) < 0.247 ? from : vec2(9.0);
}
/** One of the wings. What is dark is the shadow of those above it. */
vec4 pinion(vec2 q, float side, float root, float n, float t, inout float dark) {
  vec2 at, from = plume(vec2(q.x * side, q.y), root, n, t, at);
  if (from.x > 5.0) return vec4(0.0);
  vec4 made = at_(ringArt, from, 0.35);
  float under = dark, crest;
  dark *= 1.0 - 0.6 * at_(ringArt, from, 4.2).a;
  if (made.a <= 0.0) return vec4(0.0);
  float power = ablaze((root + 0.86 * at.x) / 3.1416, t, crest), run = 0.5 + 0.5 * sin(TAU * (1.6 * at.x + 0.8 * at.y - 18.0 * t));
  vec3 calm = plain(made), lit = lit_(at_(ringMap, from, 0.35).rgb, vec3(0.05, 0.07, 0.05));
  float glint = 0.16 * run * run * run * (1.0 - power); // between the beats the light only wanders through the feathers
  vec3 c = mix(calm * vec3(0.96, 0.95, 0.94), lit, clamp(power * (0.8 + 0.2 * run) + glint + 0.6 * crest, 0.0, 1.0));
  c = toned(clamp(c, 0.0, 1.0));
  c = lit_(c, c * c * (0.22 * power * run + 0.6 * crest));
  c = lit_(c, toned(vec3(1.0, 0.6, 0.2)) * 0.35 * crest);
  return vec4(clamp(c * mix(under, 1.0, 0.25 * power), 0.0, 1.0), 1.0) * made.a;
}
/** Loose feathers leave the wings when they open, and sink. */
vec4 falling(vec2 q, float t, float n) {
  float every = BEATS * t - 0.12 - 0.05 * n, beat = whole(floor(every), BEATS), u = fract(every) / 0.8;
  if (u > 1.0) return vec4(0.0);
  vec3 luck = dice(vec2(beat, n), 51.0), more = dice(vec2(beat, n), 57.0);
  float side = whole(n, 2.0) * 2.0 - 1.0, root = 0.45 + 1.35 * luck.x, far = 0.74 + 0.1 * luck.y, sway = sin(TAU * (1.5 * u + luck.z));
  vec2 place = far * vec2(sin(root), -cos(root)) + vec2(0.05 * smoothstep(0.0, 0.2, u) + 0.055 * sway, 0.62 * u * (0.55 + 0.45 * u) - 0.05 * sin(3.14 * min(u * 4.0, 1.0)));
  place.x *= side;
  vec2 v = q - place;
  if (dot(v, v) > 0.0195) return vec4(0.0);
  float a = side * (0.9 * cos(TAU * (1.5 * u + luck.z)) + 1.9 + 1.2 * (more.x - 0.5)), size = 0.85 + 0.35 * more.y;
  v = vec2(cos(a) * v.x + sin(a) * v.y, cos(a) * v.y - sin(a) * v.x) / size;
  v.x /= 0.72 + 0.28 * sin(TAU * (2.0 * u + more.z)); // it turns over as it falls
  if (dot(v, v) > 0.0131) return vec4(0.0);
  vec2 from = v + vec2(more.z > 0.45 ? 0.78 : -0.78, -0.78);
  vec4 made = at_(ringArt, from, 0.5);
  vec3 c = plain(made), warm = c * vec3(1.0, 0.8, 0.45);
  c = toned(lit_(mix(c, warm, smoothstep(0.5, 0.0, u)), vec3(1.0, 0.62, 0.2) * 0.45 * smoothstep(0.35, 0.0, u)));
  return vec4(clamp(c, 0.0, 1.0), 1.0) * made.a * smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.72, u) * smoothstep(1.0, 0.92, length(q));
}
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  float down = acos(clamp(-q.y / max(D, 0.001), -1.0, 1.0)) / 3.1416, crest, power = ablaze(down, t, crest), u = fract(BEATS * t);
  float flare = smoothstep(0.0, 0.06, u) * (0.35 * exp(-max(u - 0.06, 0.0) / 0.09) + 0.65 * smoothstep(0.95, 0.45, u));
  vec2 to_ = q - CROWN;
  float r = length(to_), turn_ = atan(to_.y, to_.x) / TAU;
  // Light of the sun falls into the ring, the burning wings shine all round
  float rays = looped(vec2(fract(turn_ + t) * 46.0, 11.0), 46.0, 81.0) * looped(vec2(fract(turn_ - 2.0 * t) * 29.0, 23.0), 29.0, 82.0) * 2.6;
  float inside_ = D < INNER ? mix(ringBack, 1.0, 0.3) : 1.0;
  float beams = (exp(-r / 0.1) * 0.7 + exp(-r / (0.26 + 0.22 * flare)) * rays * 0.75) * (0.3 + 0.8 * flare) * smoothstep(1.3, 0.5, r) * smoothstep(1.0, 0.8, D);
  float edge = D < INNER ? INNER - D : max(D - 0.86, 0.0), halo = (0.1 + 0.62 * power + 0.5 * crest) * exp(-edge / (D < INNER ? 0.07 : 0.032)) * (0.75 + 0.25 * sin(TAU * (9.0 * down - 14.0 * t)));
  glow = over(vec4(toned(vec3(1.0, 0.86, 0.56)), 1.0) * clamp(beams * inside_, 0.0, 0.8), vec4(toned(vec3(1.0, 0.6, 0.22)), 1.0) * clamp(halo * 0.6 * inside_, 0.0, 0.8));
  vec4 sum = vec4(0.0);
  float dark = 1.0;
  if (r < 0.2) { // the sun covers the shoulders of the upper wings
    float size = 1.28 + 0.05 * flare;
    vec2 v = to_ / size;
    if (dot(v, v) < 0.0132) {
      vec4 made = at_(ringArt, v + vec2(-0.78, 0.78), 0.0);
      vec3 calm = polished(plain(made), th, t), lit = at_(ringMap, v + vec2(-0.78, 0.78), 0.0).rgb;
      float well = 0.22 + 0.12 * sin(TAU * (6.0 * t - 5.0 * r)) + flare;
      sum = vec4(clamp(toned(mix(calm, lit, clamp(well, 0.0, 1.0))), 0.0, 1.0), 1.0) * made.a;
    }
    dark = 1.0 - 0.5 * smoothstep(0.17, 0.09, r);
  }
  if (D > 0.5 && D < 1.0) {
    // From the upper pair to the lower one, whose tips cross
    for (int k = 0; k < 4 && sum.a < 0.995; k++) {
      float n = min(float(k), 2.0), side = k == 3 ? -1.0 : 1.0;
      if (n < 2.0) side = q.x < 0.0 ? -1.0 : 1.0;
      sum = over(sum, pinion(q, side, 0.05 + 1.03 * n, n, t, dark));
    }
    if (sum.a < 0.995 && D < 0.85) {
      vec4 made = at_(ringArt, q, 0.0);
      vec3 c = polished(plain(made), th, t), lit = at_(ringMap, q, 0.0).rgb;
      c = toned(clamp(mix(c, lit, clamp(0.1 + 0.8 * power + crest, 0.0, 1.0)), 0.0, 1.0));
      sum = over(sum, vec4(c * dark, 1.0) * made.a);
    }
  }
  // Sparks rise from the burning feathers
  for (int k = 0; k < 2; k++) {
    float far = float(k), cells = 120.0 + 70.0 * far, row = 0.05 - 0.014 * far;
    vec2 g = vec2(th * cells, D / row - (11.0 + 6.0 * far) * 4.0 * t), id = floor(g);
    vec3 luck = dice(vec2(whole(id.x, cells), whole(id.y, (11.0 + 6.0 * far) * 4.0)), 63.0 + far);
    if (luck.z > 0.34 || D < 0.6) continue;
    vec2 v = (g - id - 0.3 - 0.4 * luck.xy) * vec2(TAU * D / cells, row);
    float size = 0.0022 + 0.0032 * luck.y, shine = clamp(power + crest, 0.0, 1.0) * smoothstep(0.6, 0.72, D) * smoothstep(0.99, 0.86, D) * (0.6 + 0.4 * sin(TAU * (luck.x + floor(60.0 + 40.0 * luck.y) * t)));
    sum = over(vec4(toned(mix(vec3(1.0, 0.66, 0.22), vec3(1.0, 0.95, 0.78), luck.y)), 1.0) * clamp(1.2 * shine * exp(-dot(v, v) / (size * size)), 0.0, 1.0), sum);
  }
  for (int k = 0; k < 6; k++) sum = over(falling(q, t, float(k)), sum);
  return sum;
}
#endif
`;
