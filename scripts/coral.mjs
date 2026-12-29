/** Treasure of the sea: coral grown over old gold. Barnacles feed, a starfish crawls, light from above plays over the pearls. */

/** Barnacles: the opening, which way it feeds, how far it reaches. */
export const FANS = [
  [-0.3542, -0.7466, -2.0513, 0.1145],
  [0.094, -0.77, -1.2068, 0.0911],
  [-0.3002, -0.5792, 1.0479, 0.1098],
  [-0.6998, -0.392, -2.3284, 0.131],
  [-0.788, -0.1868, -2.7506, 0.1011],
  [-0.6242, -0.1436, 0.3083, 0.1228],
  [0.5818, -0.3668, 2.8113, 0.118],
  [-0.6692, 0.4774, 2.6098, 0.1377],
  [-0.2822, 0.5584, -1.1908, 0.122],
  [-0.2138, 0.6142, -1.0239, 0.137],
  [-0.4622, 0.6934, 2.2372, 0.0966],
  [0.3172, 0.5674, -1.9548, 0.115]
];

export const CORAL = `
#ifdef RING_CORAL
#define COVER
#define DEEP
#define FARTHER 5.0
const vec3 SKY0 = vec3(0.016, 0.07, 0.11), SKY1 = vec3(0.094, 0.29, 0.36);
const vec4 FAN[12] = vec4[12](${FANS.map((fan) => `vec4(${fan.map((v) => v.toFixed(4)).join(", ")})`).join(", ")});
// The four fans and the starfish are kept in the empty middle of the picture
const vec4 FEEL[4] = vec4[4](vec4(-0.2028, -0.2779, -2.0513, 0.1145), vec4(0.2473, 0.3970, -2.3284, 0.1310), vec4(-0.3906, 0.1695, 0.3083, 0.1228), vec4(0.4440, -0.0773, 2.6098, 0.1377));
const vec3 PEARL[11] = vec3[11](vec3(-0.0013, -0.7329, 0.0463), vec3(0.1517, -0.7174, 0.0264), vec3(-0.3459, -0.6506, 0.0411), vec3(-0.6904, -0.2520, 0.0476), vec3(-0.6917, -0.1697, 0.0251), vec3(-0.6300, 0.4140, 0.0315), vec3(-0.3433, 0.6467, 0.0476), vec3(0.0000, 0.7329, 0.0424), vec3(0.3626, 0.6660, 0.0244), vec3(0.7059, 0.0720, 0.0302), vec3(0.6557, -0.3420, 0.0444));
const vec3 STAR = vec3(0.4950, 0.4998, 0.1813);
uniform float ringShut; // a bit for every barnacle that stays closed
vec2 spun(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
/** A net of light, as on the bottom under small waves. */
float net(vec2 q, float t) {
  vec2 round_ = vec2(cos(TAU * 5.0 * t), sin(TAU * 5.0 * t)), g = q * 7.0 + 60.0;
  g += 0.55 * vec2(sin(g.y * 1.3 + TAU * 4.0 * t), cos(g.x * 1.1 - TAU * 6.0 * t));
  float a = licks(g + 0.9 * round_, vec2(4096.0), 71.0), b = licks(vec2(0.8 * g.x - 0.6 * g.y, 0.6 * g.x + 0.8 * g.y) * 1.2 - 0.9 * round_.yx + 300.0, vec2(4096.0), 72.0);
  float line = clamp(1.0 - 4.2 * abs(a - b), 0.0, 1.0);
  return line * line * (0.45 + 0.55 * line) * smoothstep(0.15, 0.75, a + b);
}
/** The fans of the barnacles: out of the opening, a sweep through the water, and back again. Each has a rhythm of its own. */
vec4 fan_(int n, vec2 v, float t) {
  if (n < 0) return vec4(0.0);
  vec4 own = FAN[n], feel = FEEL[n & 3];
  vec2 d = v - own.xy;
  float r = length(d) / own.w;
  vec3 luck = dice(vec2(float(n), 4.0), 73.0);
  float many = 9.0 + floor(luck.x * 5.0), u = fract(many * t + luck.y);
  float out_ = smoothstep(0.0, 0.2, u) * smoothstep(0.86, 0.66, u), grown = mix(0.12, 1.0, out_);
  if (out_ < 0.02 || r > grown) return vec4(0.0);
  float a = atan(d.y, d.x) - own.z - (0.5 * sin(TAU * (u * 1.5 + 0.1)) + 0.1 * sin(TAU * (31.0 * t + luck.z))) * r;
  a = (a - TAU * floor(a / TAU + 0.5)) / mix(0.22, 1.0, out_ * out_);
  if (abs(a) > 1.35) return vec4(0.0);
  a = luck.z > 0.5 ? -a : a;
  vec2 from = feel.xy + vec2(cos(feel.z + a), sin(feel.z + a)) * r * feel.w / grown;
  return at_(ringArt, from, log2(max(feel.w / own.w / grown, 1.0))) * smoothstep(0.02, 0.15, out_);
}
/** No more than two of them meet anywhere. */
vec4 fans(vec2 v, float t) {
  int low = -1, high = -1;
  for (int n = 0; n < 12; n++) {
    vec2 d = v - FAN[n].xy;
    if (dot(d, d) > FAN[n].w * FAN[n].w || mod(floor(ringShut / exp2(float(n))), 2.0) > 0.5) continue;
    low = high;
    high = n;
  }
  return over(fan_(high, v, t), fan_(low, v, t));
}
vec2 arm(float n, float t) {
  float own = n / 5.0;
  return vec2(0.17 * sin(TAU * (7.0 * t + 2.0 * own)) + 0.08 * sin(TAU * (11.0 * t - own + 0.2)), 0.06 * sin(TAU * (8.0 * t - 2.0 * own)));
}
/** Where the starfish has its picture. It crawls to and fro, the arms feel their way one after another. */
vec2 crawl(vec2 v, float t) {
  float walk = 0.15 * (sin(TAU * t) + 0.12 * sin(TAU * 3.0 * t)), r;
  vec2 d = spun(v - spun(STAR.xy, walk), -walk - 0.16 * sin(TAU * 2.0 * t + 1.0));
  r = length(d) / STAR.z;
  if (r > 1.12) return vec2(9.0);
  // Every arm bends as a whole and keeps its thickness; what is between two arms follows both
  float f = atan(d.y, d.x) / TAU * 5.0, n = floor(f + 0.5);
  vec2 bend = mix(arm(n, t), arm(n + sign(f - n), t), smoothstep(0.3, 0.7, abs(f - n)));
  return spun(d, pow(r, 1.7) * bend.x) * (1.0 - r * bend.y);
}
vec4 star(vec2 at, float blur) { return dot(at, at) < 0.0361 ? at_(ringArt, at, blur) : vec4(0.0); }
/** Bubbles rise from the shells, swaying: some behind the figure, some before the ring, and those are gone before they reach the figure. */
vec4 bubbles(vec2 q, float t, float e, out vec4 behind) {
  vec4 sum = vec4(0.0);
  behind = vec4(0.0);
  for (int n = 0; n < 14; n++) {
    vec3 luck = dice(vec2(float(n), 1.0), 74.0);
    float now = (5.0 + floor(luck.x * 4.0)) * t + luck.y, life = floor(now), u = fract(now);
    vec3 own = dice(vec2(float(n), whole(life, 5.0 + floor(luck.x * 4.0))), 75.0);
    vec2 at = FAN[int(own.x * 11.99)].xy + vec2(0.02 * sin(TAU * (2.0 * u + own.y)) + 0.03 * (own.y - 0.5), -(0.35 + 0.25 * own.z) * u * (0.7 + 0.3 * u));
    float size = (0.006 + 0.011 * own.z * own.z) * (0.75 + 0.35 * u), r = length(q - at) / size;
    if (r > 1.6) continue;
    float soft = 1.3 * e / size, here = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.86, u), body = smoothstep(1.0 + soft, 1.0 - soft, r);
    vec2 g = (q - at) / size - vec2(-0.38, -0.4), low = (q - at) / size - vec2(0.42, 0.45);
    float rim = smoothstep(0.45, 0.98, r) * 0.55, spot = smoothstep(0.32 + soft, 0.16, length(g)), back_ = exp(-dot(low, low) / 0.06) * 0.35;
    vec4 bubble = vec4(mix(vec3(0.55, 0.85, 0.9), vec3(1.0), spot), 1.0) * body * here * min(0.1 + rim + back_ + spot, 0.95);
    if (n % 2 == 0) behind = over(bubble, behind);
    else sum = over(bubble * smoothstep(0.55, 0.59, length(at)), sum);
  }
  return sum;
}
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  // Shafts of light go down through the water behind the token
  float slant = q.x + 0.42 * q.y, shaft = licks(vec2(slant * 5.0 + 40.0 + 0.8 * sin(TAU * 2.0 * t), 1.0 + 0.5 * cos(TAU * 3.0 * t)), vec2(4096.0), 76.0);
  glow = vec4(toned(vec3(0.5, 0.85, 0.88)), 1.0) * smoothstep(0.45, 0.95, shaft) * smoothstep(0.65, -0.7, q.y) * 0.26 * ringBack * smoothstep(INNER + 0.02, INNER, D);
  vec4 behind, air = bubbles(q, t, e, behind), sum = vec4(0.0);
  glow = over(behind * smoothstep(INNER + 0.02, INNER, D), glow);
  if (D > 0.5) {
    // Only what sticks out over the gold gives way to the current
    float loose_ = at_(ringMap, q, 1.0).r;
    vec2 flow = vec2(sin(TAU * (2.0 * th + 6.0 * t)) + 0.5 * sin(TAU * (5.0 * th - 9.0 * t)), 0.6 * sin(TAU * (3.0 * th - 7.0 * t) + 1.0));
    vec2 v = q + flow * 0.0085 * loose_ * step(D, 0.96);
    vec4 made = D < 0.98 ? at_(ringArt, v, 0.0) : vec4(0.0);
    float light = net(q, t);
    if (made.a > 0.0) {
      vec3 c = plain(made), map = at_(ringMap, v, 0.0).rgb;
      c = mix(c, toned(c), map.g);
      int pearl = -1;
      for (int n = 0; n < 11; n++) if (distance(v, PEARL[n].xy) < PEARL[n].z) pearl = n;
      if (pearl >= 0) {
        vec2 d = (v - PEARL[pearl].xy) / PEARL[pearl].z;
        float l = dot(d, d), own = float(pearl) * 0.37;
        // Nacre: the colours of the film drift, a soft gleam goes round
        vec3 film = 0.5 + 0.5 * cos(TAU * (0.55 * dot(d, vec2(cos(TAU * (2.0 * t + own)), sin(TAU * (2.0 * t + own)))) + 0.5 * l + 3.0 * t + own + vec3(0.0, 0.33, 0.67)));
        vec2 to = d - 0.45 * vec2(cos(TAU * (3.0 * t + own)), 0.6 * sin(TAU * (3.0 * t + own)));
        film = mix(vec3(dot(film, vec3(0.333))), film, 0.62);
        c = mix(c, c * (0.8 + 0.36 * film), smoothstep(1.0, 0.8, l) * (0.3 + 0.55 * l));
        c = lit_(c, vec3(0.95, 0.97, 1.0) * 0.3 * exp(-dot(to, to) / 0.09));
      }
      vec2 at = crawl(v - vec2(0.008, 0.013), t);
      c *= 1.0 - 0.6 * star(at, 3.0).a;
      c = lit_(c, (c * 0.75 + vec3(0.05, 0.12, 0.13)) * light * (0.55 + 0.6 * map.b));
      sum = vec4(clamp(c, 0.0, 1.0), 1.0) * made.a;
    }
    vec4 fan = fans(v, t), body = star(crawl(q, t), 0.0);
    fan.rgb = min(fan.rgb * (1.0 + 0.5 * light), fan.a);
    body.rgb = min(body.rgb * (0.94 + 0.3 * light), body.a);
    sum = over(body, over(fan, sum));
  }
  return over(air, sum);
}
#endif
`;
