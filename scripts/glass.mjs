/** Stained glass: light walks from sun to sun, and with it flies a firebird, if it is wanted; the panes blaze up behind them. The map is the same picture with the light on. */
export const GLASS = `
#ifdef RING_GLASS
#define DEEP
#define COVER
#define SHADE (1.0 - smoothstep(0.86, 0.89, max(abs(q.x), abs(q.y)))) // the windows come close to the edge of the picture
const vec3 SKY0 = vec3(0.022, 0.024, 0.075), SKY1 = vec3(0.17, 0.11, 0.24);
const float WINDOW = 0.72, WIDE = 0.152; // the four round windows: how far from the middle, how large
const float LEAVES = 0.07, TAKES = 0.56; // the flight, shares of half a turn of time
const float PATH = 0.76, ZOOM = 2.2; // the bird is kept in the empty middle, larger than it flies
/** Where the bird is: how far round from its sun, and from which sun. */
vec2 flight(float t) { return vec2((fract(2.0 * t) - LEAVES) / TAKES * 0.5, whole(floor(2.0 * t), 2.0)); }
/** Seconds since the bird was here, less than nothing just before it comes. */
float since(float th, float t) {
  float place = fract(th + 0.25), leg = step(0.5, place), at = (leg + LEAVES + TAKES * 2.0 * (place - 0.5 * leg)) * 0.5;
  return (fract(t - at + 0.06) - 0.06) * 48.0;
}
/** How bright the glass is here: it flares up as the bird comes and dies down slowly. */
float wake(float th, float t) {
  float s = since(th, t);
  return smoothstep(-1.1, 0.25, s) * (0.6 * exp(-max(s, 0.0) / 2.2) + 0.4 * exp(-max(s, 0.0) / 9.0)) * smoothstep(45.0, 38.0, s);
}
/** How far a sun has opened: the bird leaves it or comes into it. */
float dawns(float n, float t) {
  float a = fract(2.0 * t), here = whole(floor(2.0 * t), 2.0), ends = LEAVES + TAKES;
  float goes = smoothstep(0.0, LEAVES, a) * smoothstep(LEAVES + 0.2, LEAVES + 0.03, a), comes = smoothstep(ends - 0.06, ends, a) * (0.3 + 0.7 * exp(-max(a - ends, 0.0) / 0.1)) * smoothstep(1.0, 0.86, a);
  return here == n ? goes : comes;
}
/** The bird, and how much of its shadow lies here. */
vec4 bird(float th, float D, float t, out float dark) {
  dark = 0.0;
  if (ringGuest < 0.5) return vec4(0.0);
  vec2 f = flight(t);
  if (f.x < -0.012 || f.x > 0.512) return vec4(0.0);
  float ends = min(f.x, 0.5 - f.x), grown = smoothstep(-0.012, 0.055, ends), size = mix(0.3, 1.0, grown);
  float place = 0.5 * f.y - 0.25 + f.x, along_ = apart(th, place) * TAU * PATH;
  if (abs(along_) > 0.26) return vec4(0.0);
  float beat = 46.0 * t, soars = looped(vec2(fract(t) * 14.0, 3.0), 14.0, 61.0), strength = mix(0.35, 1.0, smoothstep(0.3, 0.6, soars));
  float wing = sin(TAU * beat), lag = sin(TAU * (beat - 0.12));
  float path = mix(WINDOW, PATH, grown) + 0.012 * sin(TAU * 6.0 * f.x) - 0.006 * wing * strength;
  vec4 sum = vec4(0.0);
  for (int n = 0; n < 2; n++) {
    vec2 v = vec2(along_, path - D) * ZOOM / size; // what looks up in the picture looks out of the ring
    if (n == 0) v -= vec2(0.02, 0.06) + 0.02 * wing; // the shadow lies apart from it
    float side = sign(v.y), out_ = max(abs(v.y) - 0.045, 0.0), open_ = 1.0 - strength * (0.24 + 0.24 * wing), tip = max(abs(v.y) - 0.045, 0.0) / open_;
    // The wings beat: seen from above they grow shorter, and their tips stay behind
    float wings = smoothstep(-0.14, -0.04, v.x) * smoothstep(0.02, 0.1, out_);
    v.y = side * (min(abs(v.y), 0.045) + tip);
    v.x += strength * 0.36 * tip * tip * lag;
    float back = max(-0.03 - v.x, 0.0);
    if (abs(v.y) < 0.17) v.y += (0.05 * sin(TAU * (1.3 * back - 11.0 * t)) + 0.018 * sin(TAU * (2.6 * back - 23.0 * t))) * smoothstep(0.0, 0.35, back) * smoothstep(0.17, 0.12, abs(v.y));
    if (abs(v.x) > 0.47 || abs(v.y) > 0.47 || dot(v, v) > 0.26) continue;
    float blur = max(-log2(size * open_) * 0.5, 0.0) + log2(ZOOM);
    if (n == 0) { dark = 0.62 * grown * at_(ringArt, v, 4.6).a; continue; }
    vec4 art = at_(ringArt, v, blur);
    if (art.a <= 0.0) continue;
    vec3 calm = plain(art), lit = at_(ringMap, v, blur).rgb;
    float pulse = 0.72 + 0.28 * sin(TAU * (2.2 * length(v) - 34.0 * t));
    vec3 c = toned(mix(calm, lit, pulse));
    c *= 1.0 - 0.22 * strength * (0.5 + 0.5 * wing) * smoothstep(0.0, 0.3, tip);
    c = lit_(c, c * c * 0.35);
    c = lit_(c, toned(vec3(1.0, 0.8, 0.36)) * 0.95 * smoothstep(0.85, 0.0, grown)); // out of the light and back into it
    sum = vec4(clamp(c, 0.0, 1.0), 1.0) * art.a * smoothstep(0.0, 0.12, grown);
  }
  return sum;
}
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  glow = vec4(0.0);
  vec2 way = q / max(D, 0.001);
  // Which window is the nearest one: suns above and below, moons on both sides
  float n = whole(floor(th * 4.0 + 0.5), 4.0), sun_ = whole(n, 2.0), turn_ = n * 0.25;
  vec2 eye = WINDOW * vec2(cos(turn_ * TAU), sin(turn_ * TAU)), from = q - eye;
  float r = length(from), sunny = dawns(n > 2.0 || n < 0.0 ? 0.0 : 1.0, t);
  // Where one flight ends and the next begins there is no edge between the old light and the new
  float near = mix(0.8 * sunny, wake(th, t), sun_ > 0.5 ? smoothstep(0.004, 0.045, abs(apart(th, turn_))) : 1.0);
  float day = sun_ > 0.5 ? clamp(0.68 + 0.14 * sin(TAU * (4.0 * t + 0.25 * n)) + sunny, 0.0, 1.5) : clamp(0.42 + 0.2 * sin(TAU * (3.0 * t + 0.25 * n)) + 0.9 * near, 0.0, 1.3);
  // Coloured light falls through the panes into the ring
  float deep = INNER - D, rises = D - 0.86;
  if (deep > -0.03 || rises > -0.06) {
    float far = max(max(deep, rises), 0.0);
    vec3 pane = vec3(0.0);
    for (int k = 0; k < 3; k++) pane += at_(ringMap, way * (0.7 + 0.045 * float(k)), 4.0 + 5.0 * far).rgb;
    pane = toned(pane / 3.0);
    float most = max(pane.r, max(pane.g, pane.b)), least = min(pane.r, min(pane.g, pane.b));
    pane = (pane - 0.7 * least) / max(most - 0.7 * least, 0.05);
    float beams = 0.35 + 1.3 * looped(vec2(fract(th - t) * 64.0, 60.0), 64.0, 93.0) * looped(vec2(fract(th + t) * 38.0, 70.0), 38.0, 94.0) * 2.0;
    float fall = deep > rises ? exp(-far / (0.1 + 0.16 * near)) * smoothstep(-0.03, 0.0, deep) * smoothstep(0.02, 0.3, D) * mix(ringBack, 1.0, 0.3) : 0.7 * exp(-far / 0.035) * smoothstep(-0.06, -0.01, rises);
    glow = vec4(pane, 1.0) * clamp(fall * beams * (0.22 + 0.75 * near), 0.0, 0.85);
  }
  // Rays round the windows
  if (r < 0.5) {
    float a = atan(from.y, from.x) / TAU, rays = looped(vec2(fract(a + 2.0 * t) * 26.0, 20.0), 26.0, 71.0) * looped(vec2(fract(a - 3.0 * t) * 17.0, 30.0), 17.0, 72.0) * 2.4;
    float reach = max(r - WIDE, 0.0), halo = (exp(-reach / 0.03) * 0.35 + exp(-reach / (0.07 + 0.08 * sunny)) * rays * 0.6) * day * (D < INNER ? mix(ringBack, 1.0, 0.3) : 1.0);
    glow = over(vec4(toned(sun_ > 0.5 ? vec3(1.0, 0.72, 0.3) : vec3(0.52, 0.66, 1.0)), 1.0) * clamp(halo * smoothstep(0.5, 0.3, r), 0.0, 0.8), glow);
  }
  if (D < 0.52 || D > 1.02) return vec4(0.0);
  float dark;
  vec4 flies = bird(th, D, t, dark), sum = vec4(0.0);
  if (D < 0.905) {
    vec2 at = q;
    float window = smoothstep(WIDE * 0.925 + e, WIDE * 0.925 - e, r), power;
    if (window > 0.0) {
      // The tracery turns inside its rim, suns and moons against each other
      float a = TAU * (sun_ > 0.5 ? 1.0 : -1.0) * (t + 0.018 * sin(TAU * 4.0 * t)), co = cos(a), si = sin(a);
      at = eye + vec2(co * from.x + si * from.y, co * from.y - si * from.x);
      float run = r / WIDE;
      power = day * (0.72 + 0.4 * sin(TAU * (1.4 * run - 12.0 * t))) + 0.25 * near;
    } else {
      // Feathers spread and close; circles round the middle stay as they are, so the band behind them keeps still
      float x = apart(th * 4.0, 0.5) * 0.25, part = clamp(1.0 - abs(x) / 0.092, 0.0, 1.0);
      float spread = (0.045 * sin(TAU * (8.0 * t + 0.5 * floor(th * 4.0))) + 0.02 * sin(TAU * (17.0 * t + 2.0 * th)) + 0.14 * near) * smoothstep(INNER + 0.02, 0.9, D) * part * part * (3.0 - 2.0 * part);
      float a = TAU * x * -spread, co = cos(a), si = sin(a);
      at = vec2(co * q.x - si * q.y, si * q.x + co * q.y);
      // Light wells up in the panes, each in its own time, and runs along the feathers
      float wells = melt(at, t, 13.0, 5.0, 96.0), run = fract(9.0 * t + 0.25 * floor(th * 4.0)) * 1.7 - 0.25, u = (D - 0.65) / 0.25 - run;
      power = 0.12 + 0.95 * smoothstep(0.42, 0.68, wells) + 0.45 * exp(-u * u / 0.02) + 1.2 * near;
    }
    vec4 made = at_(ringArt, at, 0.0);
    if (made.a > 0.0) {
      vec3 calm = plain(made), lit = at_(ringMap, at, 0.0).rgb;
      float glass = smoothstep(0.03, 0.2, dot(abs(lit - calm), vec3(0.5)));
      vec3 metal = polished(calm, th, t);
      metal = metal * mix(vec3(0.82, 0.82, 0.92), vec3(1.08, 1.03, 0.96), clamp(0.35 + near, 0.0, 1.0));
      vec3 c = mix(calm * mix(vec3(0.68, 0.7, 0.8), vec3(1.0), clamp(2.0 * power, 0.0, 1.0)), lit, clamp(power, 0.0, 1.0));
      c = toned(clamp(c, 0.0, 1.0));
      c = lit_(c, c * c * 0.55 * max(power - 0.8, 0.0));
      c = mix(metal, c, glass);
      // What shines behind the lead spills over its edges
      vec3 soft = toned(at_(ringMap, at, 3.4).rgb);
      c = lit_(c, soft * soft * 0.4 * clamp(power, 0.0, 1.3) * (0.4 + 0.6 * near));
      // The whole ring gleams like polished glass when the light slides over it
      float slide = fract(4.0 * t + 0.1) * 5.0 - 1.6, s = (dot(q, vec2(0.8, 0.6)) - slide) / 0.05, s2 = (dot(q, vec2(0.8, 0.6)) - slide + 0.13) / 0.018;
      c = lit_(c, vec3(1.0, 0.95, 0.86) * (0.42 * exp(-s * s) + 0.3 * exp(-s2 * s2)) * (0.25 + 0.75 * dot(c, vec3(0.333))));
      c = lit_(c, toned(vec3(1.0, 0.62, 0.22)) * 0.4 * ringGuest * near * smoothstep(1.3, 0.0, since(th, t)) * smoothstep(0.004, 0.045, abs(apart(2.0 * th, 0.5))) * (0.3 + dot(c, vec3(0.333)))); // the bird itself shines on it
      sum = vec4(clamp(c, 0.0, 1.0), 1.0) * made.a;
    }
    sum.rgb *= 1.0 - dark;
  }
  // Golden sparks stay behind the bird, whirl and go out
  float gone = since(th, t);
  if (ringGuest > 0.5 && gone > -0.2 && gone < 5.0) for (int k = 0; k < 2; k++) {
    vec2 cells = k == 0 ? vec2(150.0, 0.03) : vec2(230.0, 0.021);
    float drift = 0.012 * max(gone, 0.0);
    vec2 g = vec2(th * cells.x, (D + (k == 0 ? drift : -drift)) / cells.y), id = floor(g);
    vec3 luck = dice(vec2(whole(id.x, cells.x), id.y), 41.0 + float(k)), more = dice(vec2(whole(id.x, cells.x), id.y), 47.0 + float(k));
    if (luck.z > 0.5) continue;
    vec2 v = (g - id - 0.3 - 0.4 * luck.xy) * vec2(TAU * D / cells.x, cells.y);
    float life = 1.2 + 3.4 * more.x, a = clamp((gone + 0.1) / life, 0.0, 1.0), far = abs((id.y + 0.5) * cells.y - PATH), size = (0.0022 + 0.0034 * more.y) * (1.0 - 0.6 * a);
    float shine = smoothstep(0.0, 0.05, a) * (1.0 - a) * smoothstep(0.2, 0.06, far) * (0.55 + 0.45 * sin(TAU * (more.z + floor(40.0 + 50.0 * luck.x) * t)));
    float star = max(exp(-dot(v, v) / (size * size)), 0.6 * exp(-abs(v.x * v.y) / (size * size * 0.12) - dot(v, v) / (size * size * 9.0)));
    sum = over(vec4(toned(mix(vec3(1.0, 0.72, 0.26), vec3(1.0, 0.96, 0.8), more.y)), 1.0) * clamp(1.3 * star * shine, 0.0, 1.0), sum);
  }
  return over(flies, sum);
}
#endif
`;
