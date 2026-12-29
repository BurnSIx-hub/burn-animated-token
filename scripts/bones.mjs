/** Bones and souls: ghosts fly from skull to skull, ghost light breathes between the bones, one skull chatters its teeth. */
export const BONES = `
#ifdef RING_BONES
#define COVER
#define DEEP
const vec3 SKY0 = vec3(0.02, 0.05, 0.045), SKY1 = vec3(0.075, 0.2, 0.165);
const vec2 SKULL[5] = vec2[5](vec2(0.2725, -0.6781), vec2(0.6764, -0.0229), vec2(0.3058, 0.6537), vec2(-0.4835, 0.5036), vec2(-0.5734, -0.3512));
// From the mouth of one skull into the eyes of the next: where, how far round, both distances from the middle
const vec4 LEG[5] = vec4[5](vec4(0.8210, 0.1765, 0.6756, 0.6765), vec4(0.0211, 0.1604, 0.6548, 0.7326), vec4(0.1854, 0.1845, 0.7762, 0.7069), vec4(0.3636, 0.2214, 0.7228, 0.6662), vec4(0.5766, 0.2352, 0.6331, 0.7197));
// The three souls and the jaw are kept where the picture is empty: in the middle and in a corner
const vec4 FACE[3] = vec4[3](vec4(0.2872, -0.2488, -0.0653, 0.1105), vec4(0.2872, -0.0472, -0.0653, 0.1269), vec4(0.2872, 0.1786, -0.0731, 0.1343)); // where the face is, how far the picture goes up and down from it
const vec2 JOINT = vec2(0.7484, 0.0708), CHIN = vec2(0.6842, 0.1077), AWAY = vec2(0.1160, 0.7125);
const float LONG = 0.6; // from the face to the end of the mist
vec3 ghostly(float v) { return toned(vec3(pow(v, 3.6), 1.0 - pow(1.0 - v, 1.45), 0.62 * v + 0.38 * pow(v, 8.0))); }
/** How far a soul is on its way: which leg, what share of it. */
vec2 flight(int n, float t) {
  float now = 5.0 * t + float(n) * 5.0 / 3.0 + 0.4;
  return vec2(whole(floor(now), 5.0), fract(now));
}
/** Skulls flare up when a soul comes in and die down after it has gone. */
float flare(int skull, float t) {
  float sum = 0.0;
  for (int n = 0; n < 3; n++) {
    vec2 f = flight(n, t);
    int from = int(f.x), next = from == 4 ? 0 : from + 1;
    if (next == skull) sum = max(sum, smoothstep(0.42, 0.62, f.y));
    if (from == skull) sum = max(sum, smoothstep(0.5, 0.2, f.y));
  }
  return sum;
}
/** One soul: the mist follows the head along the same path. near: how close its light is. */
vec4 soul(int n, float th, float D, float t, inout float near) {
  vec2 f = flight(n, t);
  vec4 leg = LEG[int(f.x)];
  float long_ = LONG / TAU / MIDDLE, u = clamp(f.y / 0.86, 0.0, 1.0), head = mix(-0.02, leg.y + long_, u + 0.05 * sin(TAU * u) / TAU);
  float place = apart(th, leg.x + 0.5 * leg.y) + 0.5 * leg.y, back = (head - place) * TAU * MIDDLE;
  if (back < -0.2 || back > LONG + 0.05) return vec4(0.0);
  // The head keeps its shape, only what follows it bends
  float held = max(back, 0.0) * smoothstep(0.03, 0.24, back), at = head - held / TAU / MIDDLE;
  float part = clamp(at / leg.y, 0.0, 1.0), rise = sin(0.5 * TAU * part), ends = min(place, leg.y - place) * TAU * MIDDLE;
  float path = mix(leg.z, leg.w, part) + rise * (0.03 + 0.035 * sin(TAU * (2.0 * part + float(n) / 3.0)));
  path += 0.022 * smoothstep(0.05, 0.5, back) * sin(TAU * (1.6 * back - 14.0 * t)) + 0.006 * sin(TAU * (11.0 * t + 0.3 * float(n)));
  // The faces stay upright: on the way up the left side the soul twists like a ribbon of smoke
  float side = f.x > 0.5 && f.x < 3.5 ? 1.0 : -1.0;
  if (f.x == 3.0) side = cos(0.5 * TAU * smoothstep(0.36, 0.6, part));
  float turned_ = max(abs(side), 0.34), one = smoothstep(-0.34, 0.34, side), v = (D - path) / turned_;
  float seen = smoothstep(-0.01, 0.035, ends), wide = mix(0.4, 1.0, smoothstep(-0.05, 0.1, min(at, leg.y - at) * TAU * MIDDLE)); // drawn into the skull like smoke
  near = max(near, seen * exp(-(D - path) * (D - path) / 0.012) * smoothstep(-0.2, 0.02, back) * smoothstep(LONG, 0.1, back));
  v /= wide;
  if (back < -0.06 || seen <= 0.0) return vec4(0.0);
  float x = -back / mix(wide, 1.0, smoothstep(0.02, 0.24, back)), blur = -0.7 * log2(turned_);
  vec4 c = vec4(0.0);
  if (one > 0.0 && v > FACE[n].z && v < FACE[n].w) c += one * at_(ringArt, FACE[n].xy + vec2(x, v), blur);
  if (one < 1.0 && -v > FACE[n].z && -v < FACE[n].w) c += (1.0 - one) * at_(ringArt, FACE[n].xy + vec2(x, -v), blur);
  return vec4(min(toned(c.rgb) * 1.08, c.a), c.a) * seen * 0.96;
}
/** 0 with the teeth together, 1 as painted. */
float gape(float t) {
  float often = 7.0 * t + 0.6, own = fract(often), rattle = smoothstep(0.0, 0.01, own) * smoothstep(0.19, 0.17, own);
  float open_ = mix(0.42 + 0.06 * sin(TAU * 9.0 * t), 0.75 * abs(cos(TAU * 14.0 * own)), rattle);
  for (int n = 0; n < 3; n++) {
    vec2 f = flight(n, t);
    if (f.x == 1.0) open_ = mix(open_, 1.22, smoothstep(0.55, 0.42, f.y));
    if (f.x == 0.0) open_ = mix(open_, 1.22, smoothstep(0.95, 1.0, f.y));
  }
  return open_;
}
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  // Cold mist rises behind the token
  float mist = 0.0;
  if (D < INNER + 0.03) {
    vec2 g = vec2(q.x * 3.2 + 60.0, q.y * 2.4 + 96.0 * t);
    g.x += 0.9 * licks(vec2(q.x * 2.0 + 30.0, q.y * 2.0 + 64.0 * t), vec2(4096.0, 32.0), 81.0);
    mist = 0.62 * licks(g, vec2(4096.0, 32.0), 82.0) + 0.38 * licks(g * 2.0, vec2(4096.0, 64.0), 83.0);
    mist = smoothstep(0.38, 0.86, mist) * (0.45 + 0.55 * smoothstep(-0.5, 0.6, q.y));
  }
  glow = vec4(ghostly(0.6), 1.0) * 0.42 * mist * ringBack * smoothstep(INNER + 0.02, INNER, D);
  if (D < 0.5 || D > 0.98) return vec4(0.0);
  float near = 0.0;
  vec4 souls = vec4(0.0);
  for (int n = 0; n < 3; n++) souls = over(soul(n, th, D, t, near), souls);
  vec4 sum = at_(ringArt, q, 0.0);
  // The light between the bones breathes round the ring and wakes when a soul passes by; the skulls burn on their own
  float power = 0.5 + 0.22 * sin(TAU * (2.0 * th - 5.0 * t)) + 0.6 * near;
  vec2 look = vec2(0.0);
  for (int n = 0; n < 5; n++) {
    float own = smoothstep(0.125, 0.095, distance(q, SKULL[n]));
    if (own <= 0.0) continue;
    float a = float(n) * 0.37;
    power = mix(power, 0.52 + 0.55 * flare(n, t), own);
    look = 0.006 * own * vec2(sin(TAU * (4.0 * t + a) + 1.4 * sin(TAU * (9.0 * t + a))), 0.6 * sin(TAU * (7.0 * t - a)));
  }
  vec3 mask = at_(ringMap, q, 0.0).rgb;
  float up = q.y * 15.0 + 384.0 * t, lick = licks(vec2(q.x * 24.0 + 80.0, up), vec2(4096.0, 64.0), 84.0), fine = licks(vec2(q.x * 46.0 + 99.0, up * 2.0), vec2(4096.0, 128.0), 85.0);
  float flame = lick * 0.65 + fine * 0.35;
  // The flames over the eyes sway and leap, the light itself stays in its place
  vec2 from = q - look + mask.g * vec2(0.03 * (licks(vec2(q.x * 9.0 + 50.0, q.y * 10.0 + 256.0 * t), vec2(4096.0, 64.0), 86.0) - 0.5), 0.055 * (flame - 0.42));
  float v = at_(ringMap, from, 0.0).r * power * mix(0.8 + 0.4 * flame, 0.45 + 1.3 * flame, mask.g);
  float soft = at_(ringMap, q - look, 4.2).r * power;
  if (sum.a > 0.0) {
    vec3 c = plain(sum) * (1.0 - 0.45 * at_(ringArt, q, 0.0).a * souls.a);
    c = lit_(c, ghostly(clamp(v, 0.0, 1.0)));
    c = lit_(c, ghostly(clamp(0.75 * soft + 0.3 * near, 0.0, 0.8)) * (0.25 + 0.9 * dot(c, vec3(0.333))));
    sum = vec4(c, 1.0) * sum.a;
  }
  // The jaw hangs behind the teeth of its skull
  if (distance(q, CHIN) < 0.14) {
    float a = 0.215 * (1.0 - gape(t)), co = cos(a), si = sin(a), hides = 1.0 - mask.b;
    vec2 d = q - JOINT, at = JOINT + vec2(co * d.x + si * d.y, co * d.y - si * d.x);
    sum.rgb *= 1.0 - 0.55 * hides * at_(ringArt, at + AWAY - vec2(0.004, 0.01), 2.5).a;
    vec4 jaw = at_(ringArt, at + AWAY, 0.0) * hides;
    if (jaw.a > 0.0) {
      float burn = flare(1, t), l = at_(ringMap, at + AWAY, 0.0).r * (0.35 + 0.75 * burn) * (0.75 + 0.5 * flame);
      vec3 c = lit_(plain(jaw), ghostly(clamp(l, 0.0, 1.0)));
      c = lit_(c, ghostly(0.5 * at_(ringMap, at + AWAY, 3.6).r * (0.2 + burn)) * (0.3 + dot(c, vec3(0.333))));
      sum = over(vec4(c, 1.0) * jaw.a, sum);
    }
  }
  sum = over(vec4(ghostly(0.75), 1.0) * clamp(0.55 * soft * soft + 0.1 * near, 0.0, 0.45) * (1.0 - sum.a), sum);
  return over(souls, sum);
}
#endif
`;
