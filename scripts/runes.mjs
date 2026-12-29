/** A lock of old stone: the ring of runes turns by one stone at a time, four stone giants, if they are wanted, wake up in turn, and when the light has gone all the way round, everything blazes.
 * The picture holds the outer masonry and the dark bed of the runes, in its empty middle twelve rune stones and the heads of two giants. The map is the same picture alight. */
export const RUNES = `
#ifdef RING_RUNES
#define DEEP
#define COVER
const vec3 SKY0 = vec3(0.018, 0.03, 0.042), SKY1 = vec3(0.05, 0.125, 0.15);
const float STONES = 36.0, STEPS = 12.0, ROUNDS = 2.0; // steps in a turn, rounds of the lock in a turn
const vec2 BED = vec2(0.652, 0.738), CELL = vec2(0.15, 0.12);
const vec4 KING = vec4(-0.1580, 0.1860, 0.1108, 0.1720), WARRIOR = vec4(0.1120, 0.1860, 0.1400, 0.1720); // where the heads are in the picture, half their size
/** How far the lock is in its round, in steps. */
float now_(float t) { return fract(ROUNDS * t) * STEPS / ROUNDS; }
/** How far the ring of runes has turned, in stones: it gives way slowly, runs, and falls into place. */
float turned(float t) {
  float f = fract(STEPS * t), go = smoothstep(0.04, 0.24, f);
  return floor(STEPS * t) + go + 0.05 * sin(TAU * (f - 0.24) * 9.0) * exp(-max(f - 0.24, 0.0) / 0.05) * step(0.24, f) - 0.03 * smoothstep(0.0, 0.03, f) * smoothstep(0.1, 0.04, f);
}
/** How far round from the first giant the light has come. */
float front_(float now) {
  float sum = 0.0;
  for (int k = 0; k < 4; k++) sum += 0.25 * smoothstep(0.35, 1.12, now - float(k));
  return sum;
}
float fades(float now) { return smoothstep(5.9, 5.0, now); }
float bursts(float now) { return smoothstep(4.12, 4.36, now) * smoothstep(5.75, 4.5, now); }
/** How bright the light is here, 0 to 1 and more while everything blazes. */
float shines(float round_, float now, float t) {
  float gone = 1.04 * front_(now) - round_, lit = smoothstep(0.0, 0.03, gone) * smoothstep(0.0, 0.1, now);
  float head = exp(-gone * gone / 0.0006) * smoothstep(0.3, 0.5, now) * smoothstep(4.35, 4.1, now);
  return (lit * (0.62 + 0.14 * sin(TAU * (5.0 * round_ - 24.0 * t))) + 0.5 * head) * fades(now) + 0.75 * bursts(now);
}
/** The light alone takes the chosen colour, stone stays stone. */
vec3 alight(vec3 calm, vec3 lit, float power) {
  vec3 more = max(lit - calm, 0.0);
  vec3 c = lit_(calm, toned(more) * min(power, 1.0) * 1.05);
  return lit_(c, toned(more * more) * 0.7 * max(power - 0.75, 0.0));
}
/** The stone with this number, from -0.5 to 0.5 both ways. */
vec2 cell(float id, vec2 v) {
  float n = whole(id, 12.0), row = floor((n + 0.5) / 4.0);
  return vec2((n - 4.0 * row - 1.5 + v.x) * CELL.x, -0.36 + (row + 0.5 + v.y) * CELL.y);
}
/** How far a stone is pushed out of its bed: now and then, while the lock stands still, something presses from below. It trembles, comes up, hangs and drops back. */
float lifts(float id, float t) {
  vec3 luck = dice(vec2(whole(id, STONES), floor(STEPS * t)), 113.0);
  if (luck.x > 0.06 || dice(vec2(whole(id - 1.0, STONES), floor(STEPS * t)), 113.0).x <= 0.06) return 0.0; // never two side by side
  float s = 4.0 * fract(STEPS * t) - 1.05 - 0.45 * luck.y; // seconds at the usual speed
  if (s <= 0.0 || s >= 2.35) return 0.0;
  float up = smoothstep(0.3, 1.0, s) * smoothstep(2.05, 1.65, s), shakes = smoothstep(0.0, 0.15, s) * smoothstep(1.1, 0.6, s) + 0.35 * up;
  return max((0.82 + 0.18 * luck.z) * up + 0.05 * shakes * (1.0 + sin(TAU * 7.0 * s)) + 0.12 * max(sin(0.5 * TAU * (s - 2.05) / 0.3), 0.0) * step(2.05, s), 0.0);
}
/** A step across the picture, in stones. */
vec2 across(vec2 way, vec2 out_, float D) { return vec2(dot(way, vec2(-out_.y, out_.x)) * STONES / TAU / D, -dot(way, out_) / (BED.y - BED.x)); }
float slab(vec2 v, vec2 soft) { vec2 d = smoothstep(vec2(0.492, 0.5), vec2(0.492, 0.5) - soft, abs(v)); return d.x * d.y; }
/** The stones that are up: their tops, their sides lit from below, the light that gets out and the shadow. */
vec4 risen(vec2 q, float D, float g, float t, float e, float power) {
  vec4 sum = vec4(0.0);
  float own = floor(g), high = BED.y - BED.x;
  vec2 out_ = q / D, thin = 2.0 * vec2(max(e * STONES / TAU / D, 0.01), max(e / high, 0.012));
  for (int k = 0; k < 2; k++) {
    float id = k == 0 ? own : own + (g - own < 0.5 ? -1.0 : 1.0), h = lifts(id, t);
    if (h <= 0.003) continue;
    vec2 v = vec2(g - id - 0.5, (0.5 * (BED.x + BED.y) - D) / high), top = (v + across(vec2(0.0, 0.017 * h), out_, D)) / (1.0 + 0.14 * h);
    float a = slab(top, thin);
    if (a > 0.0) {
      vec2 from = cell(id, top * vec2(0.87, 0.85));
      sum = over(sum, vec4(clamp(alight(plain(at_(ringArt, from, 0.0)) * (1.0 + 0.22 * h), at_(ringMap, from, 0.0).rgb, max(1.25 * power, 0.3 + 0.75 * min(h, 1.0))), 0.0, 1.0), 1.0) * a);
    }
    float side = max(slab((v + across(vec2(0.0, 0.009 * h), out_, D)) / (1.0 + 0.07 * h), thin), slab(v, thin));
    sum = over(sum, vec4(lit_(vec3(0.075, 0.09, 0.11), toned(vec3(0.12, 0.75, 0.82)) * 0.55 * min(h, 1.0)), 1.0) * side);
    vec2 far = max(abs(v) - vec2(0.47, 0.48), 0.0) * vec2(TAU * D / STONES, high);
    sum = over(sum, vec4(toned(vec3(0.2, 0.9, 0.95)), 1.0) * 0.75 * min(h, 1.0) * exp(-length(far) / 0.009));
    sum = over(sum, vec4(0.0, 0.0, 0.0, 0.6 * min(h, 1.0) * slab((v - across(vec2(0.008, 0.016) * h, out_, D)) / 1.16, vec2(0.22))));
  }
  return sum;
}
vec4 giant(vec2 q, float now, float t, inout float dark) {
  if (ringGuest < 0.5) return vec4(0.0);
  float side = q.x < 0.0 ? -1.0 : 1.0, low = q.y < 0.0 ? 0.0 : 1.0, n = low < 0.5 ? (side < 0.0 ? 0.0 : 1.0) : (side < 0.0 ? 3.0 : 2.0);
  vec4 who = side * (low < 0.5 ? 1.0 : -1.0) < 0.0 ? KING : WARRIOR;
  float wakes = smoothstep(0.12, 0.4, now - n) * smoothstep(0.0, 0.1, now) * smoothstep(5.95 - 0.12 * n, 5.45 - 0.12 * n, now), f = now - n - 0.12;
  // It starts up, looks about and sinks back into sleep
  float a = side * (low < 0.5 ? 0.24 : -0.16) + 0.05 * wakes * sin(TAU * (5.0 * t + 0.25 * n)) + 0.05 * sin(TAU * f * 3.0) * exp(-max(f, 0.0) / 0.25) * step(0.0, f);
  float size = 0.88 + 0.035 * wakes + 0.03 * bursts(now);
  vec2 v = q - vec2(side, low < 0.5 ? -1.0 : 1.0) * vec2(0.548, 0.53);
  v = vec2(cos(a) * v.x + sin(a) * v.y, cos(a) * v.y - sin(a) * v.x) / size;
  vec2 far = abs(v) - who.zw;
  if (max(far.x, far.y) > 0.03) return vec4(0.0);
  vec2 from = who.xy + clamp(v, -who.zw, who.zw);
  dark *= 1.0 - 0.75 * at_(ringArt, from, 3.8).a * smoothstep(0.03, 0.0, max(far.x, far.y));
  if (max(far.x, far.y) > 0.0) return vec4(0.0);
  vec4 made = at_(ringArt, from, 0.0);
  if (made.a <= 0.0) return vec4(0.0);
  float power = wakes * (0.9 + 0.1 * sin(TAU * (19.0 * t + 0.3 * n))) + 0.45 * bursts(now);
  return vec4(clamp(alight(plain(made), at_(ringMap, from, 0.0).rgb, power), 0.0, 1.0), 1.0) * made.a;
}
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  float now = now_(t), round_ = fract(th + 0.375), power = shines(round_, now, t), burst = bursts(now), moved = turned(t); // the first giant is above on the left
  float inside_ = D < INNER ? mix(ringBack, 1.0, 0.3) : 1.0;
  glow = vec4(0.0);
  // Light of the runes falls into the ring and comes out of the joints; where it begins, it begins softly
  float begun = mix(smoothstep(0.0, 0.09, round_), 1.0, max(smoothstep(0.9, 1.0, front_(now)), burst));
  if (ringGuest < 0.5) power *= begun; // no giant hides the place where the light sets out
  float edge = D < INNER ? INNER - D : max(D - 0.86, 0.0), beams = looped(vec2(fract(th - moved / STONES) * 72.0, 15.0), 72.0, 101.0) * looped(vec2(fract(th + t) * 31.0, 27.0), 31.0, 102.0) * 2.8;
  float halo = D < INNER ? exp(-edge / 0.05) * 0.5 + exp(-edge / (0.12 + 0.1 * burst)) * (0.12 + 0.45 * beams) * smoothstep(0.1, 0.4, D) : 0.4 * exp(-edge / 0.03);
  float falls = 1.0 - exp(-1.25 * halo * power * inside_ * begun);
  glow = vec4(toned(mix(vec3(0.03, 0.42, 0.52), vec3(0.2, 0.88, 0.94), smoothstep(0.05, 0.6, falls))), 1.0) * falls * 0.9;
  if (D > 0.45 && D < 0.63) {
    // The same runes, made of light, hang in the air behind the figure and turn the other way
    float g = th * 24.0 + 24.0 * t, id = floor(g);
    vec2 v = vec2(g - id - 0.5, (0.545 - D) / 0.125);
    if (abs(v.y) < 0.5) {
      vec2 from = cell(id, vec2(v.x * 0.84, v.y * 0.8));
      vec3 lit = at_(ringMap, from, 0.8).rgb - plain(at_(ringArt, from, 0.8));
      float line = smoothstep(0.32, 0.85, dot(max(lit, 0.0), vec3(0.2, 0.5, 0.5))) * smoothstep(0.5, 0.38, max(abs(v.x), abs(v.y)));
      float there = begun * smoothstep(0.0, 0.05, front_(now) - round_) * fades(now) * smoothstep(0.0, 0.1, now);
      glow = over(vec4(toned(vec3(0.35, 0.95, 1.0)), 1.0) * clamp(line * (0.34 * there + 0.6 * burst) * inside_, 0.0, 0.8), glow);
    }
  }
  if (D < 0.5) return vec4(0.0);
  float dark = 1.0;
  vec4 sum = D < 0.99 ? giant(q, now, t, dark) : vec4(0.0);
  if (sum.a < 0.995 && D > 0.62 && D < 0.78) {
    vec4 up = risen(q, D, th * STONES + 9.0 - moved, t, e, power);
    sum = over(sum, vec4(up.rgb * dark, up.a));
  }
  if (sum.a < 0.995 && D > 0.645 && D < 0.9) {
    float grinds = fract(STEPS * t), shakes = smoothstep(0.04, 0.1, grinds) * smoothstep(0.3, 0.2, grinds);
    vec4 made = at_(ringArt, q, 0.0);
    vec3 c = vec3(0.0);
    float rim = smoothstep(BED.y - 1.5 * e, BED.y + 1.5 * e, D); // 0 in the bed, 1 on the masonry
    if (rim < 1.0) {
      // Rune stones in their bed: the light comes up between them
      float g = th * STONES + 9.0 - moved, id = floor(g), high = BED.y - BED.x;
      vec3 luck = dice(vec2(whole(id, STEPS), 3.0), 105.0);
      float up = 0.5 + 0.5 * sin(TAU * (luck.x + floor(7.0 + 6.0 * luck.y) * t)); // each has a little play
      vec2 v = vec2(g - id - 0.5, (0.5 * (BED.x + BED.y) - D) / high);
      v.y += (0.012 * (up - 0.5) + 0.02 * shakes * (luck.z - 0.5));
      float low_ = max(e / high, 0.012), wide = max(e * STONES / TAU / D, 0.01), here = smoothstep(0.5, 0.5 - 2.0 * low_, abs(v.y)) * smoothstep(0.492, 0.492 - 2.0 * wide, abs(v.x));
      c = alight(plain(made), at_(ringMap, q, 0.0).rgb, 0.05 + 0.75 * power);
      if (here > 0.0) {
        vec2 from = cell(id, v * vec2(0.87, 0.85));
        vec3 calm = plain(at_(ringArt, from, 0.0)), lit = at_(ringMap, from, 0.0).rgb;
        float dozes = 0.27 + 0.13 * sin(TAU * (luck.y + floor(5.0 + 5.0 * luck.z) * t)); // asleep, a rune still smoulders
        c = mix(c, alight(calm * (0.92 + 0.12 * up), lit, max(1.25 * power, dozes)), here);
      }
      c *= mix(0.45, 1.0, smoothstep(0.0, 0.012, BED.y - D)); // the masonry throws a shadow on them
    }
    if (rim > 0.0) {
      float runs = smoothstep(0.62, 0.95, licks(vec2(th * 40.0, 3.0 + 14.0 * t), vec2(40.0, 14.0), 107.0)); // veins of light run through the carving
      c = mix(c, alight(plain(made), at_(ringMap, q, 0.0).rgb, 0.1 + 0.3 * runs * (1.0 - min(power, 1.0)) + 0.95 * power), rim);
    }
    sum = over(sum, vec4(clamp(c * dark, 0.0, 1.0), 1.0) * made.a);
    // Dust trickles out of the joint while the stones grind along
    float dust = smoothstep(0.45, 0.85, looped(vec2(fract(th) * 90.0, D * 60.0 - 30.0 * grinds + 9.0), 90.0, 109.0)) * exp(-abs(D - BED.y) / 0.018) * shakes;
    sum = over(vec4(vec3(0.52, 0.52, 0.48), 1.0) * 0.4 * dust * (1.0 - step(D, 0.0)), sum);
  }
  // Motes of light rise from the runes
  for (int k = 0; k < 2; k++) {
    float far = float(k), cells = 96.0 + 60.0 * far, row = 0.06 - 0.018 * far, rise = (8.0 + 5.0 * far) * 4.0;
    vec2 g = vec2(th * cells + 0.35 * sin(TAU * (D * 7.0 + 6.0 * t)), D / row - rise * t), id = floor(g);
    vec3 luck = dice(vec2(whole(id.x, cells), whole(id.y, rise)), 111.0 + far);
    if (luck.z > 0.3 || D < 0.62) continue;
    vec2 v = (g - id - 0.3 - 0.4 * luck.xy) * vec2(TAU * D / cells, row);
    float size = 0.0024 + 0.0036 * luck.y, shine = (0.25 + clamp(power, 0.0, 1.0)) * smoothstep(0.64, 0.74, D) * smoothstep(0.98, 0.84, D) * (0.6 + 0.4 * sin(TAU * (luck.x + floor(40.0 + 30.0 * luck.y) * t)));
    sum = over(vec4(toned(mix(vec3(0.2, 0.85, 0.95), vec3(0.85, 1.0, 1.0), luck.y)), 1.0) * clamp(1.2 * shine * exp(-dot(v, v) / (size * size)), 0.0, 1.0), sum);
  }
  return sum;
}
#endif
`;
