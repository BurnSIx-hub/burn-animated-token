/** Black roses on silver: the lock in the shape of a heart beats and drives blood through the thorns, and where it has come, a rose turns red and opens.
 * Then the blood goes back, the roses turn black, dry up, fall apart and grow again. A death's-head hawkmoth comes to drink, if it is wanted.
 * The picture holds the silver with the thorns, in its empty middle a rose at four ages, in the corners the parts of the moth, two petals and a drop.
 * The map is the same ring with blood in the thorns, in its middle the night behind the ring, in the corners four clouds. */
export const ROSES = `
#ifdef RING_ROSES
#define DEEP
#define COVER
#define SHADE smoothstep(0.9, 0.87, length(q)) // the corners of the picture are not a part of the ring
#define FLOOR 0.69
const vec3 SKY0 = vec3(0.03, 0.02, 0.05), SKY1 = vec3(0.17, 0.06, 0.11);
const vec4 BUD = vec4(-0.2050, -0.2050, 0.2040, 0.2040), HALF_ = vec4(0.2050, -0.2050, 0.2040, 0.2040), OPEN_ = vec4(-0.2050, 0.2050, 0.2040, 0.2040), DRY = vec4(0.2050, 0.2050, 0.2040, 0.2040), BODY = vec4(-0.7800, -0.7800, 0.1160, 0.1160), FORE = vec4(-0.7800, 0.7800, 0.1160, 0.1160), HIND = vec4(0.7800, 0.7800, 0.1160, 0.1160), PETAL = vec4(0.7220, -0.8380, 0.0560, 0.0560), CURL = vec4(0.8380, -0.8380, 0.0560, 0.0560), GEMMA = vec4(0.7800, -0.7220, 0.0560, 0.0560);
const float WIDE = 0.2; // the open rose in the picture
const vec3 GROWN[13] = vec3[13](vec3(-0.5698, -0.4917, 0.137), vec3(0.5326, -0.5421, 0.137), vec3(-0.5235, 0.5334, 0.137), vec3(0.5411, 0.5128, 0.137), vec3(-0.3980, -0.6520, 0.090), vec3(-0.0120, -0.7350, 0.084), vec3(0.2430, -0.6820, 0.082), vec3(0.6550, -0.3250, 0.090), vec3(0.7420, -0.1000, 0.082), vec3(0.6280, 0.2450, 0.092), vec3(0.1900, 0.6920, 0.082), vec3(-0.7820, -0.0500, 0.090), vec3(-0.6220, 0.2320, 0.092)); // where a rose is, how large
const vec2 TIPS[6] = vec2[6](vec2(0.846, 0.035), vec2(0.8, 0.335), vec2(-0.846, 0.15), vec2(0.137, 0.828), vec2(0.352, 0.79), vec2(-0.585, 0.612)); // thorns that blood drips from
const vec2 HEART = vec2(0.0, 0.8), PLACE1 = vec2(0.533, -0.542), PLACE2 = vec2(-0.524, 0.533);
const vec3 BLOOD = vec3(0.86, 0.07, 0.09);
vec2 spun(vec2 v, float a) { return vec2(cos(a) * v.x + sin(a) * v.y, cos(a) * v.y - sin(a) * v.x); }
vec4 part(vec4 box, vec2 v, float blur) {
  vec2 far = abs(v) - box.zw;
  return max(far.x, far.y) > 0.0 ? vec4(0.0) : at_(ringArt, box.xy + v, blur);
}
/** From the lock, 0, to the top of the ring, 1. */
float climbs(vec2 q) { return 1.0 - abs(atan(q.x, -q.y)) / 3.14159; }
/** The heart: two knocks, forty times in a turn; without blood in the thorns it hardly beats. */
float knocks(float t, float late) {
  float u = fract(40.0 * t - late);
  return exp(-8.0 * u) * smoothstep(0.0, 0.04, u) + (u > 0.27 ? 0.65 * exp(-8.0 * (u - 0.27)) * smoothstep(0.27, 0.31, u) : 0.0);
}
float strong(float now) { return 0.22 + 0.78 * smoothstep(0.3, 2.0, now) * smoothstep(33.0, 29.0, now); }
/** Whether the blood has come up to here. */
float fills(float a, float now, float rough) {
  a += 0.05 * (rough - 0.5);
  return smoothstep(a - 0.02, a + 0.03, (now - 2.0) / 12.0) * smoothstep(a - 0.03, a + 0.06, 1.05 - (now - 27.0) / 6.0);
}
/** A black rose keeps its light and shade; blood gives it colour. */
vec3 dyed(vec3 c, float red) {
  float l = dot(c, vec3(0.3, 0.59, 0.11)), own = smoothstep(0.03, 0.14, c.r - max(c.g, c.b));
  vec3 black = l * vec3(0.5, 0.42, 0.52) + 0.42 * smoothstep(0.13, 0.55, l) * vec3(0.46, 0.4, 0.54);
  return mix(mix(c, black, max(own, 0.35)), toned(clamp(c * vec3(1.16, 1.0, 1.0), 0.0, 1.0)), red * own);
}
/** A rose, L seconds after the blood has come to it; it goes away after W seconds. */
vec4 bloom(vec2 v, float L, float W, float beat, float salt) {
  float rad = length(v) / WIDE, rough = looped(vec2(v.x * 40.0 + 20.0, v.y * 40.0), 64.0, 201.0 + salt);
  float red = smoothstep(0.0, 0.35, L / 3.2 * 1.5 - rad - 0.25 * rough) * smoothstep(0.0, 0.35, 1.5 - (L - W) / 3.4 * 1.6 - rad + 0.25 * rough);
  vec4 made;
  if (L < 37.0) {
    float u = smoothstep(0.0, 5.0, L), k = smoothstep(0.2, 0.7, u);
    made = part(HALF_, spun(v, 0.3 * u) / (1.0 + 0.3 * u), 0.0);
    if (k > 0.0) made = over(part(OPEN_, spun(v, -0.3 * (1.0 - u)) / (0.78 + 0.22 * u), 0.0) * k, made * smoothstep(1.0, 0.75, k));
  } else if (L < 43.5) {
    float dries = (L - 37.0) / 3.5, gone = clamp((L - 40.5) / 3.0, 0.0, 1.0), small_ = 1.0 - 0.22 * gone;
    made = part(DRY, spun(v, 0.25 * gone) / small_, 0.0);
    vec3 withered = plain(made);
    made.rgb = mix(withered, vec3(dot(withered, vec3(0.3, 0.59, 0.11))), 0.35) * 0.82 * made.a;
    float k = smoothstep(0.0, 0.3, dries * 1.75 - 1.05 + 0.6 * rad - 0.35 * (rough - 0.5));
    if (k < 1.0) { vec4 fresh = part(OPEN_, v, 0.0); fresh.rgb = dyed(plain(fresh), 0.0) * fresh.a; made = mix(fresh, made, k); }
    if (gone > 0.0) { // it falls apart from the edge, a bud is already under it
      float chips = looped(vec2(atan(v.y, v.x) / TAU * 9.0 + 9.0, rad * 3.0), 9.0, 221.0 + salt);
      made *= smoothstep(0.0, 0.12, 1.45 - 1.6 * gone - 0.75 * rad + 0.5 * (chips - 0.5));
      vec4 bud = part(BUD, v / (0.35 + 0.65 * gone), 0.0);
      bud.rgb = dyed(plain(bud), 0.0) * bud.a;
      made = over(made, bud * smoothstep(0.0, 0.3, gone));
    }
    return made;
  } else {
    float u = smoothstep(43.5, 48.0, L), k = smoothstep(0.25, 0.75, u);
    made = part(BUD, spun(v, 0.25 * u) / (1.0 + 0.45 * u), 0.0);
    if (k > 0.0) made = over(part(HALF_, spun(v, -0.25 * (1.0 - u)) / (0.62 + 0.38 * u), 0.0) * k, made * smoothstep(1.0, 0.75, k));
  }
  if (made.a <= 0.0) return made;
  vec3 c = plain(made);
  c = dyed(c, red);
  c = lit_(c, toned(BLOOD) * red * (0.05 + 0.32 * beat) * smoothstep(1.1, 0.0, rad) * (0.25 + 1.5 * dot(c, vec3(0.4))));
  return vec4(c, 1.0) * made.a;
}
/** The way of the moth: when, at what angle in turns, how far from the middle, where it looks. It stops in the air before every flower. */
const vec4 WAY[14] = vec4[14](vec4(13.0, -0.15, 0.1, -0.6), vec4(14.7, -0.372, 0.5, -0.75), vec4(15.4, -0.335, 0.61, -0.1), vec4(16.2, -0.338, 0.77, 1.3), vec4(17.0, -0.3867, 0.7526, 2.3),
  vec4(24.8, -0.3867, 0.7526, 1.1), vec4(25.7, -0.325, 0.71, 0.9), vec4(28.0, 0.075, 0.7, 3.0), vec4(28.7, 0.162, 0.7, 4.0), vec4(29.4, 0.152, 0.8, 5.0), vec4(30.1, 0.1207, 0.7455, 5.47),
  vec4(35.2, 0.1207, 0.7455, 6.67), vec4(36.1, 0.085, 0.6, 6.0), vec4(37.8, 0.02, 0.08, 5.3));
vec4 flies(float now) {
  vec4 from_ = WAY[0], to_ = WAY[0];
  for (int k = 1; k < 14; k++) { from_ = to_; to_ = WAY[k]; if (now < to_.x) break; }
  return mix(from_, to_, smoothstep(from_.x, to_.x, now));
}
/** One wing on the right side: root is where it begins in the picture, joint where it sits on the body. It is swept back round the joint and lifted round the body; its tip comes later than its root. */
vec4 wing(vec4 box, vec2 root, vec2 joint, vec2 v, float swept_, float lift, float late) {
  vec2 d = v - joint;
  if (d.x < -0.012) return vec4(0.0);
  float angle = lift, along = d.x;
  for (int k = 0; k < many(2); k++) { along = d.x / max(cos(angle), 0.16) / (1.0 + 0.9 * max(along, 0.0) * sin(angle)); angle = lift + late * clamp(along / 0.2, 0.0, 1.0); }
  vec2 p = spun(vec2(along, d.y / (1.0 + 0.9 * max(along, 0.0) * sin(angle))), swept_);
  vec4 made = part(box, root + p, 0.0);
  if (made.a <= 0.0) return made;
  float light = 0.5 + 0.55 * cos(angle - 0.35);
  return vec4(clamp(made.rgb * light * 1.12, 0.0, made.a), made.a);
}
vec4 moth(vec2 q, float now, float t, inout float dark) {
  if (ringGuest < 0.5 || now < 13.0 || now > 37.8) return vec4(0.0);
  vec4 way = flies(now);
  bool second = now > 28.0;
  float down = second ? 30.1 : 17.0, up_ = second ? 35.2 : 24.8, since = now - down, left = up_ - now;
  float sits = smoothstep(-0.12, 0.05, since) * smoothstep(-0.05, 0.05, left), air = 1.0 - sits; // whether it is on a flower
  float heads = way.w, walk = 0.0, moving = 0.0;
  vec2 at = way.z * vec2(cos(way.y * TAU), sin(way.y * TAU));
  if (sits > 0.0) { // it walks round the heart of the rose by fits and starts
    float u = clamp((since - 1.3) / (up_ - down - 2.9), 0.0, 1.0);
    walk = 0.34 * smoothstep(0.0, 0.2, u) + 0.26 * smoothstep(0.38, 0.52, u) + 0.4 * smoothstep(0.72, 0.97, u);
    moving = step(0.01, u) * step(u, 0.19) + step(0.39, u) * step(u, 0.51) + step(0.73, u) * step(u, 0.96);
    float from_ = second ? 5.47 : 2.3, to_ = second ? 6.67 : 1.1;
    heads = mix(heads, mix(from_, to_, walk) + 0.045 * moving * sin(TAU * 150.0 * t), sits);
    at -= 0.042 * smoothstep(0.0, 1.2, since) * smoothstep(0.0, 1.0, left) * vec2(sin(heads), -cos(heads));
  }
  // In the air it is never still: it swings before the flower and every stroke lifts it a little
  float beats = 336.0 * t; // seven strokes a second
  at += air * (vec2(0.013 * sin(TAU * 83.0 * t) + 0.007 * sin(TAU * 131.0 * t + 1.0), 0.011 * sin(TAU * 67.0 * t + 2.0) + 0.006 * sin(TAU * 149.0 * t)) - 0.005 * sin(TAU * beats) * vec2(sin(heads), -cos(heads)));
  heads += air * (0.1 * sin(TAU * 59.0 * t) + 0.06 * sin(TAU * 103.0 * t + 2.0));
  float depth = smoothstep(13.0, 14.9, now) * smoothstep(37.7, 36.0, now), size = 0.7 * mix(0.14, 1.0 + 0.16 * air, depth), shown = smoothstep(13.0, 13.4, now) * smoothstep(37.8, 37.4, now);
  vec2 v = q - at;
  if (dot(v, v) > 0.06) return vec4(0.0);
  // The shadow lies far from it in the air and right under it on the flower
  vec2 s = spun(v - mix(0.012, 0.055, air) * vec2(0.6, 1.0), heads) / size;
  float wide_ = mix(0.075, 0.15, air);
  dark *= 1.0 - shown * mix(0.62, 0.3, air) * exp(-squared(s.x / wide_) - squared((s.y - 0.015) / mix(0.1, 0.075, air)));
  v = spun(v, heads) / size;
  float side = v.x < 0.0 ? -1.0 : 1.0;
  // Wings: folded over the back on the flower, now and then half opened, trembling before it takes off
  float folds = smoothstep(0.0, 0.55, since) * smoothstep(0.35, 0.95, left), warms = sits * smoothstep(1.25, 0.95, left), shows = 0.0;
  if (sits > 0.0) { float a = since - (second ? 2.2 : 3.0), b = since - (second ? 2.75 : 5.3); shows = exp(-squared(a / 0.28)) + 0.7 * exp(-squared(b / 0.2)); }
  folds *= 1.0 - 0.62 * min(shows, 1.0);
  vec4 wings = vec4(0.0);
  vec2 w = vec2(abs(v.x), v.y);
  if (w.x < 0.24 && abs(w.y) < 0.24) {
    int looks = air > 0.0 ? 4 : 1; // a stroke is faster than a frame: it leaves a blur
    for (int k = 0; k < looks; k++) {
      float phase = TAU * (beats - 0.05 * float(k)), stroke = sin(phase), late = -0.42 * cos(phase) * air;
      float lift = air * (0.18 + 0.98 * stroke) + sits * (0.32 * (1.0 - folds) + 0.2 * folds + warms * 0.34 * sin(TAU * 576.0 * t) + 0.05 * sin(TAU * 21.0 * t));
      float back_ = 1.6 * folds + air * (0.1 - 0.16 * cos(phase)) + 0.02 * side * sin(TAU * 37.0 * t);
      vec4 hind = wing(HIND, vec2(-0.0692, -0.0306), vec2(0.0165, -0.022), w, 0.92 * back_ + 0.1, lift * 0.86 - 0.1 * air + 0.85 * folds * folds, late * 0.6);
      vec4 fore = wing(FORE, vec2(-0.0979, 0.0322), vec2(0.0145, -0.047), w, back_ - 0.06, lift, late);
      hind.rgb *= 1.0 - 0.45 * smoothstep(0.0, 0.05, 0.02 + w.x * 0.45 - (w.y + 0.04) * (1.0 - folds)) * step(0.001, hind.a) * (1.0 - folds);
      wings += over(fore, hind) / float(looks);
    }
  }
  // The body: feelers that search, legs that step, a belly that breathes and bends
  vec2 p = v;
  float tail_ = max(p.y - 0.005, 0.0);
  p.x -= tail_ * tail_ * (air * 4.5 * sin(TAU * 59.0 * t + 0.9) + 1.6 * sits * sin(TAU * 17.0 * t));
  p.y -= tail_ * (0.045 * sin(TAU * 62.0 * t) * sits - 0.1 * air);
  float feel = max(-0.079 - p.y, 0.0);
  p.x -= side * feel * (0.3 * sin(TAU * (41.0 * t + 0.13 * side)) + 0.14 * sin(TAU * (97.0 * t + 0.31 * side)));
  float leg = smoothstep(0.027, 0.034, abs(v.x)) * step(-0.09, v.y);
  if (leg > 0.0) {
    float pair = v.y < -0.045 ? 0.0 : v.y < -0.005 ? 1.0 : 2.0;
    p.y += moving * 0.16 * (abs(v.x) - 0.027) * sin(TAU * (150.0 * t + 0.5 * pair + (side > 0.0 ? 0.5 : 0.0)));
  }
  vec4 body = part(BODY, p, 0.0);
  body *= 1.0 - leg * air;
  float round_ = clamp(1.0 - squared(v.x / 0.034), 0.0, 1.0);
  body.rgb *= mix(1.0, 0.72 + 0.4 * round_, 1.0 - leg);
  float roof = folds * smoothstep(-0.03, 0.0, v.y); // folded wings lie over the belly
  vec4 made = over(body * (1.0 - roof), over(wings, body));
  return vec4(made.rgb, made.a) * shown;
}
/** Petals that fall from the roses, and blood from the thorns. */
vec4 falls(vec2 q, float now, float t) {
  vec4 sum = vec4(0.0);
  for (int k = 0; k < many(16); k++) {
    vec3 luck = dice(vec2(float(k), 5.0), 231.0), rose = GROWN[k < 13 ? k : k - 13];
    float a = climbs(rose.xy), came = 2.0 + 12.0 * a, start = k < 13 ? came + 37.4 + 5.0 * luck.x : came + 31.0 - 18.0 * a + 3.0 + 9.0 * luck.x;
    float u = mod(now - start, 48.0) / (3.4 + 1.4 * luck.y);
    if (u >= 1.0) continue;
    float phase = 9.0 * luck.z;
    vec2 at = rose.xy + rose.z * 0.7 * vec2(luck.y - 0.5, luck.x - 0.3) + vec2(0.075 * sin(6.5 * u + phase) - 0.075 * sin(phase) + 0.1 * u, 0.62 * u * (0.35 + 0.65 * u)), v = q - at;
    if (dot(v, v) > 0.004) continue;
    float roll = cos(7.0 * u + phase), big = 0.034 + 0.014 * luck.y;
    v = spun(v, phase + 2.4 * u + 0.5 * sin(6.5 * u + phase)) / big * 0.113;
    v.y /= abs(roll) < 0.18 ? 0.18 : roll;
    vec4 made = part(luck.x > 0.5 ? PETAL : CURL, v, 0.0);
    if (made.a <= 0.0) continue;
    vec3 c = dyed(plain(made), 0.25 * step(0.6, luck.z)) * (roll < 0.0 ? 0.75 : 1.15);
    sum = over(sum, vec4(c, 1.0) * made.a * smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.8, u));
  }
  for (int k = 0; k < many(6); k++) {
    vec2 tip = TIPS[k], v = q - tip;
    if (abs(v.x) > 0.03 || v.y < -0.03 || v.y > 0.4) continue;
    float u = fract(6.0 * t + 0.37 * float(k)) * 8.0, wet = fills(climbs(tip), now - 0.6, 0.5); // grows for three seconds, then falls
    if (u > 3.8) continue;
    float grown = smoothstep(0.0, 2.6, u), drop_ = max(u - 2.9, 0.0);
    v.y -= 0.007 * grown + 0.5 * drop_ * drop_ + 0.012;
    vec4 made = part(GEMMA, v / (0.0165 * (0.25 + 0.75 * grown)) * 0.113 * vec2(1.0 + 0.5 * drop_, 1.0 - 0.25 * drop_), 0.0);
    vec3 c = plain(made);
    sum = over(sum, vec4(toned(c * vec3(1.15, 1.0, 1.0)), 1.0) * made.a * wet * smoothstep(0.9, 0.55, drop_));
  }
  return sum;
}
/** Night behind the ring, painted: the moon, an abbey, graves. What lives here is clouds, light and mist. */
vec4 beyond(vec2 q, float now, float t, float beat) {
  vec3 c = at_(ringMap, q * 0.75, 0.0).rgb;
  vec2 m = q - vec2(-0.313, -0.355);
  float r = length(m), hue = 0.5 * (c.r + c.b) - c.g, sky = smoothstep(0.012, 0.046, hue) * smoothstep(0.24, 0.1, q.y) * smoothstep(0.085, 0.1, length(q - vec2(0.308, -0.192)));
  if (ringTone.a > 0.5) c = mix(c, 0.45 * c + 0.55 * toned(c), sky * smoothstep(0.27, 0.31, r)); // the sky takes a little of the chosen colour
  c = lit_(c, toned(vec3(0.8, 0.42, 0.44)) * sky * smoothstep(0.272, 0.285, r) * (0.2 + 0.07 * sin(TAU * 11.0 * t)) * exp(-(r - 0.28) * 9.0));
  c = mix(c, clamp((c - vec3(0.62, 0.52, 0.5)) * 1.3 + vec3(0.68, 0.59, 0.57), 0.0, 1.0), sky * smoothstep(0.287, 0.279, r)); // the moon shines
  if (sky > 0.0) { // clouds go behind the trees and the abbey, but before the moon
    vec4 veil = vec4(0.0);
    for (int k = 0; k < many(6); k++) {
      int kind = k < 4 ? k : k == 4 ? 1 : 0;
      vec3 luck = dice(vec2(float(k), 3.0), 261.0);
      float big = k == 3 ? 0.42 : 0.5 + 0.22 * luck.x, line = k == 0 ? -0.27 : k == 1 ? -0.58 : k == 2 ? -0.4 : k == 3 ? 0.0 : k == 4 ? -0.1 : -0.62;
      float x = fract((k == 2 || k == 5 ? 2.0 : 1.0) * t + (k == 4 ? 0.62 : k == 0 ? 0.3 : k == 1 ? 0.06 : k == 3 ? 0.84 : luck.y)) * 2.6 - 1.3;
      vec2 p = (q - vec2(x, line)) / big;
      if (abs(p.x) > 1.0 || abs(p.y) > 1.0) continue;
      float l = at_(ringMap, vec2(kind == 0 || kind == 2 ? -0.78 : 0.78, kind < 2 ? -0.78 : 0.78) + p * 0.113, 0.0).r;
      vec3 light = mix(vec3(0.2, 0.115, 0.16), vec3(0.8, 0.71, 0.73), exp(-squared(r / 0.36))) * (0.4 + 1.15 * l);
      veil = over(veil, vec4(light, 1.0) * clamp(l * 1.45, 0.0, 0.72) * (k == 2 ? 0.7 : 1.0));
    }
    c = mix(c, over(veil, vec4(c, 1.0)).rgb, sky);
  }
  // The round window answers to the heart, candles tremble
  vec2 w = q - vec2(0.308, -0.192);
  float pane = smoothstep(0.09, 0.08, length(w)) * smoothstep(0.08, 0.22, c.r - max(c.g, c.b));
  c = mix(c, toned(c * vec3(1.5, 0.8, 0.8)), pane);
  c = lit_(c, toned(vec3(0.95, 0.16, 0.13)) * ((0.15 + 0.75 * beat) * pane + (0.06 + 0.3 * beat) * exp(-dot(w, w) / 0.011)));
  float candle = smoothstep(0.2, 0.36, c.r - c.b) * smoothstep(0.17, 0.2, q.x) * smoothstep(-0.08, -0.04, q.y) * smoothstep(0.2, 0.16, q.y);
  c = lit_(c, vec3(1.0, 0.6, 0.25) * candle * (0.3 + 0.35 * looped(vec2(240.0 * t, floor(q.x * 9.0)), 240.0, 262.0)));
  float mist = looped(vec2(3.0 * q.x + 16.0 * t + 8.0, 9.0 * q.y + 9.0), 16.0, 244.0) * 0.55 + 0.3 * looped(vec2(7.0 * q.x - 16.0 * t + 16.0, 17.0 * q.y + 17.0), 16.0, 245.0) + 0.15 * looped(vec2(17.0 * q.x + 32.0 * t + 32.0, 37.0 * q.y + 37.0), 32.0, 246.0);
  return over(vec4(0.42, 0.36, 0.43, 1.0) * 0.62 * smoothstep(0.38, 0.82, mist) * exp(-squared((q.y - 0.27) / 0.16)), vec4(c, 1.0));
}
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  float now = 48.0 * fract(t), live = strong(now), beat = live * knocks(t, 0.0), a = climbs(q), inside_ = mix(ringBack, 1.0, 0.2);
  float flow = 0.0, pulse = 0.0;
  glow = vec4(0.0);
  if (D > 0.5) {
    flow = fills(a, now, looped(vec2(fract(th) * 60.0, D * 30.0), 60.0, 251.0));
    pulse = 0.55 + 0.75 * live * knocks(t, 0.45 * a);
    vec2 near = q - HEART;
    glow = vec4(toned(BLOOD), 1.0) * min(0.2 * flow * pulse * smoothstep(0.6, 0.72, D) * smoothstep(0.9, 0.78, D) + 0.65 * beat * exp(-dot(near, near) / 0.006), 0.8);
  }
  if (D < 0.72 && ringView > 0.5) {
    vec4 view = beyond(q, now, t, beat) * inside_;
    view.rgb *= 1.0 - 0.3 * smoothstep(0.54, 0.66, D);
    glow = over(glow, view);
  }
  float dark = 1.0;
  vec4 sum = moth(q, now, t, dark);
  if (D > 0.98) return sum;
  if (sum.a < 0.995) { vec4 loose_ = falls(q, now, t); sum = over(sum, vec4(loose_.rgb * dark, loose_.a)); }
  if (D < 0.52) return sum;
  float under = dark;
  for (int k = 13 - 1; k >= 0 && sum.a < 0.995; k--) {
    vec3 rose = GROWN[k];
    vec2 v = q - rose.xy;
    float n = float(k), way = length(v), up = climbs(rose.xy), came = 2.0 + 12.0 * up, L = mod(now - came, 48.0), W = 31.0 - 18.0 * up;
    if (way > 1.45 * rose.z) continue;
    float own = live * knocks(t, 0.45 * up) * smoothstep(1.0, 4.0, L) * smoothstep(W + 1.0, W - 1.0, L), size = rose.z / WIDE * (1.0 + 0.022 * own + 0.008 * sin(TAU * (9.0 * t + 0.3 * n)));
    vec4 made = bloom(spun(v, 2.1 * n + 0.03 * sin(TAU * (7.0 * t + 0.37 * n))) / size, L, W, own, n);
    vec3 c = made.rgb;
    c += toned(BLOOD) * 0.2 * flow * pulse * smoothstep(0.55, 1.0, way / rose.z) * made.a * (1.0 - c);
    sum = over(sum, vec4(c * under, made.a));
    float wide_ = rose.z * (L < 37.0 ? mix(0.8, 1.02, smoothstep(0.0, 5.0, L)) : L < 40.5 ? 0.95 : 0.6);
    under *= 1.0 - 0.62 * smoothstep(1.32, 0.8, length(v - vec2(0.012, 0.018)) / wide_);
  }
  if (D > 0.94) return sum;
  if (sum.a < 0.995) {
    float leafy = smoothstep(0.06, 0.13, abs(D - 0.73));
    vec2 p = q + 0.005 * leafy * vec2(sin(TAU * (9.0 * t + 1.4 * q.y)) + 0.4 * sin(TAU * (17.0 * t + 2.0 * q.x)), 0.6 * sin(TAU * (12.0 * t + 1.6 * q.x)));
    vec2 near = p - HEART;
    p = HEART + near / (1.0 + 0.09 * beat * smoothstep(0.075, 0.045, length(near)));
    vec4 made = at_(ringArt, p, 0.0);
    if (made.a > 0.0) {
      vec3 c = polished(plain(made), th, t), hot = at_(ringMap, p, 0.0).rgb;
      float bloody = smoothstep(0.04, 0.2, hot.r - max(hot.g, hot.b)), full = length(near) < 0.07 ? max(flow * 0.6, min(1.3 * beat + 0.25 * live, 1.0)) : flow * min(pulse, 1.0);
      c = mix(c, toned(hot), full * bloody);
      c = lit_(c, toned(BLOOD) * flow * pulse * 0.5 * bloody * hot);
      sum = over(sum, vec4(clamp(c * under, 0.0, 1.0), 1.0) * made.a);
    }
  }
  return sum;
}
#endif
`;
