/** A theatre: a gilded frame with a velvet curtain, on it hang six masks. One after another they turn round on their hooks and come back alive:
 * comedy laughs, tragedy weeps, the sun and the moon wake up in turn, the harlequin winks, the plague doctor breathes out green smoke. The light on the stage follows them.
 * At the end gold leaf comes down and roses are thrown. The picture holds the frame without masks, in its empty middle the masks and two living faces, in the corners small things.
 * The map says on the frame what is cloth, what is a feather and what hangs, in its middle is the house, in the corners four more living faces. */
export const MASKS = `
#ifdef RING_MASKS
#define DEEP
#define COVER
#define SHADE smoothstep(0.9, 0.87, length(q)) // the corners of the picture are not a part of the ring
#define FLOOR 0.69
const vec3 SKY0 = vec3(0.03, 0.015, 0.02), SKY1 = vec3(0.17, 0.06, 0.055);
const float BIG = 1.08; // masks hang a little larger than they are in the picture
const vec4 QUIET[6] = vec4[6](vec4(-0.0425, 0.3875, 0.1120, 0.1330), vec4(0.2725, -0.2800, 0.1120, 0.1317), vec4(-0.3875, -0.0150, 0.1134, 0.1567), vec4(-0.2875, 0.2825, 0.0986, 0.1277), vec4(0.3275, 0.1300, 0.1683, 0.1750), vec4(-0.0325, -0.3525, 0.1174, 0.1629)), LIVING[6] = vec4[6](vec4(-0.7800, -0.7800, 0.1076, 0.1120), vec4(0.7800, -0.7800, 0.1104, 0.1120), vec4(-0.7800, 0.7800, 0.0938, 0.1120), vec4(0.7800, 0.7800, 0.0990, 0.1120), vec4(-0.2750, -0.2925, 0.0759, 0.0750), vec4(0.2000, 0.3775, 0.0813, 0.0536)), FITS[6] = vec4[6](vec4(0.0031, 0.0223, 1.2359, 1.0000), vec4(-0.0018, 0.0263, 1.1669, 1.0000), vec4(-0.0103, 0.0009, 1.4586, 1.0000), vec4(0.0000, 0.0045, 1.1669, 1.0000), vec4(0.0027, 0.0013, 1.0000, 0.0000), vec4(0.0054, -0.0607, 1.0000, 0.0000)), EYES[6] = vec4[6](vec4(-0.0339, -0.0049, 0.0473, -0.0335), vec4(-0.0473, -0.0321, 0.0348, -0.0036), vec4(-0.0335, -0.0161, -0.0335, -0.0161), vec4(-0.0446, -0.0219, 0.0437, -0.0219), vec4(-0.0366, -0.0067, 0.0348, -0.0067), vec4(-0.0482, -0.0679, 0.0321, -0.0545)); // where a mask is, its living face, where that belongs, how large it is and in which picture
const vec2 HANGS[6] = vec2[6](vec2(-0.5172, -0.5326), vec2(0.5173, -0.5314), vec2(-0.7074, 0.0013), vec2(0.7223, 0.0124), vec2(-0.5030, 0.5361), vec2(0.4862, 0.5752)), ACTS[7] = vec2[7](vec2(2.5, 13.0), vec2(7.0, 19.5), vec2(25.0, 37.5), vec2(18.0, 31.0), vec2(12.0, 25.5), vec2(30.0, 42.5), vec2(37.0, 45.6)); // the first one comes twice
const vec3 LIGHTS[6] = vec3[6](vec3(1.0, 0.66, 0.34), vec3(0.45, 0.6, 0.95), vec3(0.4, 0.68, 1.0), vec3(1.0, 0.45, 0.24), vec3(1.0, 0.74, 0.22), vec3(0.42, 0.95, 0.36));
const float LEANS[6] = float[6](-0.335, 0.335, 0.0, 0.0, 0.0, 0.165);
const float SUNR = 0.0805;
const vec2 LAMPS[4] = vec2[4](vec2(-0.6982, 0.2890), vec2(0.6999, 0.2890), vec2(-0.3133, 0.6858), vec2(0.3144, 0.6862)), SUN = vec2(-0.0013, 0.0000);
const vec4 FEATHER = vec4(-0.7800, -0.7800, 0.1060, 0.1060), LEAF = vec4(0.7800, -0.7800, 0.1060, 0.1060), ROSE = vec4(0.7800, 0.7800, 0.1060, 0.1060);
vec2 spun(vec2 v, float a) { return vec2(cos(a) * v.x + sin(a) * v.y, cos(a) * v.y - sin(a) * v.x); }
vec4 part(vec4 box, vec2 v, float blur) {
  vec2 far = abs(v) - box.zw;
  return max(far.x, far.y) > 0.0 ? vec4(0.0) : at_(ringArt, box.xy + v, blur);
}
/** How far a mask has turned on its hook, 1 if it is alive, how brightly its light burns. */
vec3 wakes(int k, float now) {
  vec3 sum = vec3(0.0);
  for (int n = 0; n < 2; n++) {
    if (n == 1 && k > 0) break;
    vec2 act = ACTS[n == 0 ? k : 6];
    float a = smoothstep(act.x, act.x + 1.5, now), b = smoothstep(act.y, act.y + 1.5, now);
    sum += vec3(a + b, step(0.5, a) - step(0.5, b), smoothstep(act.x + 0.6, act.x + 2.0, now) * smoothstep(act.y + 0.9, act.y - 0.3, now));
  }
  return ringGuest > 0.5 ? sum : vec3(0.0, 0.0, sum.z); // the lights play even for masks that sleep
}
/** The colour of the light on the stage, how much of it there is. */
vec4 stage(float now) {
  vec4 sum = vec4(LIGHTS[0], 0.0);
  for (int n = 0; n < 7; n++) { // the light goes over to whoever has begun last, at the end it is gold
    int k = n == 2 ? 4 : n == 4 ? 2 : n;
    float w = n < 6 ? wakes(k, now).z : smoothstep(37.0, 39.0, now) * smoothstep(46.0, 44.5, now);
    if (n == 0) w *= step(now, 30.0);
    vec3 to_ = n < 6 ? LIGHTS[k] : vec3(1.0, 0.72, 0.38);
    sum = vec4(mix(sum.rgb, to_, sum.a > 0.0 ? w : step(0.0001, w)), max(sum.a, w));
  }
  return sum;
}
vec4 face(int k, vec2 q, float now, float t, inout float dark) {
  vec2 v = q - HANGS[k];
  if (dot(v, v) > 0.075) return vec4(0.0);
  float n = float(k);
  vec3 woke = wakes(k, now);
  float live = woke.y, sway = 0.035 * sin(TAU * (13.0 * t + 0.37 * n)) + 0.016 * sin(TAU * (22.0 * t + 0.61 * n)), lift = 0.0;
  if (k == 0) { // peals of laughter
    float peal = live * smoothstep(-0.35, 0.25, sin(TAU * 19.0 * t));
    sway += peal * 0.045 * sin(TAU * 108.0 * t) + 0.07 * live * sin(TAU * 10.0 * t);
    lift = -0.014 * peal * abs(sin(TAU * 108.0 * t));
  } else if (k == 1) { // sobs
    float sob = live * smoothstep(0.1, 0.8, sin(TAU * 26.0 * t));
    sway += 0.05 * live * sin(TAU * 9.0 * t) + 0.012 * sob * sin(TAU * 230.0 * t);
    lift = 0.012 * sob + 0.003 * sob * sin(TAU * 190.0 * t);
  } else if (k == 2) sway += 0.07 * live * sin(TAU * 9.0 * t);
  else if (k == 3) sway += 0.17 * live * (smoothstep(-0.5, 0.5, sin(TAU * 13.0 * t)) - 0.5) + 0.02 * live * sin(TAU * 96.0 * t) * smoothstep(0.6, 0.9, sin(TAU * 13.0 * t + 1.2)); // looks at you with his head on one side, then on the other
  else if (k == 5) { sway += live * (0.08 * sin(TAU * 8.0 * t) + 0.035 * sin(TAU * 21.0 * t)); lift = 0.006 * live * sin(TAU * 21.0 * t + 1.0); }
  const vec2 hook = vec2(0.0, -0.1);
  float turned = cos(TAU * woke.x), edge_ = sin(TAU * woke.x), thin = max(abs(turned), 0.09), soft = max(log2(0.75 / thin), 0.0) * 1.15;
  vec2 from_ = QUIET[k].zw * (k == 4 ? 0.68 : 0.94) * vec2(thin, 1.0) * BIG;
  dark *= 1.0 - 0.6 * smoothstep(1.3, 0.72, length((v - vec2(0.016, 0.022)) / from_));
  v.y -= lift;
  v = spun(v - hook, sway) + hook;
  v = spun(v, LEANS[k]);
  v.x /= turned < 0.0 ? -thin : thin;
  if (abs(v.x) > 0.22) return vec4(0.0);
  v *= 1.0 + 0.9 * edge_ * v.x; // the near side is larger
  v = spun(v, -LEANS[k]) / BIG;
  vec4 made;
  if (k == 4) { // the rays go round the face
    vec2 near = v - SUN;
    float r = length(near), rim = smoothstep(SUNR + 0.0015, SUNR + 0.0045, r);
    made = rim < 1.0 ? part(QUIET[4], v, soft) * (1.0 - rim) : vec4(0.0);
    if (rim > 0.0) {
      float ray = max(r - SUNR, 0.0);
      near = spun(near, TAU * t + 0.05 * sin(TAU * 11.0 * t) + ray * (0.9 * sin(TAU * 17.0 * t) + live * 1.2 * sin(TAU * 41.0 * t))) * (r - ray * live * (0.08 + 0.07 * sin(TAU * 31.0 * t))) / max(r, 0.001);
      vec4 rays = part(QUIET[4], SUN + near, soft);
      rays.rgb = lit_(plain(rays), LIGHTS[4] * woke.z * (0.18 + 0.1 * sin(TAU * 31.0 * t)) * exp(-ray * 9.0)) * rays.a;
      made += rays * rim;
    }
  } else made = part(QUIET[k], v, soft);
  if (made.a <= 0.0) return made;
  vec3 c = plain(made);
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  if (turned < 0.0) c = mix(vec3(0.1, 0.06, 0.04), vec3(0.36, 0.24, 0.15), clamp(l * 0.62 + 0.75 * (looped(vec2(v.x * 150.0 + 6.0 * looped(vec2(v.x * 9.0 + 9.0, v.y * 12.0 + 9.0), 64.0, 331.0) + 60.0, v.y * 7.0 + 9.0), 256.0, 332.0) - 0.5), 0.0, 1.0)); // the back is bare wood
  else {
    if (live > 0.5) {
      vec2 d = v - FITS[k].xy, room = LIVING[k].zw / FITS[k].z - abs(d);
      float inside_ = smoothstep(0.0, 0.012, min(room.x, room.y));
      if (inside_ > 0.0) {
        vec2 where = LIVING[k].xy + d * FITS[k].z;
        c = mix(c, FITS[k].w > 0.5 ? at_(ringMap, where, soft).rgb : plain(at_(ringArt, where, soft)), inside_);
      }
    }
    vec2 one = v - EYES[k].xy, two = v - EYES[k].zw;
    if (live < 0.5 && ringGuest > 0.5) { // someone looks out of the empty mask
      vec2 looks = 0.0065 * vec2(sin(TAU * (6.0 * t + 0.21 * n)), 0.35 * sin(TAU * (10.0 * t + 0.4 * n)));
      float there = smoothstep(0.15, 0.5, sin(TAU * (5.0 * t + 0.29 * n))) * smoothstep(0.0, 0.012, abs(apart(19.0 * t + 0.31 * n, 0.0)) - 0.02);
      c = lit_(c, LIGHTS[k] * there * smoothstep(0.2, 0.1, l) * (exp(-dot(one - looks, one - looks) / 0.00003) + exp(-dot(two - looks, two - looks) / 0.00003)));
    } else if (k > 1) {
      float burns = ringGuest * woke.z * (0.5 + 0.12 * sin(TAU * 29.0 * t) + 0.08 * sin(TAU * 71.0 * t));
      c = lit_(c, LIGHTS[k] * burns * (exp(-dot(one, one) / 0.00035) + (k == 3 || k == 2 ? 0.0 : exp(-dot(two, two) / 0.00035))));
    }
    c = lit_(c, vec3(1.0, 0.95, 0.85) * 0.5 * edge_ * edge_ * exp(-squared((v.x + 0.07 * edge_) / 0.03)));
  }
  c *= 0.62 + 0.38 * abs(turned);
  return vec4(clamp(c, 0.0, 1.0), 1.0) * made.a;
}
/** Tears run down the mask and drop from it. */
vec4 tears(vec2 q, float now, float t, float e) {
  vec4 sum = vec4(0.0);
  float weeps = smoothstep(0.65, 0.9, wakes(1, now).z) * ringGuest; // not while it still shows its back
  if (weeps <= 0.0 || abs(q.x - HANGS[1].x) > 0.12 || q.y < HANGS[1].y - 0.06) return sum;
  for (int k = 0; k < 6; k++) {
    float u = fract(17.0 * t + float(k) * 0.167) * 2.8, side = k % 2 == 0 ? 0.0 : 1.0, fall = max(u - 1.3, 0.0);
    vec2 at = HANGS[1] + BIG * mix(EYES[1].xy + vec2(-0.006, 0.012), EYES[1].zw + vec2(0.004, 0.014), side) + vec2(mix(-0.012, -0.01, side) * smoothstep(0.0, 1.3, u), 0.075 * smoothstep(0.0, 1.4, u) + 0.42 * fall * fall);
    vec2 v = (q - at) / (0.012 * max(smoothstep(0.0, 0.35, u), 0.05)) * vec2(1.0 + 0.3 * fall, 1.0 - 0.2 * fall);
    float wide_ = 0.75 * sqrt(max(1.0 - v.y * v.y, 0.0)) * (0.56 + 0.44 * v.y), rim = abs(v.x) / max(wide_, 0.01), edge_ = max(e / 0.012, 0.08);
    float body = smoothstep(edge_, -edge_, abs(v.x) - wide_) * step(abs(v.y), 1.0);
    if (body <= 0.0) continue;
    vec3 c = mix(vec3(0.62, 0.74, 0.86), vec3(0.3, 0.42, 0.6), smoothstep(0.45, 1.0, rim)) + 0.6 * exp(-dot(v - vec2(-0.16, 0.12), v - vec2(-0.16, 0.12)) / 0.05);
    sum = over(sum, vec4(min(c, 1.0), 1.0) * body * (0.6 + 0.3 * smoothstep(0.4, 1.0, rim)) * smoothstep(1.45, 1.0, fall) * weeps);
  }
  return sum;
}
/** What the plague doctor breathes out. */
vec4 smoke(vec2 q, float now, float t) {
  vec4 sum = vec4(0.0);
  float breathes = wakes(5, now).z * ringGuest;
  vec2 nose = q - HANGS[5] - vec2(-0.03, -0.012);
  if (breathes <= 0.0 || dot(nose, nose) > 0.09) return sum;
  for (int k = 0; k < 7; k++) {
    float n = float(k), u = fract(12.0 * t + n / 7.0), r = 0.012 + 0.062 * u;
    vec2 v = nose - vec2(-0.15 * u * (1.0 - 0.45 * u) + 0.016 * sin(TAU * (u + 0.4 * n)), 0.05 * u - 0.17 * u * u);
    float puff = exp(-dot(v, v) / (r * r)) * (0.1 + 1.35 * smoothstep(0.25, 0.8, 0.6 * looped(vec2(v.x * 24.0 + 32.0 + n, v.y * 24.0 + 9.0 - 3.0 * u), 64.0, 301.0 + n) + 0.4 * looped(vec2(v.x * 55.0 + 32.0 + n, v.y * 55.0 + 19.0 - 5.0 * u), 64.0, 302.0 + n)));
    sum = over(sum, vec4(mix(vec3(0.62, 0.95, 0.42), vec3(0.16, 0.36, 0.13), u), 1.0) * min(1.15 * puff * smoothstep(0.0, 0.08, u) * (1.0 - u), 0.8) * breathes);
  }
  return sum;
}
/** The end of the play: gold leaf from above, roses from the house. A feather comes off now and then. What is still in the air is apart: it flies behind the figure. */
vec4 thrown(vec2 q, float now, float t, out vec4 air) {
  vec4 sum = vec4(0.0);
  air = vec4(0.0);
  if (now > 38.0) for (int k = 0; k < 7; k++) {
    vec3 luck = dice(vec2(float(k), 1.0), 311.0);
    float start = 38.6 + 0.62 * float(k), u = clamp((now - start) / 1.15, 0.0, 1.0), rest = now - start - 1.15, off = max(now - 46.0 - 0.6 * luck.x, 0.0);
    if (now < start) continue;
    float x = (float(k) - 3.0) * 0.104 + 0.02 + 0.085 * (luck.y - 0.5), size_ = (0.046 + 0.026 * luck.z) * mix(0.35, 1.0, u) / 0.106;
    vec2 lands = vec2(x, sqrt(0.5 - x * x) - 0.012 + 0.035 * (luck.x - 0.5)), from_ = vec2(0.6 * (luck.x - 0.5), 0.02), at = mix(from_, lands, u) - vec2(0.0, 0.42 * u * (1.0 - u));
    at += vec2(0.0, -0.035 * abs(sin(9.0 * rest)) * exp(-4.5 * rest)) * step(0.0, rest) + vec2(0.05 * off * sign(x + 0.01), 0.55 * off * off);
    vec2 v = spun(q - at, 9.0 * luck.z + 5.0 * (1.0 - u) * (luck.y - 0.5) * 2.0 + 2.0 * off) / size_;
    vec4 made = part(ROSE, v, 0.0);
    if (made.a <= 0.0) continue;
    made = vec4(toned(plain(made)) * mix(0.6, 1.0, u), 1.0) * made.a * smoothstep(0.0, 0.12, u) * smoothstep(1.35, 1.0, off);
    if (u < 1.0) air = over(air, made); else sum = over(sum, made);
  }
  for (int k = 0; k < 40; k++) {
    vec3 luck = dice(vec2(float(k), 2.0), 312.0);
    bool gold = k < 36;
    float start = gold ? 37.2 + 5.2 * luck.x : 3.0 + 12.0 * float(k - 36) + 4.0 * luck.x, u = mod(now - start, 48.0) / (gold ? 3.6 + 1.6 * luck.y : 6.5);
    if (u >= 1.0) continue;
    float phase = 9.0 * luck.z, x = gold ? 1.7 * (float(k) + luck.y) / 36.0 - 0.85 : (k % 2 == 0 ? -0.66 : 0.66) + 0.1 * (luck.y - 0.5);
    vec2 at = vec2(x + 0.06 * sin((gold ? 9.0 : 6.0) * u + phase), mix(gold ? -1.0 : -0.6, 0.95, u)), v = q - at;
    if (dot(v, v) > 0.006) continue;
    float roll = cos((gold ? 26.0 : 7.0) * u + phase), size_ = gold ? 0.017 + 0.017 * luck.y : 0.052;
    v = spun(v, phase + (gold ? 7.0 : 1.2) * u) / size_ * 0.106;
    v.y /= abs(roll) < 0.2 ? 0.2 : roll;
    vec4 made = part(gold ? LEAF : FEATHER, v, 0.0);
    if (made.a <= 0.0) continue;
    vec3 c = plain(made) * (gold ? 0.62 + 0.75 * abs(roll) : 1.25);
    air = over(air, vec4(clamp(c, 0.0, 1.0), 1.0) * made.a * smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.86, u) * smoothstep(0.98, 0.88, length(q)));
  }
  return sum;
}
/** The house, painted: what lives in it is candles, the chandelier, haze and the light from the stage. */
vec4 beyond(vec2 q, float now, float t, vec4 light) {
  vec2 lustre = q - vec2(-0.363, -0.435);
  float hangs = smoothstep(0.23, 0.16, length(lustre)), swings = 0.045 * sin(TAU * 9.0 * t);
  vec2 p = q + hangs * swings * vec2(lustre.y + 0.25, -lustre.x);
  vec3 c = at_(ringMap, p * 0.75, 0.0).rgb;
  float l = dot(c, vec3(0.3, 0.59, 0.11)), flame = smoothstep(0.5, 0.85, c.r) * smoothstep(0.08, 0.3, c.r - c.b), red = smoothstep(0.05, 0.13, c.r - max(c.g, c.b)) * smoothstep(0.4, 0.2, c.g / max(c.r, 0.01) - 0.2);
  c = mix(c, toned(c), red);
  c = c * mix(1.12, 0.62, light.a * (1.0 - flame)) + c * light.rgb * light.a * (0.5 + 0.4 * smoothstep(-0.2, 0.5, abs(q.x))); // the lights go down when somebody plays
  vec2 seat = floor(p * 15.0);
  float trembles = looped(vec2(260.0 * t, seat.x + 40.0 * seat.y + 700.0), 260.0, 321.0);
  c = lit_(c, vec3(1.0, 0.66, 0.3) * flame * (0.05 + 0.5 * trembles));
  c = lit_(c, vec3(1.0, 0.68, 0.34) * (0.26 + 0.04 * sin(TAU * 27.0 * t)) * mix(1.0, 0.6, light.a) * exp(-dot(lustre, lustre) / 0.035));
  float haze = looped(vec2(3.0 * q.x + 16.0 * t + 8.0, 6.0 * q.y + 9.0), 16.0, 322.0) * 0.6 + 0.4 * looped(vec2(8.0 * q.x - 16.0 * t + 16.0, 14.0 * q.y + 17.0), 16.0, 323.0);
  for (int k = 0; k < 2; k++) { // two beams that look for whoever plays
    float side = k == 0 ? -1.0 : 1.0, aim = side * (0.42 + 0.17 * sin(TAU * (5.0 * t + 0.3 * float(k))));
    vec2 v = spun(q - vec2(side * 0.52, -0.8), aim);
    float wide_ = 0.035 + 0.13 * v.y;
    c = lit_(c, light.rgb * light.a * step(0.0, v.y) * (0.14 + 0.62 * haze) * smoothstep(1.0, 0.4, abs(v.x) / wide_) * smoothstep(1.5, 0.2, v.y));
  }
  vec3 air = mix(vec3(0.36, 0.25, 0.2), 0.55 * light.rgb + 0.08, 0.7 * light.a);
  return over(vec4(air, 1.0) * 0.6 * smoothstep(0.35, 0.8, haze) * smoothstep(0.05, 0.5, q.y), vec4(c, 1.0));
}
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  float now = 48.0 * fract(t), inside_ = mix(ringBack, 1.0, 0.2), dark = 1.0;
  vec4 light = stage(now);
  vec3 lamp = mix(vec3(1.0, 0.7, 0.36), light.rgb, 0.75 * light.a);
  float shines = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 v = q - LAMPS[k];
    shines += exp(-dot(v, v) / 0.011) * (0.75 + 0.35 * light.a + 0.12 * sin(TAU * (43.0 * t + 0.3 * float(k))) * sin(TAU * 29.0 * t));
  }
  glow = vec4(lamp, 1.0) * min(0.42 * shines, 0.7);
  for (int k = 2; k < 6; k++) { // eyes that burn light the air round the mask
    vec2 v = q - HANGS[k];
    float w = wakes(k, now).z * ringGuest;
    if (w > 0.0) glow = over(vec4(LIGHTS[k], 1.0) * 0.34 * w * exp(-dot(v, v) / 0.024), glow);
  }
  if (D < 0.72 && ringView > 0.5) {
    vec4 view = beyond(q, now, t, light) * inside_;
    view.rgb *= 1.0 - 0.4 * smoothstep(0.52, 0.66, D);
    glow = over(glow * 0.8, view);
  }
  vec4 air, sum = thrown(q, now, t, air);
  float before = smoothstep(0.655, 0.667, D);
  glow = over(air * (1.0 - before), glow);
  sum = over(air * before, sum);
  if (D < 0.4 || D > 0.97) return sum;
  sum = over(sum, smoke(q, now, t));
  sum = over(sum, tears(q, now, t, e));
  for (int k = 0; k < 6 && sum.a < 0.995; k++) sum = over(sum, face(k, q, now, t, dark));
  if (D > 0.92 || D < 0.56 || sum.a > 0.995) return sum;
  vec3 kinds = at_(ringMap, q, 1.0).rgb;
  float gust = 0.65 + 0.35 * sin(TAU * 4.0 * t + 3.0 * q.x);
  vec2 p = q + gust * (kinds.r * 0.0045 * vec2(sin(TAU * (11.0 * t + 3.1 * q.y + 1.3 * q.x)), 0.7 * sin(TAU * (14.0 * t + 2.7 * q.x)))
    + kinds.g * 0.011 * vec2(sin(TAU * (17.0 * t + 3.3 * q.y + q.x)) + 0.35 * sin(TAU * (41.0 * t + 9.0 * q.y)), 0.8 * sin(TAU * (19.0 * t + 3.7 * q.x)) + 0.35 * sin(TAU * (37.0 * t + 8.0 * q.x)))
    + kinds.b * 0.015 * vec2(sin(TAU * (21.0 * t + 0.9 * q.x)), 0.12 * sin(TAU * (29.0 * t + 5.0 * q.x))));
  vec4 made = at_(ringArt, p, 0.0);
  if (made.a <= 0.0) return sum;
  vec3 c = plain(made);
  float velvet = smoothstep(0.06, 0.16, c.r - max(c.g, c.b)) * smoothstep(0.55, 0.4, c.g / max(c.r, 0.01));
  vec3 gold = polished(c, th, t);
  c = mix(gold, toned(c), velvet);
  c *= 1.0 + 0.24 * kinds.r * velvet * gust * sin(TAU * (30.0 * th + 1.5 * sin(TAU * 3.0 * th) - 9.0 * t)); // folds walk along the curtain
  c = lit_(c, lamp * shines * (0.1 + 0.6 * dot(c, vec3(0.4))));
  c = lit_(c, light.rgb * light.a * 0.16 * c);
  for (int k = 2; k < 6; k++) {
    vec2 v = q - HANGS[k];
    float w = wakes(k, now).z * ringGuest;
    if (w > 0.0) c = lit_(c, LIGHTS[k] * w * (0.06 + 0.7 * c) * 0.75 * exp(-dot(v, v) / 0.03));
  }
  return over(sum, vec4(clamp(c * dark, 0.0, 1.0), 1.0) * made.a);
}
#endif
`;
