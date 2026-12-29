/** A forest under the moon: the moon waxes and wanes, and while it is full, its light goes round the ring; mushrooms and flowers wake up, moths fly out of the flowers, an owl opens its eyes, if it is wanted.
 * The picture holds the wreath of roots, in its empty middle the owl and three stages of a flower, in the corners the open flower, the moon and a moth. The map is the same picture alight. */
export const FOREST = `
#ifdef RING_FOREST
#define DEEP
#define COVER
#define SHADE smoothstep(0.9, 0.87, length(q)) // the corners of the picture are not a part of the ring
#define FLOOR 0.715 // the roots are uneven inside
const vec3 SKY0 = vec3(0.012, 0.03, 0.06), SKY1 = vec3(0.03, 0.105, 0.13);
const vec4 OWL = vec4(-0.2000, 0.0000, 0.1656, 0.3000), MOON = vec4(-0.7800, -0.7800, 0.1131, 0.1130), MOTH = vec4(0.7800, -0.7800, 0.1130, 0.0959); // where they are in the picture, half their size
const vec2 STAGE[4] = vec2[4](vec2(0.1700, -0.2320), vec2(0.1700, 0.0000), vec2(0.1700, 0.2320), vec2(0.7800, 0.7800));
const vec4 BLOOM[7] = vec4[7](vec4(0.2753, -0.6815, 0.0860, 0.3722), vec4(0.6812, -0.2891, 0.0700, 0.6222), vec4(0.7189, 0.1528, 0.0780, 0.8167), vec4(0.1276, 0.7238, 0.0940, 0.8056), vec4(-0.3360, 0.6593, 0.0760, 0.6000), vec4(-0.6715, 0.2990, 0.0840, 0.3833), vec4(-0.7288, -0.1285, 0.0660, 0.1944)); // where a flower is, its size, how far it is from the moon: 1 is the other side
const vec3 HANGS = vec3(-0.545, -0.545, 0.128), SITS = vec3(0.55, 0.35, 0.76); // the moon and the owl on the ring
/** Seconds since the new moon, 24 in all. */
float month(float t) { return 24.0 * fract(2.0 * t); }
/** Where the sun of this moon stands: 0 behind it, half a turn when the moon is full; it stays full for a while. */
float suns(float now) { float c = 1.0 - now / 12.0; return 0.5 - 0.5 * sign(c) * pow(abs(c), 1.7); }
float fullness(float now) { return 0.5 - 0.5 * cos(TAU * suns(now)); }
/** The moonlight has come so far and has not left yet. */
float awake(float far, float now) { return smoothstep(7.0 + 3.5 * far, 8.4 + 3.5 * far, now) * smoothstep(18.4 + 2.5 * far, 16.8 + 2.5 * far, now); }
float opens(float far, float now) { return smoothstep(7.4 + 3.5 * far, 10.2 + 3.5 * far, now) * smoothstep(20.0 + 2.5 * far, 17.0 + 2.5 * far, now); }
/** The light alone takes the chosen colour, wood stays wood. */
vec3 alight(vec3 calm, vec3 lit, float power) {
  vec3 more = max(lit - calm, 0.0), less = min(lit - calm, 0.0);
  vec3 c = lit_(calm + less * min(power, 1.0), toned(more) * min(power, 1.0) * 1.05);
  return lit_(c, toned(more * more) * 0.6 * max(power - 0.75, 0.0));
}
vec2 spun(vec2 v, float a) { return vec2(cos(a) * v.x + sin(a) * v.y, cos(a) * v.y - sin(a) * v.x); }
vec4 moths(vec2 q, float now, float t) {
  vec4 sum = vec4(0.0);
  for (int k = 0; k < 4; k++) {
    float n = float(k), a = 9.0 + 2.0 * n, b = 14.0 - 2.0 * n;
    vec4 from = BLOOM[k == 0 ? 1 : k == 1 ? 3 : k == 2 ? 4 : 6];
    float out_ = opens(from.w, now - 1.4) * smoothstep(17.6, 15.4, now);
    if (out_ <= 0.01) continue;
    vec2 way = vec2(sin(TAU * (a * t + 0.31 * n)), 0.8 * sin(TAU * (b * t + 0.17 * n))), goes = vec2(a * cos(TAU * (a * t + 0.31 * n)), 0.8 * b * cos(TAU * (b * t + 0.17 * n)));
    vec2 v = q - from.xy * mix(1.0, 0.95, out_) - 0.15 * out_ * way;
    float size = 0.066 * (0.45 + 0.55 * out_) / MOTH.z;
    if (dot(v, v) > 0.0095) continue;
    v = spun(v, atan(goes.x, -goes.y)) / size;
    v.x /= 0.64 + 0.36 * cos(TAU * ((118.0 + 13.0 * n) * t + 0.29 * n)); // the wings beat
    vec2 far = abs(v) - MOTH.zw;
    if (max(far.x, far.y) > 0.0) continue;
    vec4 made = at_(ringArt, MOTH.xy + v, 0.8);
    sum = over(sum, vec4(clamp(alight(plain(made), at_(ringMap, MOTH.xy + v, 0.8).rgb, 1.1), 0.0, 1.0), 1.0) * made.a * smoothstep(0.0, 0.2, out_));
  }
  return sum;
}
/** The nearest flower: a bud, two stages between, a flower. */
vec4 blooms(vec2 q, float now, float t, inout float dark) {
  int own = 0;
  float least = 9.0;
  for (int k = 0; k < 7; k++) { float d = length(q - BLOOM[k].xy) / BLOOM[k].z; if (d < least) { least = d; own = k; } }
  if (least > 1.35) return vec4(0.0);
  vec4 it = BLOOM[own];
  float n = float(own), open = 3.0 * opens(it.w, now), stage = min(floor(open), 2.0), next = open - stage, half_ = 0.112;
  vec2 v = spun(q - it.xy, 0.9 * n + 0.05 * sin(TAU * (7.0 * t + 0.3 * n))) * half_ / it.z / (0.86 + 0.14 * open / 3.0);
  dark *= 1.0 - 0.7 * smoothstep(1.3, 0.75, length((q - it.xy - vec2(0.006, 0.011)) / it.z));
  if (max(abs(v.x), abs(v.y)) > half_) return vec4(0.0);
  int s = int(stage);
  float light = awake(it.w, now), power = light * (0.8 + 0.12 * sin(TAU * (17.0 * t + 0.37 * n))) + 0.07;
  vec4 a = at_(ringArt, STAGE[s] + v, 0.0);
  vec3 c = alight(plain(a), at_(ringMap, STAGE[s] + v, 0.0).rgb, power);
  float soft = smoothstep(0.15, 0.85, next);
  if (soft > 0.0) {
    vec2 w = v / (0.93 + 0.07 * soft);
    if (max(abs(w.x), abs(w.y)) < half_) {
      vec4 b = at_(ringArt, STAGE[s + 1] + w, 0.0);
      float come = soft * b.a;
      c = mix(c, alight(plain(b), at_(ringMap, STAGE[s + 1] + w, 0.0).rgb, power), come / max(come + a.a * (1.0 - come), 0.004));
      a.a = come + a.a * (1.0 - come);
    }
  }
  return vec4(clamp(c * (0.72 + 0.28 * fullness(now)), 0.0, 1.0), 1.0) * a.a;
}
float blinks(float now, float at) { return smoothstep(0.14, 0.04, abs(now - at)); }
vec4 owl(vec2 q, float now, float t, inout float dark) {
  if (ringGuest < 0.5) return vec4(0.0);
  vec2 v = (q - SITS.xy) / SITS.z, far = abs(v) - OWL.zw;
  if (max(far.x, far.y) > 0.07) return vec4(0.0);
  float wakes = smoothstep(9.2, 10.4, now) * smoothstep(19.4, 18.0, now), breath = sin(TAU * 12.0 * t);
  v.x /= 1.0 + 0.014 * breath * smoothstep(0.17, 0.0, v.y);
  v.y += 0.0025 * breath * smoothstep(0.15, -0.1, v.y);
  // It tilts its head one way, then the other, as owls do
  float tilt = 0.3 * smoothstep(12.0, 12.5, now) * smoothstep(14.0, 13.5, now) - 0.24 * smoothstep(15.2, 15.7, now) * smoothstep(17.2, 16.6, now) + 0.02 * sin(TAU * 5.0 * t);
  const vec2 NECK = vec2(-0.004, -0.135);
  v = NECK + spun(v - NECK, tilt * smoothstep(-0.055, -0.125, v.y));
  far = abs(v) - OWL.zw;
  vec2 from = OWL.xy + clamp(v, -OWL.zw, OWL.zw);
  dark *= 1.0 - 0.72 * at_(ringArt, OWL.xy + clamp(v - vec2(0.012, 0.022), -OWL.zw, OWL.zw), 4.0).a * smoothstep(0.07, 0.0, max(far.x, far.y));
  if (max(far.x, far.y) > 0.0) return vec4(0.0);
  vec4 made = at_(ringArt, from, 0.0);
  if (made.a <= 0.0) return vec4(0.0);
  vec3 calm = plain(made), lit = at_(ringMap, from, 0.0).rgb;
  float open = wakes * (1.0 - max(max(blinks(now, 11.4), blinks(now, 14.6)), max(blinks(now, 14.95), blinks(now, 17.5))));
  float eye = min(length(v - vec2(-0.048, -0.203)), length(v - vec2(0.041, -0.203))), near = smoothstep(0.034, 0.027, eye), lid = smoothstep(0.03 * open, 0.03 * open - 0.004, abs(v.y + 0.2)) * step(0.02, open);
  vec3 c = mix(alight(calm, lit, 0.75 * wakes), mix(calm, toned(lit), lid), near);
  return vec4(clamp(c * (0.68 + 0.32 * fullness(now)), 0.0, 1.0), 1.0) * made.a;
}
vec4 moon(vec2 q, float now, float e, inout float dark) {
  vec2 v = (q - HANGS.xy) / HANGS.z;
  float d = length(v);
  dark *= 1.0 - 0.6 * smoothstep(1.35, 0.9, length(v - vec2(0.05, 0.09)));
  if (d > 1.0) return vec4(0.0);
  float a = TAU * suns(now), light = smoothstep(-0.06, 0.2, dot(vec3(v, sqrt(max(1.0 - d * d, 0.0))), vec3(sin(a), 0.0, -cos(a))));
  vec3 c = plain(at_(ringArt, MOON.xy + v * MOON.w * 0.985, 0.0));
  c = c * mix(vec3(0.085, 0.13, 0.19), mix(vec3(1.12), toned(vec3(0.86, 1.08, 1.2)), 0.6), light) + toned(vec3(0.1, 0.25, 0.35)) * pow(d, 6.0) * 0.5;
  return vec4(clamp(c, 0.0, 1.0), 1.0) * smoothstep(1.0, 1.0 - 2.5 * e / HANGS.z, d);
}
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  float now = month(t), full = fullness(now), round_ = 2.0 * abs(apart(th, 0.625)), light = awake(round_, now), inside_ = mix(ringBack, 1.0, 0.3);
  vec2 ray = q - HANGS.xy;
  float off = length(ray), halo = exp(-max(off - HANGS.z, 0.0) / 0.055);
  glow = vec4(toned(vec3(0.62, 0.86, 1.0)), 1.0) * clamp(0.75 * full * halo + 0.3 * light * smoothstep(0.76, 0.8, D) * exp(-max(D - 0.84, 0.0) / 0.03), 0.0, 0.9);
  if (D < 0.74) {
    // Behind the figure: the moon throws beams through the branches, mist lies below, stars go out as it grows
    float a = atan(ray.y, ray.x) - 0.7854, streams = looped(vec2(6.0 * a + 20.0 + 6.0 * t, 5.0), 60.0, 121.0) * looped(vec2(11.0 * a + 30.0 - 6.0 * t, 9.0), 60.0, 122.0) * 2.6;
    float beams = smoothstep(0.85, 0.15, abs(a)) * (0.18 + streams) * exp(-off / 0.75) * full * full;
    float mist = looped(vec2(3.0 * q.x + 10.0 + 8.0 * t, 5.0 * q.y + 3.0), 8.0, 123.0) * looped(vec2(5.0 * q.x + 10.0 - 8.0 * t, 8.0 * q.y + 9.0), 8.0, 124.0) * 2.2 * smoothstep(-0.1, 0.6, q.y);
    float rim = exp(-(INNER - min(D, INNER)) / 0.05) * light * 0.45;
    float falls = 1.0 - exp(-1.3 * (0.85 * beams + 0.32 * mist * (0.35 + 0.65 * full) + rim) * inside_);
    glow = over(vec4(toned(mix(vec3(0.1, 0.42, 0.58), vec3(0.62, 0.9, 1.0), smoothstep(0.05, 0.6, falls))), 1.0) * 0.85 * falls, glow);
    vec2 g = q / 0.085, id = floor(g);
    vec3 luck = dice(id, 125.0);
    if (luck.z > 0.45) {
      vec2 v = (g - id - 0.25 - 0.5 * luck.xy) * 0.085;
      float star = exp(-dot(v, v) / (0.000006 + 0.00001 * luck.x)) * (0.55 + 0.45 * sin(TAU * (luck.y + floor(20.0 + 24.0 * luck.x) * t))) * (0.9 - 0.65 * full) * inside_;
      glow = over(vec4(toned(vec3(0.8, 0.94, 1.0)), 1.0) * clamp(star, 0.0, 1.0), glow);
    }
  }
  if (D < 0.4) return vec4(0.0);
  float dark = 1.0;
  vec4 sum = moths(q, now, t);
  // Fireflies and spores drift up from the moss, more of them while the forest is awake
  for (int k = 0; k < 2; k++) {
    float far = float(k), size = 0.075 - 0.02 * far, rise = 16.0 + 8.0 * far;
    vec2 g = vec2(q.x / size + 0.4 * sin(TAU * (q.y * 3.0 + 5.0 * t)), q.y / size + rise * t), id = floor(g);
    vec3 luck = dice(vec2(id.x, whole(id.y, rise)), 131.0 + far);
    if (luck.z > 0.5) continue;
    vec2 v = (g - id - 0.3 - 0.4 * luck.xy) * size;
    float r = 0.003 + 0.0035 * luck.y, shine = (0.3 + 0.7 * light) * smoothstep(0.62, 0.7, D) * smoothstep(0.97, 0.82, D) * pow(0.5 + 0.5 * sin(TAU * (luck.x + floor(14.0 + 16.0 * luck.y) * t)), 2.0);
    sum = over(sum, vec4(toned(mix(vec3(0.35, 0.95, 0.85), vec3(0.85, 1.0, 1.0), luck.y)), 1.0) * clamp(1.3 * shine * exp(-dot(v, v) / (r * r)), 0.0, 1.0));
  }
  float under = 1.0;
  vec4 flower = D > 0.58 && D < 0.9 ? blooms(q, now, t, dark) : vec4(0.0);
  sum = over(sum, flower);
  if (sum.a < 0.995) {
    vec4 bird = owl(q, now, t, under);
    sum = over(sum, vec4(bird.rgb * dark, bird.a));
    dark *= under;
  }
  under = 1.0;
  if (sum.a < 0.995 && off < HANGS.z * 1.6) {
    vec4 disc = moon(q, now, e, under);
    sum = over(sum, vec4(disc.rgb * dark, disc.a));
    dark *= under;
  }
  if (sum.a < 0.995 && D > 0.53 && D < 0.9) {
    // Leaves, ferns and lichen stir, the roots do not
    float loose_ = smoothstep(0.035, 0.12, abs(D - 0.725));
    vec2 p = q + 0.0075 * loose_ * vec2(sin(TAU * (9.0 * t + 1.3 * q.y)) + 0.5 * sin(TAU * (16.0 * t + 2.1 * q.x)), 0.45 * sin(TAU * (12.0 * t + 1.7 * q.x)));
    vec4 made = at_(ringArt, p, 0.0);
    if (made.a > 0.0) {
      vec3 calm = plain(made), lit = at_(ringMap, p, 0.0).rgb;
      float seat = looped(vec2(fract(th) * 23.0, 4.0), 23.0, 135.0), dozes = 0.13 + 0.1 * sin(TAU * (6.0 * t + 3.0 * seat)); // asleep, the mushrooms still smoulder
      float power = max(dozes, light * (0.86 + 0.16 * sin(TAU * (13.0 * t + 4.0 * seat)))) + 0.3 * exp(-pow((round_ - (now - 7.7) / 3.5) / 0.07, 2.0)) * step(now, 13.0);
      vec3 c = alight(calm * mix(vec3(0.62, 0.68, 0.78), vec3(1.06), full), lit, power);
      c = lit_(c, toned(vec3(0.5, 0.75, 0.95)) * 0.3 * full * exp(-max(off - HANGS.z, 0.0) / 0.11) * (0.25 + dot(calm, vec3(0.333))));
      sum = over(sum, vec4(clamp(c * dark, 0.0, 1.0), 1.0) * made.a);
    }
  }
  return sum;
}
#endif
`;
