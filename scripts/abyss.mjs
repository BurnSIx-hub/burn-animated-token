/** Eyes of the abyss: tentacles wound into a ring, seven eyes look out from between them. */

const TURN = 48; // seconds in a turn, as in ring.mjs

export const ABYSS = `
#ifdef RING_ABYSS
#define COVER
const vec3 SKY0 = vec3(0.008, 0.012, 0.035), SKY1 = vec3(0.085, 0.035, 0.145);
// Of every eye: middle and direction from corner to corner; where the iris is painted, its size, half of the width; where its white is kept in the picture; the edges of the lids
const vec4 SEAT[7] = vec4[7](vec4(-0.4860, -0.5080, 0.7394, -0.6732), vec4(0.1626, -0.6855, 0.9757, 0.2190), vec4(0.5854, -0.3974, 0.6558, 0.7549), vec4(0.6952, 0.1819, 0.3186, -0.9479), vec4(0.4799, 0.5418, 0.7340, -0.6792), vec4(-0.1472, 0.7062, 0.9724, 0.2334), vec4(-0.5973, 0.3889, 0.6199, 0.7847));
const vec4 BALL[7] = vec4[7](vec4(-0.0034, -0.0113, 0.0707, 0.1195), vec4(-0.0008, -0.0066, 0.0427, 0.0662), vec4(0.0061, -0.0069, 0.0570, 0.0985), vec4(0.0013, -0.0034, 0.0427, 0.0654), vec4(-0.0029, -0.0105, 0.0712, 0.1203), vec4(-0.0021, -0.0053, 0.0427, 0.0678), vec4(0.0040, -0.0047, 0.0570, 0.1008));
const vec2 CELL[7] = vec2[7](vec2(0.0000, -0.2900), vec2(0.2268, -0.1811), vec2(0.2830, 0.0650), vec2(0.1257, 0.2610), vec2(-0.1257, 0.2615), vec2(-0.2826, 0.0646), vec2(-0.2264, -0.1806));
const float TOP[35] = float[35](0.6530, 0.0688, -0.0413, 0.0354, -0.1951, 0.6600, -0.0466, 0.2485, -0.0110, -0.9304, 0.5927, -0.0059, -0.0198, -0.0191, -0.3939, 0.5559, 0.1271, -0.2078, -0.1833, -0.1894, 0.6361, 0.0527, -0.0850, 0.0839, -0.1723, 0.6371, -0.0728, 0.1118, -0.0094, -0.7254, 0.5752, -0.0251, -0.1991, 0.0873, -0.2319);
const float LOW[35] = float[35](-0.4338, -0.0795, 0.0794, 0.0028, 0.1807, -0.5002, 0.0490, 0.2214, 0.0317, 0.0171, -0.4375, 0.0600, 0.3018, 0.0062, 0.0194, -0.5625, -0.0895, 0.1128, -0.0542, -0.0125, -0.4445, -0.0886, 0.0099, -0.0794, 0.2017, -0.5025, 0.0549, 0.1224, 0.0108, 0.0695, -0.4684, 0.0572, 0.3057, 0.0555, -0.0451);
// The same eyes painted shut are kept in the empty middle of the map: where, and the line in which the lids meet
const vec2 DEN[7] = vec2[7](vec2(0.0000, 0.0000), vec2(-0.2771, -0.1600), vec2(0.2771, 0.1600), vec2(-0.0000, -0.3200), vec2(0.0000, 0.3200), vec2(0.2771, -0.1600), vec2(-0.2771, 0.1600));
const float SEAM[35] = float[35](-0.3870, -0.0506, 0.5555, 0.0600, -0.1561, -0.3777, 0.0454, 0.3504, -0.0128, -0.0437, -0.3908, 0.0175, 0.4754, -0.0188, -0.0804, -0.4889, -0.0938, 0.4760, 0.0442, -0.0719, -0.4169, -0.0807, 0.6082, 0.0565, -0.1554, -0.4129, 0.0584, 0.4471, -0.0037, -0.0704, -0.4347, 0.0619, 0.6231, -0.0787, -0.1808);
/** An edge of a lid, x goes from -1 to 1. */
float lid(float w[35], int eye, float x) {
  float sum = 0.0;
  for (int k = 4; k >= 0; k--) sum = sum * x + w[eye * 5 + k];
  return sum;
}
/** How far an eye is shut. They blink out of step, and one after another dozes off for a while. */
float asleep(float eye, float t) {
  float many = 8.0 + whole(eye * 3.0, 5.0), now = many * t + dice(vec2(eye, 1.0), 61.0).x, s = fract(now) * ${TURN}.0 / many;
  float twice = step(0.7, dice(vec2(eye, 2.0 + whole(floor(now), many)), 61.0).x), again = s - 0.6;
  float blink = smoothstep(0.0, 0.12, s) * smoothstep(0.52, 0.16, s) + twice * smoothstep(0.0, 0.12, again) * smoothstep(0.52, 0.16, again);
  float doze = abs(apart(t, (whole(eye * 3.0, 7.0) + 0.5) / 7.0)) * ${TURN}.0;
  return max(blink, smoothstep(3.0, 1.7, doze));
}
/** Where an eye looks at a step of its restless gaze: now all of them at the token, now all one way, mostly each on its own. */
vec2 aim(int eye, float k) {
  float way = whole(k, 5.0), turn_ = TAU * dice(way == 3.0 ? vec2(9.0, k) : vec2(float(eye), k), 62.0).x;
  return way == 0.0 ? -normalize(SEAT[eye].xy) : vec2(cos(turn_), sin(turn_)) * (0.35 + 0.65 * dice(vec2(float(eye), k), 63.0).x);
}
vec2 gaze(int eye, float t) {
  float now = 20.0 * t + 0.14 * dice(vec2(float(eye), 3.0), 61.0).x, k = floor(now);
  vec2 to = mix(aim(eye, whole(k - 1.0, 20.0)), aim(eye, whole(k, 20.0)), smoothstep(0.0, 0.075, now - k));
  return to + 0.04 * vec2(sin(TAU * 37.0 * t + float(eye)), cos(TAU * 29.0 * t + float(eye)));
}
/** An eyeball without its lids. d is the place from the middle of the eye, at_eye the same in halves of its width along the corners. */
vec3 eyeball(int eye, vec2 d, float t, float e) {
  vec4 ball = BALL[eye];
  vec2 u = SEAT[eye].zw, up = vec2(u.y, -u.x), look = gaze(eye, t);
  look = (u * dot(look, u) * 0.27 + up * dot(look, up) * 0.11) * ball.w;
  vec3 white = plain(at_(ringArt, CELL[eye] + d, 0.0));
  float R = ball.z * 0.96, own = float(eye);
  vec2 v = (d - ball.xy - look) / R;
  float r = length(v), soft = 1.5 * e / R;
  white *= 1.0 - 0.4 * exp(-max(r - 1.0, 0.0) / 0.12);
  vec3 c = plain(at_(ringArt, v * 0.0784, log2(max(0.0784 / R, 0.5))));
  c *= mix(vec3(1.0), vec3(0.74, 0.6, 0.45), smoothstep(0.15, -1.0, v.y)); // the lid shades it
  // the pupil: a slit with a bulge in the middle, it tightens when the eye turns and slowly widens again
  float now = fract(20.0 * t + 0.14 * dice(vec2(own, 3.0), 61.0).x), wide = 0.82 + 0.3 * (smoothstep(0.08, 0.9, now) + smoothstep(0.08, 0.0, now)) + 0.08 * sin(TAU * (11.0 * t + 0.3 * own));
  float x = dot(v, u) / (0.7 + 0.04 * wide), y = abs(dot(v, up));
  float slit = (0.13 * pow(max(1.0 - x * x, 0.0), 0.4) + 0.125 * exp(-x * x / 0.075)) * wide;
  float edge_ = y - slit;
  c = lit_(c, vec3(0.75, 0.42, 0.06) * exp(-max(edge_, 0.0) / 0.055) * smoothstep(1.16, 0.95, abs(x)) * 0.75);
  c = mix(c, vec3(0.045, 0.025, 0.04), smoothstep(soft, -soft, edge_) * step(abs(x), 1.0));
  c = mix(c, white, smoothstep(0.985 - soft, 0.985 + soft, r));
  // light on the wet eye stays where the lamp is
  vec2 g = (d - ball.xy - 0.35 * look) / R - vec2(-0.37, -0.36);
  g = vec2(0.8 * g.x + 0.6 * g.y, 0.8 * g.y - 0.6 * g.x);
  float spot = max(abs(g.x) / 0.21, abs(g.y) / 0.15), small = length((d - ball.xy - 0.35 * look) / R - vec2(0.4, 0.45));
  spot = mix(spot, length(g / vec2(0.21, 0.15)), 0.6);
  c = lit_(c, vec3(0.97, 0.95, 0.9) * smoothstep(1.0 + 3.0 * soft, 0.75 - soft, spot) * 0.92);
  return lit_(c, vec3(0.8, 0.62, 0.4) * exp(-small * small / 0.03) * 0.3);
}
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  vec2 way = q / D, side = vec2(-way.y, way.x);
  float pulse = 0.5 + 0.5 * sin(TAU * (2.0 * th - 9.0 * t)), far = max(D - OUTER, 0.0) + max(INNER - 0.06 - D, 0.0);
  glow = vec4(toned(vec3(0.27, 0.1, 0.5)), 1.0) * exp(-far / 0.04) * (0.14 + 0.2 * pulse) * smoothstep(0.5, 0.6, D);
  // Everything stirs a little, loose tips more than the rest. A lump slowly travels along under the skin.
  float free_ = max(abs(D - MIDDLE) - 0.085, 0.0), k = 0.0058 + 0.22 * free_;
  float a = sin(TAU * (3.0 * th - 9.0 * t)) + 0.6 * sin(TAU * (5.0 * th + 13.0 * t) + 1.3), b = sin(TAU * (2.0 * th + 8.0 * t) + 0.7) + 0.7 * sin(TAU * (7.0 * th - 11.0 * t) + 2.0 + 14.0 * free_);
  float lump = 0.5 + 0.5 * cos(TAU * (3.0 * th - 7.0 * t)), swell_ = (D - MIDDLE) * 0.075 * lump * lump * smoothstep(0.2, 0.1, abs(D - MIDDLE));
  vec2 v = q + (way * a + side * b) * 0.7 * k - way * swell_;
  int eye = -1;
  for (int n = 0; n < 7; n++) { vec2 d = v - SEAT[n].xy; if (dot(d, d) < 2.9 * BALL[n].w * BALL[n].w) eye = n; }
  vec3 orb = vec3(0.0);
  vec4 shut = vec4(0.0); // the painted lid and how much of it is seen
  float bare = 0.0;
  if (eye >= 0) {
    vec2 d = v - SEAT[eye].xy, u = SEAT[eye].zw, up = vec2(u.y, -u.x);
    float h = BALL[eye].w, x = dot(d, u) / h, y = dot(d, up) / h, close = asleep(float(eye), t);
    float in_ = max(1.0 - x * x, 0.0), x1 = clamp(x, -1.0, 1.0), top = lid(TOP, eye, x1) * in_, low = lid(LOW, eye, x1) * in_;
    float seam = mix(low, lid(SEAM, eye, x1), smoothstep(0.0, 0.3, in_)), above = mix(top, seam, close), below = max(low, mix(low, seam, close)), soft = 1.2 * e / h;
    if (in_ > 0.0) bare = smoothstep(-soft, soft, min(above - y, y - below)) * smoothstep(0.0, 0.03, above - below);
    if (bare > 0.0) {
      orb = eyeball(eye, d, t, e);
      orb *= 1.0 - 0.62 * exp(-max(above - y, 0.0) / 0.13) - 0.22 * exp(-max(y - below, 0.0) / 0.05);
      orb = lit_(orb, vec3(0.5, 0.42, 0.45) * exp(-pow((y - below - 0.045) / 0.02, 2.0)) * 0.55);
    }
    // The upper lid slides out from under its fold as it is painted, the skin around turns into that of a shut eye
    if (close > 0.0) {
      float slid = step(above - 2.0 * soft, y) * mix(1.0, smoothstep(0.05, 0.02, y - top), step(top, y)) * smoothstep(0.0, 0.08, close) * step(1e-4, in_), edge_ = min(above, below), to = y;
      if (y >= edge_) to += (seam - above) * exp(-max(y - top, 0.0) / 0.12);
      else to += (seam - edge_) * exp(-(edge_ - y) / 0.12);
      float reach = min(1.7, 0.148 / h), wide_ = length(vec2(x, 1.15 * y)) / reach, part_ = 1.0 - close;
      shut.rgb = plain(at_(ringMap, DEN[eye] + d + up * (to - y) * h, 0.0));
      shut.a = max(slid, close) * smoothstep(1.0, 0.8, wide_);
      float rim = exp(-pow((y - above - 0.05) / 0.035, 2.0)), fold = exp(-abs(top - y) / 0.09);
      shut.rgb = mix(shut.rgb, vec3(0.6, 0.41, 0.5), 0.55 * rim * slid * smoothstep(0.0, 0.3, part_) * smoothstep(0.0, 0.3, in_));
      shut.rgb *= 1.0 - slid * smoothstep(0.0, 0.25, part_) * (0.55 * fold + 0.45 * exp(-abs(y - above) / 0.015));
    }
  }
  vec4 made = at_(ringArt, v, 0.0);
  if (made.a <= 0.0) return vec4(0.0);
  vec3 c = plain(made), map = at_(ringMap, v, 0.0).rgb * (1.0 - shut.a); // hollows, wet places
  float run = 0.5 + 0.5 * cos(TAU * (3.0 * th - 14.0 * t) + 30.0 * (D - MIDDLE));
  run *= run * run;
  c = toned(mix(c, shut.rgb, shut.a));
  c = lit_(c, (c * 0.5 + vec3(0.3, 0.32, 0.42)) * map.g * (0.1 + 0.85 * run));
  c = lit_(c, toned(vec3(0.3, 0.09, 0.62)) * map.r * map.r * (0.08 + 0.5 * pulse * pulse));
  c = mix(c, orb, bare);
  return vec4(clamp(c, 0.0, 1.0), 1.0) * made.a;
}
#endif
`;
