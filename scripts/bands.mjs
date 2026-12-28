/** What the rings of ice, vine, chains, water and the black hole look like. The helpers they use are in ring.mjs. */
export const BANDS = `
#ifdef RING_ICE
#define FLOOR (INNER + 0.05)
const vec3 SKY0 = vec3(0.02, 0.05, 0.09), SKY1 = vec3(0.1, 0.22, 0.3);
/** Crystals of ice: light wanders in them, frost creeps over and melts away, cold air sinks from them. */
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  float cold = 0.5 + 0.5 * sin(TAU * (th - 2.0 * t)), out_ = max(D - OUTER, 0.0) + max(INNER - D, 0.0);
  vec2 g = q * 7.0 + vec2(0.35 * sin(TAU * (3.0 * t + q.y)), -24.0 * t);
  float mist = 0.6 * licks(g + 64.0, vec2(256.0, 24.0), 71.0) + 0.4 * licks(g * 2.0 + vec2(131.0, 128.0), vec2(512.0, 48.0), 72.0);
  float low = 0.55 + 0.45 * smoothstep(-0.7, 0.7, q.y);
  glow = vec4(toned(vec3(0.62, 0.86, 0.95)), 1.0) * smoothstep(0.42, 0.85, mist) * exp(-out_ / 0.06) * low * 0.55;
  glow = over(glow, vec4(toned(vec3(0.24, 0.62, 0.88)), 1.0) * exp(-out_ / 0.04) * (0.12 + 0.1 * cold)) * smoothstep(0.5, 0.62, D);
  vec4 sum = vec4(0.0), made = at_(ringArt, q, 0.0);
  if (made.a > 0.0) {
    vec3 c = plain(made), map = at_(ringMap, q, 0.0).rgb; // when frost comes here, its feathers, the facet
    float l = dot(c, vec3(0.3, 0.59, 0.11)), walk = apart(th, 6.0 * t) / 0.1, walk2 = apart(th, 0.46 - 4.0 * t) / 0.13;
    c = toned(c);
    float inner_ = 0.75 * exp(-walk * walk) + 0.55 * exp(-walk2 * walk2) + 0.12 * cold;
    c = lit_(c, toned(vec3(0.25, 0.72, 0.95)) * inner_ * 0.46 * (0.2 + 0.8 * map.b) * (0.35 + 0.65 * l));
    float gleam = 0.5 + 0.5 * cos(TAU * (map.b + 8.0 * t));
    gleam *= gleam; gleam *= gleam; gleam *= gleam;
    c = lit_(c, toned(vec3(0.75, 0.93, 1.0)) * gleam * l * 0.6);
    float grown = 0.5 + 0.5 * sin(TAU * (2.0 * t + 2.0 * th)), frost = smoothstep(0.0, 0.16, 0.04 + 0.6 * grown - map.r);
    c = mix(c, toned(mix(vec3(0.62, 0.8, 0.88), vec3(0.93, 0.98, 1.0), map.g)) * (0.45 + 0.6 * l + 0.1 * map.g), frost * (0.05 + 0.38 * map.g));
    sum = vec4(clamp(c, 0.0, 1.0), 1.0) * made.a;
  }
  // snow dust
  if (D > 0.51) for (int k = 0; k < 16; k++) {
    vec3 luck = dice(vec2(float(k), 5.0), 73.0);
    float a = fract((4.0 + floor(luck.z * 3.0)) * t + luck.x), turn_ = luck.y * TAU;
    vec2 where = (0.77 + 0.1 * luck.x) * vec2(cos(turn_), sin(turn_)) + vec2(0.03 * sin(TAU * (2.0 * a + luck.z)), 0.17 * a - 0.03);
    float size = 0.0035 + 0.004 * luck.z, off = length(q - where);
    sum = over(vec4(toned(vec3(0.85, 0.96, 1.0)), 1.0) * smoothstep(size + e, 0.3 * size, off) * sin(0.5 * TAU * a) * 0.75 * smoothstep(0.51, 0.62, D), sum);
  }
  return sum;
}
#endif

#ifdef RING_VINE
#define FLOOR (MIDDLE + 0.004)
const vec3 SKY0 = vec3(0.02, 0.03, 0.018), SKY1 = vec3(0.1, 0.13, 0.06);
const float LEAVES = 42.0, FALLING = 14.0; // every third leaf falls and grows again
/** One leaf or flower from the middle of the picture, lit as it is turned. */
vec4 grown(vec2 cell_, vec2 at, vec2 k, vec3 tint) {
  vec4 made = at_(ringArt, cell_ + at * 2.4, 1.26);
  if (made.a <= 0.002) return vec4(0.0);
  vec3 m = at_(ringMap, cell_ + at * 2.4, 1.26).rgb;
  vec2 tilt = m.xy * 2.0 - 1.0, s = tilt.x * k + tilt.y * vec2(-k.y, k.x);
  vec3 N = vec3(s, sqrt(max(1.0 - dot(s, s), 0.02)));
  float light = max(dot(N, vec3(-0.44, -0.57, 0.69)), 0.0), shine = max(dot(N, vec3(-0.25, -0.33, 0.91)), 0.0);
  vec3 c = plain(made) * tint * (0.36 + 0.95 * light) * (0.55 + 0.45 * m.z);
  return vec4(lit_(c, vec3(0.8, 0.9, 0.7) * 0.2 * pow(shine, 26.0)), 1.0) * made.a;
}
/** Where a falling leaf is in its life: it buds, hangs, and lets go at 0.6. */
float age(float k, float t) { return fract(3.0 * t + 0.61 * k); }
struct Leaf { vec2 at, k; float size, luck; };
Leaf leaf(float own, float t) {
  vec3 luck = dice(vec2(own, 7.0), 81.0);
  float a = (own + 0.5 + 0.6 * (luck.x - 0.5)) / LEAVES, side = whole(own, 2.0) < 0.5 ? 1.0 : -1.0;
  float wind = 0.5 + 0.5 * sin(TAU * (a - 5.0 * t));
  float r = a * TAU + 0.25 * TAU - side * (0.55 + 0.55 * luck.y) + 0.09 * sin(TAU * (floor(9.0 + 8.0 * luck.z) * t + luck.x)) + 0.22 * wind * wind * (0.7 + 0.3 * sin(TAU * (31.0 * t + luck.y)));
  return Leaf((MIDDLE + side * 0.022) * vec2(cos(a * TAU), sin(a * TAU)), vec2(cos(r), sin(r)), (side > 0.0 ? 0.92 : 0.66) * (0.95 + 0.42 * luck.z), luck.y);
}
vec3 season(float luck) { return luck > 0.86 ? vec3(1.55, 1.12, 0.62) : mix(vec3(0.86, 0.95, 0.85), vec3(1.12, 1.08, 0.9), luck); }
/** A living branch: the wind goes round it, some leaves fall and grow again. */
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  glow = vec4(0.0);
  if (textureSize(ringMap, 0).x < 8) return vec4(0.0);
  vec4 sum = vec4(0.0), wood = D > 0.62 && D < 0.83 ? at_(ringArt, q, 0.0) : vec4(0.0);
  float base = floor(th * LEAVES);
  for (int over_ = 0; over_ < 2; over_++) {
    if (over_ == 1) sum = over(wood, sum);
    for (int n = -4; n < 5; n++) {
      float own = whole(base + float(n), LEAVES), which = whole(own, 3.0);
      if ((which < 0.5) != (over_ == 0)) continue;
      Leaf l = leaf(own, t);
      float size = l.size, turn_ = whole(own, LEAVES / FALLING);
      if (turn_ == 1.0) {
        float p = age(floor(own * FALLING / LEAVES), t);
        size *= smoothstep(0.0, 0.2, p) * step(p, 0.6);
      }
      if (size < 0.02) continue;
      vec2 v = q - l.at, up = vec2(-l.k.y, l.k.x), at = vec2(dot(v, l.k), dot(v, up)) / size - vec2(0.078, 0.0);
      if (abs(at.x) > 0.087 || abs(at.y) > 0.1) continue;
      at.y /= 1.0 - 0.22 * (0.5 + 0.5 * sin(TAU * (7.0 * t + l.luck * 5.0)));
      vec2 cell_ = vec2(whole(own, 5.0) < 1.5 ? 0.21 : -0.21, -0.21), fall = vec2(0.007, 0.011);
      if (abs(at.y) > 0.087) continue;
      sum.rgb *= 1.0 - 0.5 * at_(ringArt, cell_ + clamp(at - vec2(dot(fall, l.k), dot(fall, up)) / size, -0.087, 0.087) * 2.4, 3.6).a;
      vec4 made = grown(cell_, at, l.k, season(l.luck));
      sum = over(vec4(toned(plain(made)), 1.0) * made.a, sum);
    }
  }
  for (int n = 0; n < 9; n++) { // flowers open and close
    vec3 luck = dice(vec2(float(n), 9.0), 83.0);
    float a = (float(n) + 0.5 + 0.7 * (luck.x - 0.5)) / 9.0;
    vec2 v = q - (MIDDLE + 0.05 * (luck.y - 0.5)) * vec2(cos(a * TAU), sin(a * TAU));
    if (dot(v, v) > 0.0025) continue;
    float r = TAU * luck.z + 0.12 * sin(TAU * (5.0 * t + luck.x)), size = (0.36 + 0.16 * luck.y) * (0.86 + 0.14 * sin(TAU * (3.0 * t + luck.z)));
    vec2 k = vec2(cos(r), sin(r)), at = vec2(dot(v, k), dot(v, vec2(-k.y, k.x))) / size;
    if (max(abs(at.x), abs(at.y)) > 0.087) continue;
    sum.rgb *= 1.0 - 0.45 * at_(ringArt, vec2(-0.21, 0.21) + clamp(at - 0.012, -0.087, 0.087) * 2.4, 3.8).a;
    sum = over(grown(vec2(-0.21, 0.21), at, k, vec3(1.0)), sum);
  }
  if (D > 0.51) for (int n = 0; n < 14; n++) { // leaves in the air
    float p = (age(float(n), t) - 0.6) / 0.36;
    if (p <= 0.0 || p >= 1.0) continue;
    Leaf l = leaf(float(n) * LEAVES / FALLING + 1.0, t);
    vec2 way = normalize(l.at), where = l.at + l.k * 0.078 * l.size + way * 0.09 * p * (2.0 - p) + vec2(0.035 * sin(TAU * 1.5 * p), 0.26 * p * p), v = q - where;
    float r = atan(l.k.y, l.k.x) + 1.1 * sin(TAU * 1.2 * p) * p + 1.5 * p, size = l.size * (1.0 - 0.2 * p);
    vec2 k = vec2(cos(r), sin(r)), at = vec2(dot(v, k), dot(v, vec2(-k.y, k.x)) / (0.76 + 0.24 * cos(TAU * 1.7 * p))) / size;
    if (max(abs(at.x), abs(at.y)) > 0.087) continue;
    float own = float(n) * LEAVES / FALLING + 1.0;
    vec4 made = grown(vec2(whole(own, 5.0) < 1.5 ? 0.21 : -0.21, -0.21), at, k, season(l.luck));
    sum = over(vec4(toned(plain(made)), 1.0) * made.a * smoothstep(1.0, 0.8, p) * smoothstep(1.0, 0.94, D) * smoothstep(0.51, 0.62, D), sum);
  }
  return sum;
}
#endif

#ifdef RING_CHAINS
const vec3 SKY0 = vec3(0.03, 0.032, 0.038), SKY1 = vec3(0.11, 0.11, 0.13);
const float LINKS = 44.0, PULLS = 11.0;
/** The chain is pulled on in jerks: x is how far it has gone, y how slack it is, z how much it still shakes. */
vec3 pull(float t) {
  float now = t * PULLS, u = fract(now), after = max(u - 0.2, 0.0);
  float gone = smoothstep(0.0, 0.2, u) + 0.05 * exp(-after * 9.0) * sin(after * TAU * 4.0);
  return vec3((floor(now) + gone) / PULLS, smoothstep(0.28, 0.85, u) * (1.0 - smoothstep(0.96, 1.0, u)) , exp(-abs(u - 0.2) * 5.0));
}
float hangs(float a, float t, vec3 p) {
  return p.y * (0.016 * sin(TAU * (3.0 * a + 0.2)) + 0.011 * sin(TAU * (8.0 * a - 11.0 * t))) + 0.0045 * p.z * sin(TAU * (6.0 * a - 77.0 * t)) + 0.0025 * sin(TAU * (5.0 * a + 9.0 * t));
}
vec3 iron(vec2 slope) { return at_(ringArt, vec2(-0.21, 0.21) + slope * 0.195, 0.0).rgb; }
/** A forged chain on a hoop. */
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  glow = vec4(0.0);
  vec4 sum = D > 0.64 && D < 0.82 ? at_(ringArt, q, 0.0) : vec4(0.0);
  if (textureSize(ringMap, 0).x < 8) return vec4(0.0);
  sum.rgb = toned(polished(plain(sum), th, t)) * sum.a;
  if (D < 0.58 || D > 0.9) return sum;
  vec3 p = pull(t);
  float base = floor((th - p.x) * LINKS);
  for (int flat_ = 0; flat_ < 2; flat_++) for (int n = -2; n < 3; n++) { // the links that lie flat, then those that stand on edge
    float id = base + float(n), own = whole(id, LINKS);
    if (int(whole(own, 2.0)) != flat_) continue;
    float a = (id + 0.5) / LINKS, luck = dice(vec2(own, 3.0), 61.0).x, turn_ = a + p.x;
    float far = MIDDLE + hangs(turn_, t, p), slant = (hangs(turn_ + 0.01, t, p) - hangs(turn_ - 0.01, t, p)) / (0.02 * TAU * MIDDLE);
    float r = turn_ * TAU + 0.25 * TAU - slant + (luck - 0.5) * 0.16 * p.y + 0.1 * p.z * sin(TAU * (66.0 * t + luck)), roll = flat_ == 1 ? 1.0 : 1.0 - 0.2 * p.y * (0.5 + 0.5 * sin(TAU * (luck + 11.0 * t)));
    vec2 v = q - far * vec2(cos(turn_ * TAU), sin(turn_ * TAU)), k = vec2(cos(r), sin(r)), at = vec2(dot(v, k), dot(v, vec2(-k.y, k.x)) / roll);
    if (abs(at.x) > 0.085 || abs(at.y) > 0.085) continue;
    vec2 cell_ = vec2(flat_ == 0 ? -0.21 : 0.21, -0.21), light = vec2(0.006, 0.009);
    vec2 under = at - vec2(dot(light, k), dot(light, vec2(-k.y, k.x)));
    float shade = at_(ringArt, cell_ + under * 2.4, 3.6).a;
    sum.rgb *= 1.0 - 0.62 * shade;
    vec4 made = at_(ringArt, cell_ + at * 2.4, 1.26);
    if (made.a <= 0.002) continue;
    vec3 m = at_(ringMap, cell_ + at * 2.4, 1.26).rgb;
    vec2 tilt = m.xy * 2.0 - 1.0, slope = tilt.x * k + tilt.y * vec2(-k.y, k.x);
    vec3 c = plain(made) * iron(slope) * 1.75 * m.z;
    sum = over(vec4(toned(polished(clamp(c, 0.0, 1.0), th, t)), 1.0) * made.a, sum);
  }
  return sum;
}
#endif

#ifdef RING_WATER
const vec3 SKY0 = vec3(0.012, 0.035, 0.06), SKY1 = vec3(0.03, 0.17, 0.22);
/** Three waves run round, each rises slowly and falls at once: x is how high it is here, y is where along it. */
vec2 wave(float th, float t) {
  float u = fract(3.0 * th - 12.0 * t), up = smoothstep(0.0, 0.8, u);
  return vec2(u < 0.8 ? up * up : 1.0 - smoothstep(0.8, 1.0, u), u);
}
float ripple(float th, float D, float t) {
  float x = fract(th);
  return 0.52 * licks(vec2(x * 17.0 - 68.0 * t, D * 15.0 + 2.0 * sin(TAU * (th * 2.0 - 5.0 * t))), vec2(17.0, 512.0), 51.0)
    + 0.31 * licks(vec2(x * 41.0 - 123.0 * t, D * 34.0 + 1.5 * sin(TAU * (th * 5.0 + 7.0 * t))), vec2(41.0, 512.0), 52.0)
    + 0.17 * licks(vec2(x * 89.0 - 445.0 * t, D * 72.0), vec2(89.0, 512.0), 53.0);
}
/** Height of the water, how far it is to its edge in y. */
vec2 surface(vec2 q, float t) {
  float D = length(q), th = atan(q.y, q.x) / TAU, n = ripple(th, D, t), up = wave(th, t).x;
  float least = INNER + 0.012 + 0.03 * (n - 0.5) - 0.008 * up, most = OUTER - 0.04 + 0.115 * up + 0.05 * (n - 0.5);
  float rim = min(D - least, most - D), x = clamp((D - least) / (most - least), 0.0, 1.0);
  return vec2(0.05 * sqrt(clamp(rim / 0.045, 0.0, 1.0)) + 0.036 * n + 0.05 * up * x, rim);
}
/** Water that runs round and round, foam on its crests. */
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  glow = vec4(toned(vec3(0.16, 0.62, 0.72)), 1.0) * exp(-(max(D - OUTER, 0.0) + max(INNER - D, 0.0)) / 0.05) * 0.16;
  vec4 sum = vec4(0.0);
  vec2 here = surface(q, t), w = wave(th, t);
  if (here.y > -e) {
    float d = max(0.0028, e), n = ripple(th, D, t);
    vec2 slope = vec2(surface(q + vec2(d, 0.0), t).x, surface(q + vec2(0.0, d), t).x) - here.x;
    vec3 N = normalize(vec3(-slope / d, 1.0));
    float x = clamp((D - INNER) / 0.15, 0.0, 1.4), thin = exp(-here.y / 0.022);
    vec3 c = mix(vec3(0.008, 0.075, 0.15), vec3(0.03, 0.31, 0.43), smoothstep(0.2, 0.85, n + 0.25 * N.y - 0.25 * N.x * -1.0));
    c = mix(c, vec3(0.2, 0.74, 0.72), clamp(0.6 * w.x * x + 0.3 * thin * (0.4 + n), 0.0, 0.85)); // light shines through where it is thin
    float veins = 1.0 - abs(2.0 * licks(vec2(fract(th) * 53.0 - 159.0 * t + 1.4 * n, D * 42.0 + 3.0 * n), vec2(53.0, 512.0), 54.0) - 1.0);
    c += vec3(0.1, 0.3, 0.3) * pow(veins, 5.0) * (0.35 + 0.5 * n);
    float gaze = clamp(1.0 - N.z, 0.0, 1.0), sky = smoothstep(-0.1, 0.9, dot(N, normalize(vec3(-0.35, -0.8, 0.3))));
    c = toned(c + vec3(0.42, 0.62, 0.7) * (0.65 * gaze * sky));
    float shine = max(dot(N, normalize(vec3(-0.32, -0.42, 0.85))), 0.0);
    c = lit_(c, vec3(0.9, 0.97, 1.0) * (0.75 * pow(shine, 90.0) + 0.16 * pow(shine, 14.0)));
    float lace = 1.0 - abs(2.0 * licks(vec2(fract(th) * 97.0 - 388.0 * t + 2.0 * n, D * 80.0 - 2.0 * n), vec2(97.0, 512.0), 55.0) - 1.0);
    lace = 0.55 * lace + 0.6 * licks(vec2(fract(th) * 190.0 - 760.0 * t, D * 150.0), vec2(190.0, 1024.0), 56.0);
    float crest = smoothstep(0.42, 0.85, w.y) * smoothstep(1.0, 0.93, w.y), foam = crest * exp(-here.y / 0.022) * 0.95 * smoothstep(0.35, 1.0, x) + 0.2 * exp(-here.y / 0.005) + 0.2 * crest * x;
    c = mix(c, toned(vec3(0.74, 0.89, 0.92)) * (0.8 + 0.25 * N.z - 0.2 * slope.x / d), smoothstep(0.75, 1.12, foam + 0.75 * lace) * 0.92);
    sum = vec4(clamp(c, 0.0, 1.0), 1.0) * (0.95 * smoothstep(-e, e, here.y));
  }
  // drops torn off the crests
  if (D > 0.72) for (int n = 0; n < 3; n++) for (int k = 0; k < 7; k++) {
    float own = float(n * 7 + k), beat = 44.0 * t + dice(vec2(own, 1.0), 57.0).x, a = fract(beat), born = (floor(beat) - dice(vec2(own, 1.0), 57.0).x) / 44.0;
    float turn_ = (12.0 * born + 0.78 + float(n)) / 3.0;
    vec3 luck = dice(vec2(own, whole(floor(beat), 44.0)), 58.0);
    turn_ += (luck.x - 0.75) * 0.05 + a * (0.035 + 0.03 * luck.y);
    if (abs(apart(th, turn_)) > 0.03) continue;
    float far = 0.81 + 0.03 * luck.x + (0.05 + 0.09 * luck.y) * a * (2.0 - 1.6 * a), size = (0.005 + 0.0095 * luck.z * luck.z) * (1.0 - 0.55 * a);
    vec2 v = (q - far * vec2(cos(turn_ * TAU), sin(turn_ * TAU))) / size;
    float off = length(v), bright = 0.45 + 0.55 * smoothstep(0.9, 0.0, length(v + vec2(0.35, 0.4)));
    sum = over(vec4(toned(mix(vec3(0.1, 0.45, 0.55), vec3(0.88, 0.97, 1.0), bright)), 1.0) * smoothstep(1.0 + e / size, 1.0 - e / size, off) * smoothstep(1.0, 0.75, a) * 0.9, sum);
  }
  return sum;
}
#endif

#ifdef RING_HOLE
#define DEEP
#define REACH 1.17
#define BACK(b) (1.0 - (1.0 - b) * (1.0 - b))
const vec3 SKY0 = vec3(0.0), SKY1 = vec3(0.004, 0.002, 0.008);
const float LONG = 1.04, SHORT = 0.845, BEND = 1.7; // how far the gas reaches along the disc and across it, 2 would be an ellipse
const float RIM = 0.668, FALLS = 12.0; // edge of the darkness, how many times in a turn something falls in
/** Gas from the coldest to the hottest. */
vec3 gas(float w) {
  vec3 c = mix(vec3(0.03, 0.008, 0.06), vec3(0.3, 0.045, 0.13), smoothstep(0.0, 0.24, w));
  c = mix(c, vec3(0.82, 0.2, 0.05), smoothstep(0.18, 0.45, w));
  c = mix(c, vec3(1.0, 0.58, 0.18), smoothstep(0.42, 0.7, w));
  return toned(mix(c, vec3(1.0, 0.95, 0.82), smoothstep(0.68, 1.02, w)));
}
/** Clouds of gas along the ring: how dense, how much light of the middle they get, threads. The strip is a little longer than the circle. */
vec3 clouds(float a, float r, float wide) {
  float fine = log2(max(exp2(level) / ringPlace.z * 256.0 / wide, 1.0)) - 0.6;
  return textureLod(ringMap, vec2((fract(a) * 2048.0 + 64.0) / 2176.0, clamp(r, 0.004, 0.996)), max(fine, 0.0)).rgb;
}
/** A black hole: darkness that swallows light, a thin ring of light bent round it and a slanted disc of hot gas. */
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  glow = vec4(0.0);
  if (D < RIM - 0.12 || textureSize(ringMap, 0).x < 8) return vec4(0.0);
  vec2 p = vec2(0.966 * q.x + 0.259 * q.y, 0.966 * q.y - 0.259 * q.x); // the disc is tilted
  float a = atan(p.y, p.x) / TAU, near = 0.5 - 0.5 * cos(TAU * (a - 0.06)); // the side that flies towards us is brighter
  // something falls in: it winds down to the edge, the ring of light answers and a soft wave goes out
  float u = fract(FALLS * t), wave = 0.0, push = 0.0, fed = smoothstep(0.42, 0.6, u) * (1.0 - smoothstep(0.6, 1.0, u)), out_ = (u - 0.52) / 0.48;
  if (out_ > 0.0) {
    float w = D - RIM - 0.36 * out_, some = smoothstep(0.0, 0.18, out_) * smoothstep(1.0, 0.35, out_);
    push = 0.02 * exp(-w * w / 0.0016) * some; // the gas swells where it passes
    w /= w > 0.0 ? 0.014 : 0.05;
    wave = exp(-w * w) * some;
  }
  float shut = smoothstep(RIM - 0.004, RIM + 0.006, D), off = max(D - RIM, 0.0);
  if (D < RIM) glow = vec4(gas(0.6), 1.0) * exp((D - RIM) / 0.02) * (0.1 + 0.3 * near + 0.2 * fed); // its light just reaches over the edge

  // space round the hole is dark, the stars behind it are drawn out into arcs
  float dark = exp(-off * off / 0.06) * smoothstep(1.04, 0.86, D) * shut;
  glow = over(glow, vec4(toned(vec3(0.025, 0.008, 0.055)), 1.0) * dark);
  float row = floor(off / 0.04), many = 11.0 + 2.0 * row, turn_ = fract(th - t * max(4.0 - row, 1.0)) * many, id = floor(turn_);
  vec3 luck = dice(vec2(id, row), 47.0);
  if (row >= 3.0 && luck.x > 0.35) {
    vec2 star = vec2((turn_ - id - 0.5) / many * TAU * D, off - (row + 0.25 + 0.5 * luck.y) * 0.04);
    float along = 0.008 + 0.022 * luck.z, across = max(0.0024, 0.9 * e);
    glow.rgb = min(glow.rgb + toned(vec3(0.86, 0.8, 1.0)) * exp(-star.x * star.x / (along * along) - star.y * star.y / (across * across)) * (0.5 + 0.5 * luck.z) * smoothstep(0.35, 0.75, dark), glow.a);
  }
  // One flow of gas, a disc seen at a slant: a circle at the hole, farther out the streams stretch to both sides.
  vec2 way = pow(abs(p) / D / vec2(LONG, SHORT), vec2(BEND));
  float wide = pow(way.x + way.y, -1.0 / BEND) - RIM + 0.02 * near, rho = (D - RIM - push) / wide;
  // the light it gives off
  float shine = exp(-max(rho - 0.55, 0.0) / 0.3) * (0.1 + 0.28 * near + 0.12 * fed) + 0.36 * wave;
  glow = over(vec4(toned(vec3(1.0, 0.38, 0.1)), 1.0) * min(shine, 0.85) * shut, glow);

  // three layers of clouds, the upper ones shade the lower ones
  vec4 sum = vec4(0.0);
  if (D > RIM - 0.004 && rho < 1.25) {
    float down = min(u / 0.55, 1.0), place = 0.55 + 0.382 * floor(FALLS * t) + 1.15 * down * down, back_ = fract(place - a), r = 0.95 * (1.0 - down * down) + 0.3 * back_, miss = (rho - r) / (0.07 + 0.1 * back_);
    float clump = exp(-miss * miss) * exp(-back_ / 0.13) * smoothstep(0.0, 0.012, back_) * smoothstep(0.0, 0.15, u) * smoothstep(0.62, 0.5, u);
    for (int k = 0; k < 3; k++) {
      float n = float(k), top = k == 0 ? 1.15 : k == 1 ? 0.8 : 1.3; // billows, the hot inner flow, haze
      vec3 m = clouds(a - (k == 0 ? 4.0 : k == 1 ? 7.0 : 3.0) * t + (0.16 + 0.07 * n) * rho + 0.31 * n, rho / top * 0.94 + 0.03, wide * top);
      float r1 = rho / top, bare = (k == 0 ? 0.3 : 0.02) + 0.72 * r1 * r1, body = smoothstep(bare, bare + 0.3, m.r + 0.35 * clump) * smoothstep(1.0, 0.8, r1);
      if (k == 0) body *= smoothstep(0.08, 0.3, rho);
      if (k == 2) body = max(body, smoothstep(0.78, 0.5, r1)); // nothing shines through
      float heat = (1.3 - 0.85 * rho) * (0.56 + 0.52 * near), lit = (0.2 + 1.0 * m.g) * (0.72 + 0.5 * m.b);
      float hot = heat * lit * (k == 1 ? 1.12 : k == 0 ? 1.0 : 0.75) * (1.0 - 0.4 * sum.a) + 0.42 * clump + 0.62 * wave * m.g * m.b + 0.12 * fed * exp(-rho * 2.5);
      sum += vec4(gas(hot), 1.0) * body * (k == 2 ? 0.85 : 0.96) * (1.0 - sum.a);
    }
    sum *= shut;
  }
  // light that has gone round the hole
  float thin = max(0.0036 + 0.002 * near, 0.9 * e), line = (D - RIM - 0.004) / thin, soft = max(D - RIM - 0.004, 0.0) / (0.01 + 0.008 * near + 0.012 * fed);
  return over(vec4(gas(1.0), 1.0) * min(exp(-line * line) * (0.7 + 0.3 * near) + exp(-soft) * shut * (0.16 + 0.34 * near + 0.42 * fed), 1.0), sum);
}
#endif
`;
