/** The gate of hell: a wrought iron ring with lava between its rims, bound with chains. On its lower edge sleeps an iron demon with a door knocker in its teeth.
 * It wakes up, knocks three times, a wave of heat runs round the ring at every blow, and clawed hands climb out from behind the edge. Then it roars, and the hands are dragged back and leave scratches that glow.
 * The picture holds the ring, in its empty middle the head awake and asleep, the lower jaw and a hand, in a corner the knocker.
 * The map says on the ring what is a chain and how much light of the lava falls here, in its middle is hell itself. */
export const GATE = `
#ifdef RING_GATE
#define DEEP
#define COVER
#define SHADE smoothstep(0.9, 0.87, length(q)) // the corner of the picture is not a part of the ring
#define FLOOR 0.69
const vec3 SKY0 = vec3(0.025, 0.012, 0.012), SKY1 = vec3(0.2, 0.05, 0.025);
const vec4 AWAKE = vec4(-0.1870, -0.1750, 0.1824, 0.1520), ASLEEP = vec4(0.1870, -0.1750, 0.1824, 0.1520), JAW = vec4(-0.1500, 0.1650, 0.1333, 0.1285), HAND = vec4(0.1650, 0.1650, 0.1478, 0.1499), KNOCKER = vec4(-0.7800, -0.7800, 0.1060, 0.1065);
const float DOT = 0.0004162, HEADS = 0.84, HANDS = 0.76, RIM = 0.797; // a dot of the painted sheet, how much smaller things are than in the picture
const vec2 HEAD = vec2(0.0, 0.668);
const float BLOWS[5] = float[5](9.5, 10.9, 12.3, 32.6, 34.0);
const vec4 GRIPS[5] = vec4[5](vec4(-2.56, 13.4, 31.0, 1.0), vec4(-0.6, 15.3, 37.2, -1.0), vec4(0.36, 17.6, 41.0, 1.0), vec4(2.42, 20.0, 44.2, -1.0), vec4(0.36, 1.2, 7.4, 1.0)); // where, from when, until when, a right hand or a left one
vec2 spun(vec2 v, float a) { return vec2(cos(a) * v.x + sin(a) * v.y, cos(a) * v.y - sin(a) * v.x); }
vec4 part(vec4 box, vec2 v, float blur) {
  vec2 far = abs(v) - box.zw;
  return max(far.x, far.y) > 0.0 ? vec4(0.0) : at_(ringArt, box.xy + v, blur);
}
/** The hottest part of a fire: of the chosen colour too. */
vec3 white(vec3 usual) { return ringTone.a > 0.5 ? mix(ringTone.rgb, vec3(1.0), 0.72) : usual; }
float roars(float now) { return smoothstep(24.0, 24.7, now) * smoothstep(29.6, 28.6, now); }
/** How hot the gate is. */
float heats(float now) { return 0.24 + 0.3 * smoothstep(9.5, 13.0, now) + 0.46 * smoothstep(22.5, 25.5, now) * smoothstep(33.0, 29.0, now) - 0.3 * smoothstep(36.0, 45.0, now); }
/** A wave of heat that runs from the knocker both ways up to the top: how strong it is here, and how the iron still trembles. */
vec2 blow(float th, float now) {
  vec2 sum = vec2(0.0);
  float away = abs(apart(th, 0.25));
  for (int k = 0; k < 5; k++) {
    float d = now - BLOWS[k];
    if (d < 0.0 || d > 2.6) continue;
    float tail = away - 0.27 * d;
    sum += vec2(exp(-squared(tail / (tail > 0.0 ? 0.018 : 0.07))) * exp(-0.75 * d) * smoothstep(2.6, 1.9, d) * smoothstep(0.0, 0.12, d), exp(-3.4 * d) * smoothstep(0.0, 0.03, d));
  }
  return min(sum, 1.0);
}
/** The same far off, in hell itself: it slowly swells and fades, nothing flashes. */
float echo(float now) {
  float sum = 0.0;
  for (int k = 0; k < 5; k++) {
    float d = now - BLOWS[k];
    if (d > 0.0 && d < 4.0) sum += 0.45 * smoothstep(0.0, 0.7, d) * smoothstep(4.0, 0.7, d);
  }
  return min(sum, 0.7);
}
/** Turn of the knocker away from the iron, 0 when it lies on it. */
float raised(float now) {
  float a = 0.0;
  for (int k = 0; k < 5; k++) {
    float d = now - BLOWS[k];
    if (d > -1.1 && d < 0.0) a = 1.25 * smoothstep(-1.1, -0.2, d) * (1.0 - squared(clamp((d + 0.13) / 0.13, 0.0, 1.0)));
    else if (d >= 0.0 && d < 0.9) a = max(a, 0.3 * abs(sin(11.0 * d)) * exp(-5.0 * d) * smoothstep(0.9, 0.6, d));
  }
  return a;
}
vec4 demon(vec2 q, float now, float t, float e, vec3 fire, inout float dark) {
  vec2 v = q - HEAD;
  if (dot(v, v) > 0.066) return vec4(0.0);
  float wakes = smoothstep(7.6, 8.8, now) * smoothstep(46.6, 45.0, now), roar = roars(now), breath = sin(TAU * 12.0 * t);
  float opens = 0.05 * (1.0 - wakes) * (0.5 + 0.5 * breath) + roar * (0.86 + 0.14 * sin(TAU * 170.0 * t)) + 0.42 * smoothstep(38.6, 39.1, now) * smoothstep(40.8, 40.0, now) * (0.8 + 0.2 * sin(TAU * 130.0 * t)), swings = raised(now);
  float turns = wakes * (0.75 * (smoothstep(13.2, 14.0, now) - 2.0 * smoothstep(15.2, 16.2, now) + 2.0 * smoothstep(19.0, 20.0, now) - smoothstep(22.5, 23.3, now)) * -1.0 + 0.7 * smoothstep(35.6, 36.4, now) * smoothstep(43.0, 42.0, now) * cos(TAU * smoothstep(37.0, 42.0, now)));
  dark *= 1.0 - 0.62 * smoothstep(1.25, 0.7, length((v - vec2(0.012, 0.03)) / vec2(0.138, 0.165)));
  v -= vec2(0.0028 * roar * sin(TAU * 610.0 * t), 0.004 * breath * (1.0 - roar) - 0.012 * roar + 0.0035 * roar * sin(TAU * 530.0 * t));
  v = spun(v, 0.035 * turns + 0.02 * sin(TAU * 7.0 * t) * wakes);
  vec2 bent = v / HEADS;
  bent.x += 0.021 * turns * max(1.0 - squared(bent.x / 0.15), 0.0) * smoothstep(-0.16, 0.0, bent.y); // it looks aside
  float ear = smoothstep(0.1, 0.17, abs(bent.x));
  bent.y += ear * (0.012 * roar + 0.011 * smoothstep(0.93, 1.0, sin(TAU * (9.0 * t + 0.23 * step(0.0, v.x)))) * sin(TAU * 260.0 * t));
  // The lids go up from below
  vec4 made = part(AWAKE, bent, 0.0), idle = part(ASLEEP, bent, 0.0);
  vec2 eye = vec2(abs(bent.x + 3.0 * DOT) - 135.0 * DOT, bent.y - 49.0 * DOT) / DOT;
  float blink = wakes * (1.0 - smoothstep(0.985, 0.995, sin(TAU * (11.0 * t + 0.1)))), lids = smoothstep(-7.0, 7.0, eye.y + 0.16 * eye.x - mix(52.0, -58.0, blink)), near = smoothstep(1.15, 0.95, length(eye / vec2(82.0, 56.0)));
  made = mix(idle, made, mix(wakes * (0.55 + 0.45 * heats(now)), lids, near));
  vec4 sum = vec4(0.0);
  if (made.a > 0.0) {
    vec3 c = plain(made);
    float hot = smoothstep(0.12, 0.4, c.r - c.b);
    c = mix(c, toned(c), smoothstep(0.42, 0.62, (c.r - c.b) / max(c.r, 0.1))); // light on the iron, but not horns and fangs
    c = lit_(c, fire * hot * near * lids * (0.25 + 0.5 * roar + 0.12 * sin(TAU * 31.0 * t)));
    c = lit_(c, fire * (0.1 + 0.55 * c) * smoothstep(0.02, 0.13, bent.y) * (0.75 * roar + 0.12)); // light from the throat and from the lava below
    sum = vec4(c, 1.0) * made.a;
  }
  if (sum.a > 0.995) return sum;
  float falls = 118.0 * opens * DOT;
  if (v.y > 0.0) { // the knocker
    float radius = 0.056, near_ = 1.0 + 0.2 * sin(swings);
    vec2 w = v - vec2(0.0, (292.0 * DOT + falls) * HEADS);
    vec2 on = vec2(w.x / near_, w.y / max(cos(swings), 0.12) / near_ - radius) / radius;
    vec4 ring_ = part(KNOCKER, on * 0.1062, max(log2(1.0 / max(cos(swings), 0.12)), 0.0));
    if (ring_.a > 0.0) sum = over(sum, vec4(clamp(plain(ring_) * (1.12 + 0.35 * sin(swings)), 0.0, 1.0), 1.0) * ring_.a);
    vec2 cast_ = on - vec2(0.12, 0.12 + 0.9 * sin(swings));
    dark *= 1.0 - 0.45 * exp(-squared((length(cast_) - 0.84) / 0.16));
    sum = over(sum, vec4(0.0, 0.0, 0.0, 0.5 * exp(-squared((length(cast_) - 0.84) / 0.16)) * step(length(v), 0.17) * smoothstep(0.0, 0.02, w.y)) * part(JAW, bent - vec2(0.0, 213.5 * DOT + falls), 0.0).a);
  }
  vec4 jaw = part(JAW, bent - vec2(0.0, 213.5 * DOT + falls), 0.0);
  if (jaw.a > 0.0) {
    vec3 c = plain(jaw);
    c = mix(c, toned(c), smoothstep(0.42, 0.62, (c.r - c.b) / max(c.r, 0.1)));
    c *= mix(0.72, 1.0, smoothstep(0.1, 0.16, bent.y - falls));
    c = lit_(c, fire * (0.08 + 0.6 * c) * (0.15 + 0.8 * roar * smoothstep(0.17, 0.11, bent.y - falls)));
    sum = over(sum, vec4(c, 1.0) * jaw.a);
  }
  vec2 deep = vec2(bent.x / (152.0 * DOT), (bent.y - 258.0 * DOT) / (70.0 * DOT + falls));
  float mouth = smoothstep(1.0, 0.93, abs(deep.x)) * step(0.0, deep.y) * smoothstep(1.0, 0.97, deep.y);
  if (mouth > 0.0) {
    float burns = licks(vec2(bent.x * 70.0 + 40.0, bent.y * 38.0 + 400.0 + 480.0 * t), vec2(4096.0, 480.0), 341.0);
    vec3 c = mix(vec3(0.02, 0.006, 0.006), vec3(0.16, 0.03, 0.02), deep.y * (1.0 - abs(deep.x)));
    c = lit_(c, (fire * 1.2 + (ringTone.a > 0.5 ? vec3(0.12) : vec3(0.0, 0.16, 0.05)) * burns) * min(roar + 0.4 * opens, 1.0) * (0.35 + 1.1 * burns) * smoothstep(1.1, 0.2, length(deep - vec2(0.0, 0.62))));
    sum = over(sum, vec4(c, 1.0) * mouth);
  }
  return sum;
}
/** A hand from behind the edge: first the knuckles, then the fingers come down over the iron one by one, drum on it, and in the end are dragged away. */
vec4 grip(int k, vec2 q, float now, float t, float e, vec3 fire, inout float dark, inout float scratched) {
  vec4 it = GRIPS[k];
  float since = now - it.y, left = now - it.z;
  if (since < 0.0 || left > 6.5) return vec4(0.0);
  vec2 way = vec2(cos(it.x), sin(it.x));
  float w = RIM - dot(q, way), u = dot(q, vec2(-way.y, way.x)) * it.w;
  if (w < -0.08 || w > 0.22 || abs(u) > 0.16) return vec4(0.0);
  const float size_ = DOT * HANDS;
  float n = float(k), drags = smoothstep(-2.4, -0.1, left), jerks = clamp(drags + 0.05 * sin(TAU * 3.0 * drags) * step(0.0, -left), 0.0, 1.0), rises = smoothstep(0.0, 0.7, since) * smoothstep(0.75, 0.15, left);
  // Glowing scratches where the claws went
  if (left > -2.4) for (int f = 0; f < 4; f++) {
    vec2 tip = vec2(f == 0 ? -200.0 : f == 1 ? -62.0 : f == 2 ? 52.0 : 198.0, f == 0 ? 440.0 : f == 1 ? 520.0 : f == 2 ? 485.0 : 395.0) * size_;
    float upto = tip.y * mix(1.0, 0.45, jerks), line = u - tip.x - 0.0012 * sin(w * 60.0 + float(f) * 2.0), thin = 0.0034 * smoothstep(tip.y + 0.003, tip.y - 0.05, w) + 0.0003, wide = max(thin, 0.8 * e);
    scratched = max(scratched, exp(-squared(line / wide)) * thin / wide * step(w, tip.y) * smoothstep(upto - 0.004, upto + 0.004, w + step(0.0, left)) * exp(-max(left + 0.6 * (tip.y - w) / tip.y, 0.0) * 0.55) * smoothstep(6.5, 4.0, left));
  }
  if (rises <= 0.0) return vec4(0.0);
  float tense = 0.006 * sin(TAU * (9.0 * t + 0.3 * n)) + 0.004 * roars(now) * sin(TAU * (190.0 * t + 0.3 * n)), dots = (u + tense) / size_ + 1450.0;
  if (w < 0.0) { // knuckles
    float y_ = 1290.0 + w / (size_ * max(rises, 0.04)) ;
    vec4 made = part(HAND, vec2(dots - 1450.0, y_ - 1475.0) * DOT, 0.0);
    if (made.a <= 0.0) return made;
    vec3 c = plain(made);
    return vec4(lit_(c * 0.92, fire * 0.1), 1.0) * made.a * smoothstep(0.0, 0.1, rises);
  }
  float y0 = 1290.0 + w / size_;
  vec4 ends = vec4(0.0); // how far every finger is stretched
  float drums = smoothstep(0.2, 0.6, sin(TAU * (6.0 * t + 0.27 * n))) * (1.0 - drags) * (1.0 - roars(now));
  for (int f = 0; f < 4; f++) {
    float s = float(f), lifts = drums * squared(max(sin(TAU * (52.0 * t - 0.13 * s + 0.2 * n)), 0.0));
    ends[f] = smoothstep(0.55 + 0.17 * s, 1.0 + 0.17 * s, since) * (1.0 - 0.27 * lifts) * mix(1.0, 0.5, jerks) * smoothstep(0.32 + 0.05 * s, 0.0, left);
  }
  float one = smoothstep(1262.0, 1288.0, dots), two = smoothstep(1452.0, 1482.0, dots), three = smoothstep(1652.0, 1678.0, dots + 0.2 * max(y0 - 1400.0, 0.0));
  float end_ = mix(mix(mix(ends.x, ends.y, one), ends.z, two), ends.w, three);
  if (end_ < 0.05) return vec4(0.0);
  vec2 at = vec2(dots - 1450.0, 1290.0 + w / (size_ * end_) - 1475.0) * DOT;
  float up = 1.0 - end_;
  dark *= 1.0 - 0.6 * part(HAND, at - vec2(0.012, 0.012 + 0.03 * up) * vec2(it.w, 1.0), 3.0).a;
  vec4 made = part(HAND, at, max(log2(1.0 / end_), 0.0));
  if (made.a <= 0.0) return made;
  vec3 c = plain(made) * (0.92 + 0.35 * up);
  c = lit_(c, fire * (0.12 + 0.55 * c) * smoothstep(0.02, 0.1, w) * smoothstep(0.16, 0.08, w) * (0.35 + 0.5 * heats(now)));
  return vec4(clamp(c, 0.0, 1.0), 1.0) * made.a;
}
/** Sparks go up from the lava. */
vec4 sparks(vec2 q, float now, float t, float hot, vec3 fire) {
  vec4 sum = vec4(0.0);
  for (int k = 0; k < 36; k++) {
    vec3 luck = dice(vec2(float(k), 1.0), 351.0);
    float turns = 11.0 + floor(9.0 * luck.z), u = fract(turns * t + luck.x), a = TAU * luck.y;
    if (abs(q.x - 0.735 * cos(a)) > 0.12) continue;
    vec3 more = dice(vec2(float(k), 2.0), 352.0);
    if (more.z > hot + 0.12) continue;
    vec2 from_ = vec2(cos(a), sin(a)) * 0.735, at = from_ + vec2(0.05 * sin(TAU * (u * (1.0 + more.x) + more.y)) + 0.05 * (more.x - 0.5), -(0.24 + 0.3 * more.y) * u), v = q - at;
    if (dot(v, v) > 0.0016) continue;
    float r = (0.0032 + 0.0042 * more.x) * (1.0 - 0.6 * u), d = dot(v, v) / (r * r), shows = smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.55, u) * (0.7 + 0.3 * sin(TAU * (u * 9.0 + luck.y)));
    sum = over(sum, vec4(mix(fire, white(vec3(1.0, 0.95, 0.72)), exp(-d * 1.4) * (1.0 - 0.5 * u)), 1.0) * min(exp(-d) + 0.22 * exp(-d / 7.0), 1.0) * shows);
  }
  return sum;
}
/** Hell, painted: lava falls and flows, smoke goes over the sky, somebody walks about the castle with a light. */
vec4 beyond(vec2 q, float now, float t, float hot, float wave, vec3 fire) {
  vec2 p = q, fall = vec2(q.x - 0.45 + 0.13 * (q.y - 0.1), q.y - 0.1);
  float flows = smoothstep(0.105, 0.05, abs(fall.x)) * smoothstep(0.36, 0.28, abs(fall.y)), one = fract(30.0 * t), two = fract(30.0 * t + 0.5);
  p += 0.0022 * vec2(sin(TAU * (29.0 * t + 6.0 * q.y)), sin(TAU * (23.0 * t + 5.0 * q.x))) * smoothstep(0.0, 0.4, q.y);
  vec3 c = at_(ringMap, p * 0.75, 0.0).rgb;
  if (flows > 0.0) {
    vec2 down = vec2(-0.015, 0.13);
    vec3 a = at_(ringMap, (p - down * (one - 0.5)) * 0.75, 0.0).rgb, b = at_(ringMap, (p - down * (two - 0.5)) * 0.75, 0.0).rgb;
    c = mix(c, mix(a, b, abs(2.0 * one - 1.0)), flows);
  }
  float red = smoothstep(0.03, 0.12, c.r - c.b), bright = smoothstep(0.45, 0.8, c.r) * smoothstep(0.2, 0.42, c.r - c.b);
  c = mix(c, toned(c), red);
  float stream = licks(vec2(q.x * 16.0 + 40.0, q.y * (flows > 0.5 ? 7.0 : 16.0) + 400.0 - 192.0 * t), vec2(4096.0, 192.0), 361.0);
  c *= 0.78 + 0.4 * hot + 0.35 * wave;
  c = lit_(c, fire * bright * (0.7 * smoothstep(0.35, 0.8, stream) + 0.3 * wave));
  float windows = smoothstep(0.05, 0.16, c.r - at_(ringMap, p * 0.75, 4.5).r) * smoothstep(0.02, -0.06, q.y) * smoothstep(-0.12, -0.2, q.x) * smoothstep(-0.36, -0.3, q.y);
  vec2 room = q * 17.0 + 60.0;
  c = lit_(c, vec3(1.0, 0.6, 0.2) * windows * smoothstep(0.35, 0.65, looped(vec2(48.0 * t + floor(room.x), room.y), 48.0, 362.0)) * 0.42);
  // Smoke with fire under it
  float cloud = 0.62 * looped(vec2(3.2 * q.x + 16.0 * t + 20.0, 6.0 * q.y + 9.0), 16.0, 363.0) + 0.38 * looped(vec2(7.0 * q.x + 32.0 * t + 40.0, 13.0 * q.y + 17.0), 32.0, 364.0), sky = smoothstep(0.05, -0.3, q.y);
  c = lit_(c, fire * vec3(0.8, 0.45, 0.4) * sky * smoothstep(0.5, 0.75, cloud) * (0.1 + 0.34 * hot + 0.3 * wave));
  c *= 1.0 - 0.45 * sky * smoothstep(0.5, 0.25, cloud) * (1.0 - bright);
  float steam = looped(vec2(5.0 * q.x - 16.0 * t + 32.0, 7.0 * q.y + 48.0 * t), 64.0, 365.0);
  vec2 foot = q - vec2(0.38, 0.42);
  c = lit_(c, fire * (0.3 + 0.25 * sin(TAU * 17.0 * t) * 0.4 + 0.3 * steam) * exp(-dot(foot, foot) / 0.03));
  return vec4(c, 1.0);
}
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  float now = 48.0 * fract(t), inside_ = mix(ringBack, 1.0, 0.2), dark = 1.0, scratched = 0.0, hot = heats(now), flick = 0.5 + 0.5 * sin(TAU * 27.0 * t) * sin(TAU * 41.0 * t);
  vec2 blows = blow(th, now);
  vec3 fire = toned(vec3(1.0, 0.4, 0.09));
  float burning = min(0.55 + 0.55 * hot + 0.7 * blows.x, 1.4), off = D < INNER ? INNER - D : max(D - OUTER, 0.0);
  glow = vec4(fire, 1.0) * min((0.3 * hot + 0.4 * blows.x + 0.05 * flick) * exp(-off / 0.035), 0.8);
  if (D > 0.77 && D < 0.96) { // flames along the outer edge
    float sways = 0.35 * sin(TAU * (30.0 * t + 6.0 * th)) + 1.6 * licks(vec2(fract(th) * 60.0, D * 20.0 + 100.0 - 144.0 * t), vec2(60.0, 144.0), 373.0), around = fract(th) * 100.0 + 200.0 + sways;
    float n = 0.5 * licks(vec2(around, D * 24.0 + 100.0 - 192.0 * t), vec2(100.0, 192.0), 371.0) + 0.32 * licks(vec2(around * 2.0, D * 52.0 + 300.0 - 480.0 * t), vec2(200.0, 480.0), 372.0) + 0.18 * licks(vec2(around * 4.0, D * 110.0 + 300.0 - 960.0 * t), vec2(400.0, 960.0), 374.0);
    float tall_ = (0.03 + 0.1 * max(hot - 0.3, 0.0) + 0.05 * blows.x) * (1.0 - 0.35 * q.y / D), up = max(D - 0.79, 0.0) / tall_, body = 1.5 * n - 0.05 - 0.72 * up, flame = smoothstep(0.0, 0.42, body) * smoothstep(0.955, 0.9, D);
    vec3 c = mix(mix(fire * vec3(0.75, 0.42, 0.4), fire, smoothstep(0.05, 0.3, body)), mix(fire, white(vec3(1.0, 0.88, 0.5)), 0.8), smoothstep(0.3, 0.75, body));
    glow = over(vec4(c, 1.0) * flame * 0.94, glow);
  }
  if (D < 0.72 && ringView > 0.5) {
    vec4 view = beyond(q, now, t, hot, echo(now), fire) * inside_;
    view.rgb *= 1.0 - 0.45 * smoothstep(0.5, 0.66, D);
    glow = over(glow * 0.75, view);
  }
  vec4 air = sparks(q, now, t, hot + 0.4 * blows.y, fire), sum = vec4(0.0);
  float before = smoothstep(0.655, 0.667, D);
  glow = over(air * (1.0 - before), glow);
  sum = air * before;
  if (D < 0.5 || D > 0.97) return sum;
  if (ringGuest > 0.5) {
    sum = over(sum, demon(q, now, t, e, fire, dark));
    for (int k = 0; k < 5 && sum.a < 0.995; k++) sum = over(sum, grip(k, q, now, t, e, fire, dark, scratched));
  }
  if (D > 0.92 || D < 0.54 || sum.a > 0.995) return sum;
  vec3 kinds = at_(ringMap, q, 0.0).rgb;
  float rattles = ringGuest * (0.0065 * blows.y + 0.0022 * roars(now)), hangs = 0.0022;
  vec2 way = vec2(cos(TAU * th), sin(TAU * th)), p = q + kinds.r * (rattles * vec2(sin(TAU * (520.0 * t + 5.0 * q.y)), sin(TAU * (610.0 * t + 4.0 * q.x))) + hangs * vec2(sin(TAU * (13.0 * t + 0.6 * q.y)), 0.6 * sin(TAU * (17.0 * t + 0.8 * q.x))));
  p += way * 0.0022 * ringGuest * blows.y * sin(TAU * 480.0 * t);
  vec4 made = at_(ringArt, p, 0.0);
  if (made.a <= 0.0) return sum;
  vec3 c = plain(made);
  float melts = smoothstep(0.16, 0.4, c.r - c.b) * smoothstep(0.3, 0.5, c.r), core = smoothstep(0.3, 0.62, c.g) * melts;
  float turn_ = fract(th), runs = 0.6 * licks(vec2(turn_ * 80.0 + 160.0 * t, D * 30.0 + 40.0), vec2(80.0, 4096.0), 381.0) + 0.4 * licks(vec2(turn_ * 170.0 + 510.0 * t, D * 60.0 + 40.0), vec2(170.0, 4096.0), 382.0);
  vec3 metal = polished(mix(c, toned(c), smoothstep(0.03, 0.12, c.r - c.b) * (1.0 - kinds.b)), th, t), lava = toned(c);
  float warm = mix(1.0, (0.5 + 0.7 * smoothstep(0.2, 0.75, runs)) * min(0.6 + hot, 1.25), melts), cools = min(warm, 1.0);
  lava *= warm * (ringTone.a > 0.5 ? vec3(1.0) : vec3(1.0, cools, cools * cools)); // what cools down turns red first
  lava = lit_(lava, fire * melts * (0.55 * blows.x + 0.4 * max(hot - 0.4, 0.0)) + white(vec3(1.0, 0.8, 0.45)) * core * (0.75 * smoothstep(0.55, 0.85, runs) * (0.3 + hot) + 0.6 * blows.x));
  c = mix(metal, lava, melts);
  c = lit_(c, fire * kinds.g * (1.0 - melts) * (0.06 + 0.7 * c) * burning * (0.7 + 0.5 * runs));
  c = lit_(c, (ringTone.a > 0.5 ? fire : vec3(1.0, 0.26, 0.05)) * 0.3 * max(hot - 0.62, 0.0) * (1.0 - melts) * (0.3 + c)); // iron that begins to glow
  c = clamp(c * mix(dark, 1.0, 0.55 * core), 0.0, 1.0);
  scratched *= 1.0 - melts;
  c = lit_(c * (1.0 - 0.7 * smoothstep(0.02, 0.3, scratched)), mix(fire, white(vec3(1.0, 0.75, 0.24)), scratched) * smoothstep(0.12, 0.8, scratched));
  return over(sum, vec4(c, 1.0) * made.a);
}
#endif
`;
