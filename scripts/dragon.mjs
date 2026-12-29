/** The sleeping dragon: curled into a ring, it swallows its own tail without end. It breathes, embers glow under the scales, and now and then it wakes. */

const TURN = 48; // seconds in a turn, as in ring.mjs

export const DRAGON = `
#ifdef RING_DRAGON
#define COVER
#define SHADE smoothstep(0.8, 0.775, D) // the spines move on, their shadow would not
const vec3 SKY0 = vec3(0.055, 0.033, 0.03), SKY1 = vec3(0.26, 0.13, 0.075);
const vec2 EYE = vec2(-0.4957, -0.5590), SLANT = vec2(0.806, -0.592), NOSTRIL = vec2(-0.634, -0.479), NECK = vec2(-0.2, -0.69);
/** Seconds since the dragon last stirred, or till it does. */
float stirred(float t) {
  float a = apart(t, 0.2) * ${TURN}.0, b = apart(t, 0.71) * ${TURN}.0;
  return abs(a) < abs(b) ? a : b;
}
/** How far the eye is open: it looks up, blinks once and falls asleep. */
float awake(float s) {
  return smoothstep(0.0, 1.1, s) * smoothstep(8.6, 7.0, s) * (1.0 - smoothstep(4.3, 4.45, s) * smoothstep(4.75, 4.55, s));
}
/** 0 in the throat, 1 at the tip of the tail: the fire runs along the body and dies down the same way. */
float blaze(float along, float s) { return smoothstep(0.0, 0.9, s - 0.7 - 2.4 * along) * smoothstep(3.0, 0.0, s - 5.8 - 1.6 * along); }
float heat(float along, float t, float s) {
  float breath = 0.5 + 0.5 * cos(TAU * (8.0 * t - 1.3 * along)), embers = licks(vec2(along * 26.0 + 5.0, 3.0 + 1.2 * sin(TAU * 11.0 * t)), vec2(4096.0), 81.0);
  float fire = blaze(along, s) * (0.86 + 0.22 * sin(TAU * (29.0 * t - 4.0 * along)) * embers);
  return max(0.13 + 0.3 * breath * breath * breath * (0.45 + 0.9 * embers), fire);
}
const float LUNGE = 0.0355; // how far the head reaches along its own tail, in turns
/** Where in a bite the dragon is: a lunge, a grip, the tail dragged in, rest. */
float bite(float t) { return fract(8.0 * t - 0.2); }
/** The tail comes in two tugs. */
float pulled(float u) {
  float x = smoothstep(0.2, 0.72, u);
  return x - 0.06 * sin(TAU * 2.0 * x);
}
/** How far the head has crept forward; it draws back a little before it strikes. */
float reach(float t) {
  float u = bite(t);
  return LUNGE * (smoothstep(0.0, 0.13, u) - pulled(u) - 0.12 * (1.0 + smoothstep(0.84, 0.98, u) - smoothstep(0.0, 0.1, u)));
}
vec2 turned(vec2 q, float by) {
  float c = cos(TAU * by), s = sin(TAU * by);
  return vec2(c * q.x - s * q.y, s * q.x + c * q.y);
}
/** Breath from the nostril: a thin stream at first, it curls up and thins out. */
vec4 smoke(vec2 q, float t, float s) {
  vec2 now = turned(NOSTRIL, -reach(t)), p = q - now;
  if (p.x > 0.25 || p.x < -0.45 || p.y > 0.3 || p.y < -0.55) return vec4(0.0);
  vec2 round_ = vec2(cos(TAU * 8.0 * t), sin(TAU * 8.0 * t));
  float n1 = licks(q * 13.0 + 40.0 + 0.9 * round_, vec2(4096.0), 82.0), n2 = licks(q.yx * 13.0 + 70.0 - 0.9 * round_.yx, vec2(4096.0), 85.0), away = smoothstep(0.02, 0.16, length(p));
  p += (vec2(n1, n2) - 0.5) * 0.075 * away;
  float sum = 0.0;
  for (int n = 0; n < 9; n++) {
    float u = fract(8.0 * t - 0.4 - 0.042 * float(n)), far = 1.0 - (1.0 - u) * (1.0 - u);
    vec2 at = vec2(-0.012 - 0.12 * far + 0.022 * sin(TAU * (1.1 * u + 0.06 * float(n))) * far, 0.03 * far * (1.0 - u) - 0.3 * u * u) + mix(turned(NOSTRIL, -LUNGE), NOSTRIL, smoothstep(0.0, 1.0, 0.0808 * float(n))) - now; // it stays where it was breathed out, and that was while the tail was dragged in
    vec2 d = (p - at) / (0.008 + 0.046 * far);
    sum += exp(-dot(d, d)) * smoothstep(0.0, 0.15, u) * smoothstep(1.0, 0.3, u);
  }
  if (sum < 0.004) return vec4(0.0);
  // Soft folds instead of an even cloud
  float thread = smoothstep(0.2, 0.8, 0.65 * licks(p * 30.0 + 90.0 + 1.1 * round_, vec2(4096.0), 83.0) + 0.35 * licks(p.yx * 64.0 + 30.0 - 1.7 * round_, vec2(4096.0), 86.0));
  float a = (1.0 - exp(-0.55 * sum)) * mix(0.7, 0.3 + 0.7 * thread, away) * 0.9, lit = exp(-length(q - now) / 0.1) * (0.2 + 0.8 * blaze(0.0, s));
  return vec4(mix(mix(vec3(0.55, 0.52, 0.5), vec3(0.76, 0.73, 0.7), thread), toned(vec3(1.0, 0.6, 0.28)), 0.75 * lit), 1.0) * a * smoothstep(0.98, 0.86, length(q));
}
/** Sparks fly up from the back of the burning dragon. */
vec4 sparks(vec2 q, float t, float s, float e) {
  vec4 sum = vec4(0.0);
  if (s < 0.0 || s > 10.0 || q.y > 0.1) return sum;
  for (int n = 0; n < 16; n++) {
    float now = 24.0 * t + float(n) / 16.0, u = fract(now);
    vec3 luck = dice(vec2(float(n), whole(floor(now), 24.0)), 84.0);
    float a = -TAU * (0.06 + 0.32 * luck.x), hot = blaze(clamp(fract(a / TAU + 0.3056) / 0.886, 0.0, 1.0), s);
    vec2 at = vec2(cos(a), sin(a)) * 0.78 + vec2(0.025 * sin(TAU * (u * 1.3 + luck.y)) + 0.05 * (luck.y - 0.5) * u, -0.2 * u * (0.5 + 0.7 * luck.z));
    float size = (0.0028 + 0.0028 * luck.z) * (1.0 - 0.6 * u), r = length(q - at), body = smoothstep(size + e, size - e, r);
    sum += vec4(mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.86, 0.5), body), 1.0) * (body + 0.3 * exp(-r * r / (size * size * 9.0))) * hot * smoothstep(0.0, 0.1, u) * (1.0 - u);
  }
  sum = min(sum, 1.0) * smoothstep(0.98, 0.88, length(q));
  return vec4(toned(sum.rgb / max(sum.a, 0.004)) * sum.a, sum.a);
}
// How far it is from a scale to the next one, and back to the one before: belly, sides, spines; then the inner edge of the body and its back
const vec4 NEXT[98] = vec4[](vec4(0.01404, 0.01225, 0.01917, 0.62002), vec4(0.01404, 0.01225, 0.01917, 0.62091), vec4(0.01404, 0.01225, 0.01917, 0.62181), vec4(0.01404, 0.01225, 0.01917, 0.62271), vec4(0.01404, 0.01225, 0.01917, 0.62361), vec4(0.01404, 0.01225, 0.01917, 0.62451), vec4(0.01404, 0.01225, 0.01917, 0.62540), vec4(0.01404, 0.01225, 0.01917, 0.62630), vec4(0.01404, 0.01225, 0.01917, 0.62720), vec4(0.01404, 0.01225, 0.01909, 0.62810), vec4(0.01404, 0.01226, 0.01911, 0.62919), vec4(0.01400, 0.01216, 0.02042, 0.63093), vec4(0.01407, 0.01198, 0.02105, 0.63258), vec4(0.01415, 0.01202, 0.01919, 0.63414), vec4(0.01400, 0.01226, 0.01819, 0.63563), vec4(0.01399, 0.01289, 0.01937, 0.63704), vec4(0.01412, 0.01332, 0.01887, 0.63837), vec4(0.01411, 0.01365, 0.01783, 0.63963), vec4(0.01399, 0.01339, 0.01943, 0.64082), vec4(0.01400, 0.01377, 0.02022, 0.64194), vec4(0.01387, 0.01394, 0.01899, 0.64299), vec4(0.01369, 0.01316, 0.01885, 0.64397), vec4(0.01380, 0.01365, 0.01963, 0.64489), vec4(0.01403, 0.01384, 0.01961, 0.64575), vec4(0.01399, 0.01368, 0.01952, 0.64655), vec4(0.01384, 0.01326, 0.01983, 0.64730), vec4(0.01396, 0.01257, 0.02006, 0.64799), vec4(0.01393, 0.01174, 0.02014, 0.64862), vec4(0.01381, 0.01151, 0.02025, 0.64920), vec4(0.01386, 0.01187, 0.02034, 0.64974), vec4(0.01415, 0.01235, 0.02011, 0.65023), vec4(0.01415, 0.01251, 0.01983, 0.65067), vec4(0.01432, 0.01202, 0.01976, 0.65107), vec4(0.01461, 0.01259, 0.01992, 0.65143), vec4(0.01484, 0.01224, 0.02043, 0.65175), vec4(0.01482, 0.01164, 0.02026, 0.65204), vec4(0.01504, 0.01156, 0.01948, 0.65229), vec4(0.01519, 0.01178, 0.01925, 0.65251), vec4(0.01517, 0.01177, 0.01949, 0.65269), vec4(0.01517, 0.01154, 0.02029, 0.65285), vec4(0.01518, 0.01181, 0.02089, 0.65299), vec4(0.01513, 0.01249, 0.02079, 0.65310), vec4(0.01499, 0.01235, 0.02059, 0.65319), vec4(0.01473, 0.01181, 0.02036, 0.65325), vec4(0.01445, 0.01204, 0.02047, 0.65330), vec4(0.01430, 0.01234, 0.02083, 0.65334), vec4(0.01435, 0.01233, 0.02052, 0.65336), vec4(0.01450, 0.01235, 0.02001, 0.65337), vec4(0.01441, 0.01188, 0.02036, 0.65337), vec4(0.01418, 0.01207, 0.02086, 0.65336), vec4(0.01393, 0.01243, 0.02084, 0.65334), vec4(0.01385, 0.01241, 0.02088, 0.65332), vec4(0.01429, 0.01234, 0.02116, 0.65330), vec4(0.01434, 0.01223, 0.02145, 0.65326), vec4(0.01439, 0.01183, 0.02175, 0.65323), vec4(0.01457, 0.01146, 0.02185, 0.65319), vec4(0.01484, 0.01152, 0.02175, 0.65316), vec4(0.01484, 0.01181, 0.02149, 0.65312), vec4(0.01486, 0.01235, 0.02109, 0.65308), vec4(0.01476, 0.01216, 0.02098, 0.65305), vec4(0.01449, 0.01216, 0.02103, 0.65301), vec4(0.01434, 0.01199, 0.02073, 0.65299), vec4(0.01444, 0.01249, 0.02035, 0.65296), vec4(0.01446, 0.01212, 0.02037, 0.65294), vec4(0.01430, 0.01160, 0.02051, 0.65293), vec4(0.01417, 0.01150, 0.02057, 0.65293), vec4(0.01414, 0.01136, 0.02074, 0.65294), vec4(0.01436, 0.01157, 0.02114, 0.65295), vec4(0.01447, 0.01157, 0.02146, 0.65298), vec4(0.01434, 0.01149, 0.02166, 0.65302), vec4(0.01449, 0.01151, 0.02154, 0.65307), vec4(0.01447, 0.01140, 0.02114, 0.65314), vec4(0.01471, 0.01130, 0.02085, 0.65322), vec4(0.01503, 0.01147, 0.02060, 0.65331), vec4(0.01499, 0.01203, 0.02000, 0.65343), vec4(0.01527, 0.01241, 0.01935, 0.65356), vec4(0.01522, 0.01215, 0.01936, 0.65371), vec4(0.01497, 0.01194, 0.01951, 0.65388), vec4(0.01487, 0.01222, 0.01958, 0.65407), vec4(0.01414, 0.01145, 0.01927, 0.65428), vec4(0.01357, 0.01126, 0.01860, 0.65452), vec4(0.01318, 0.01064, 0.01842, 0.65478), vec4(0.01275, 0.01062, 0.01851, 0.65507), vec4(0.01233, 0.01035, 0.01874, 0.65538), vec4(0.01282, 0.01057, 0.01886, 0.65571), vec4(0.01284, 0.01056, 0.01884, 0.65607), vec4(0.01283, 0.01056, 0.01883, 0.65643), vec4(0.01283, 0.01056, 0.01883, 0.65679), vec4(0.01283, 0.01056, 0.01883, 0.65715), vec4(0.01283, 0.01056, 0.01883, 0.65751), vec4(0.01283, 0.01056, 0.01883, 0.65787), vec4(0.01283, 0.01056, 0.01883, 0.65823), vec4(0.01283, 0.01056, 0.01883, 0.65859), vec4(0.01283, 0.01056, 0.01883, 0.65895), vec4(0.01283, 0.01056, 0.01883, 0.65931), vec4(0.01283, 0.01056, 0.01883, 0.65967), vec4(0.01283, 0.01056, 0.01883, 0.66003), vec4(0.01283, 0.01056, 0.01883, 0.66039));
const vec4 LAST[98] = vec4[](vec4(0.01404, 0.01225, 0.01917, 0.78058), vec4(0.01404, 0.01225, 0.01917, 0.78125), vec4(0.01404, 0.01225, 0.01917, 0.78191), vec4(0.01404, 0.01225, 0.01917, 0.78257), vec4(0.01404, 0.01225, 0.01917, 0.78323), vec4(0.01404, 0.01225, 0.01917, 0.78389), vec4(0.01404, 0.01225, 0.01917, 0.78455), vec4(0.01404, 0.01225, 0.01917, 0.78521), vec4(0.01404, 0.01225, 0.01917, 0.78587), vec4(0.01404, 0.01225, 0.01917, 0.78654), vec4(0.01404, 0.01225, 0.01917, 0.78734), vec4(0.01404, 0.01226, 0.01905, 0.78861), vec4(0.01402, 0.01218, 0.01930, 0.78981), vec4(0.01403, 0.01198, 0.02069, 0.79094), vec4(0.01417, 0.01201, 0.02087, 0.79201), vec4(0.01403, 0.01221, 0.01854, 0.79301), vec4(0.01398, 0.01282, 0.01853, 0.79395), vec4(0.01407, 0.01326, 0.01950, 0.79483), vec4(0.01415, 0.01360, 0.01835, 0.79565), vec4(0.01400, 0.01348, 0.01814, 0.79642), vec4(0.01401, 0.01356, 0.01990, 0.79713), vec4(0.01390, 0.01413, 0.02000, 0.79779), vec4(0.01373, 0.01318, 0.01870, 0.79841), vec4(0.01373, 0.01356, 0.01910, 0.79898), vec4(0.01401, 0.01382, 0.01969, 0.79951), vec4(0.01401, 0.01375, 0.01955, 0.79999), vec4(0.01387, 0.01336, 0.01958, 0.80044), vec4(0.01392, 0.01269, 0.01991, 0.80085), vec4(0.01397, 0.01176, 0.02008, 0.80123), vec4(0.01382, 0.01150, 0.02015, 0.80157), vec4(0.01382, 0.01185, 0.02028, 0.80188), vec4(0.01409, 0.01232, 0.02033, 0.80217), vec4(0.01417, 0.01251, 0.02004, 0.80243), vec4(0.01424, 0.01204, 0.01980, 0.80266), vec4(0.01453, 0.01251, 0.01977, 0.80288), vec4(0.01480, 0.01232, 0.02002, 0.80308), vec4(0.01483, 0.01166, 0.02049, 0.80326), vec4(0.01494, 0.01155, 0.02010, 0.80342), vec4(0.01518, 0.01177, 0.01934, 0.80358), vec4(0.01517, 0.01178, 0.01928, 0.80372), vec4(0.01517, 0.01155, 0.01963, 0.80386), vec4(0.01517, 0.01177, 0.02046, 0.80399), vec4(0.01516, 0.01245, 0.02090, 0.80412), vec4(0.01505, 0.01241, 0.02076, 0.80425), vec4(0.01482, 0.01181, 0.02055, 0.80438), vec4(0.01454, 0.01202, 0.02034, 0.80451), vec4(0.01432, 0.01233, 0.02054, 0.80465), vec4(0.01433, 0.01233, 0.02084, 0.80480), vec4(0.01447, 0.01237, 0.02040, 0.80496), vec4(0.01445, 0.01191, 0.02001, 0.80513), vec4(0.01425, 0.01203, 0.02048, 0.80530), vec4(0.01398, 0.01240, 0.02087, 0.80548), vec4(0.01382, 0.01244, 0.02083, 0.80565), vec4(0.01418, 0.01234, 0.02091, 0.80581), vec4(0.01436, 0.01225, 0.02119, 0.80597), vec4(0.01436, 0.01186, 0.02148, 0.80611), vec4(0.01450, 0.01146, 0.02177, 0.80624), vec4(0.01478, 0.01152, 0.02185, 0.80634), vec4(0.01485, 0.01177, 0.02174, 0.80642), vec4(0.01484, 0.01235, 0.02145, 0.80647), vec4(0.01482, 0.01216, 0.02105, 0.80649), vec4(0.01455, 0.01217, 0.02099, 0.80648), vec4(0.01437, 0.01199, 0.02101, 0.80643), vec4(0.01439, 0.01245, 0.02065, 0.80633), vec4(0.01449, 0.01217, 0.02032, 0.80619), vec4(0.01434, 0.01162, 0.02040, 0.80600), vec4(0.01420, 0.01149, 0.02052, 0.80575), vec4(0.01414, 0.01136, 0.02058, 0.80545), vec4(0.01427, 0.01156, 0.02080, 0.80508), vec4(0.01450, 0.01158, 0.02119, 0.80463), vec4(0.01434, 0.01149, 0.02148, 0.80410), vec4(0.01444, 0.01151, 0.02167, 0.80347), vec4(0.01449, 0.01141, 0.02151, 0.80273), vec4(0.01458, 0.01130, 0.02109, 0.80189), vec4(0.01499, 0.01147, 0.02082, 0.80092), vec4(0.01499, 0.01198, 0.02053, 0.79981), vec4(0.01516, 0.01241, 0.01981, 0.79857), vec4(0.01531, 0.01220, 0.01929, 0.79718), vec4(0.01502, 0.01191, 0.01942, 0.79562), vec4(0.01494, 0.01227, 0.01954, 0.79390), vec4(0.01438, 0.01145, 0.01956, 0.79200), vec4(0.01365, 0.01127, 0.01906, 0.78992), vec4(0.01326, 0.01063, 0.01847, 0.78763), vec4(0.01282, 0.01059, 0.01844, 0.78515), vec4(0.01234, 0.01037, 0.01858, 0.78244), vec4(0.01276, 0.01057, 0.01880, 0.77958), vec4(0.01285, 0.01056, 0.01886, 0.77670), vec4(0.01283, 0.01056, 0.01883, 0.77383), vec4(0.01283, 0.01056, 0.01883, 0.77096), vec4(0.01283, 0.01056, 0.01883, 0.76808), vec4(0.01283, 0.01056, 0.01883, 0.76521), vec4(0.01283, 0.01056, 0.01883, 0.76233), vec4(0.01283, 0.01056, 0.01883, 0.75946), vec4(0.01283, 0.01056, 0.01883, 0.75659), vec4(0.01283, 0.01056, 0.01883, 0.75371), vec4(0.01283, 0.01056, 0.01883, 0.75084), vec4(0.01283, 0.01056, 0.01883, 0.74797), vec4(0.01283, 0.01056, 0.01883, 0.74509));
/** What the tables say about this place; more: how the inner edge and the thickness change along the ring. */
void ribs(float S, out vec4 next, out vec4 last, out vec2 more) {
  float k = clamp((S + 0.08) * 88.88889, 0.0, 96.999);
  int i = int(k);
  vec4 n0 = NEXT[i], n1 = NEXT[i + 1], l0 = LAST[i], l1 = LAST[i + 1];
  next = mix(n0, n1, fract(k));
  last = mix(l0, l1, fract(k));
  more = vec2(n1.w - n0.w, l1.w - l0.w - n1.w + n0.w) * 88.88889;
}
/** The body slides along the ring into the jaws. Scale lies upon scale, so the two pictures a scale apart pass into each other unseen. S: 0 behind the head, 0.886 at the lips; from: the same, but the head has moved. */
vec4 body(float S, float from, float D, float t, out vec3 fiery) {
  bool far = S < -0.03; // the neck is painted no farther: take the same scales four places on
  vec4 next = vec4(0.01404, 0.01225, 0.01915, 0.0), last = next;
  vec2 more = vec2(0.07982, -0.02104), edge = vec2(0.62640 + 0.07982 * S, 0.78529 + 0.05877 * S);
  if (!far) {
    ribs(S, next, last, more);
    edge = vec2(next.w, last.w);
  }
  float V = (D - edge.x) / (edge.y - edge.x), spine = 0.86;
  fiery = vec3(0.0);
  if (V < -0.12 || V > 1.85) return vec4(0.0);
  // The lips press the spines down, behind the head they rise again
  float up = smoothstep(0.878, 0.80, from) * smoothstep(0.018, 0.075, from), low_ = mix(0.2, 1.0, up);
  if (V > spine) V = spine + (V - spine) / low_;
  int row = V < 0.245 ? 0 : V < spine ? 1 : 2;
  if (far) {
    S += row == 0 ? 0.05617 : row == 1 ? 0.04900 : 0.07651 - 0.0026 * S;
    next.w = 0.62640 + 0.07982 * S;
    last.w = 0.78529 + 0.05877 * S;
  }
  float inner = next.w, thick = last.w - inner;
  float count = row == 0 ? 21.0 : row == 1 ? 25.0 : 15.0, late = 0.5 * sin(TAU * 3.0 * S) * smoothstep(0.06, 0.14, from) * smoothstep(0.84, 0.76, from), slope = more.x, wide = more.y;
  vec2 step_ = row == 0 ? vec2(last.x, next.x) : row == 1 ? vec2(last.y, next.y) : vec2(last.z, next.z);
  float u = fract(count * (floor(8.0 * t - 0.2) + pulled(bite(t))) / 8.0 + late), w = smoothstep(0.3, 0.7, u);
  float blur = row == 2 ? -0.7 * log2(low_) : 0.0;
  vec4 sum = vec4(0.0);
  for (int n = 0; n < 2; n++) {
    float part = n == 0 ? 1.0 - w : w, go = late - u + float(n);
    if (part <= 0.0) continue;
    float to = go * (go < 0.0 ? step_.x : step_.y);
    float r = inner + V * thick + to * (slope + V * wide), a = TAU * (S + to - 0.3056);
    vec2 v = r * vec2(cos(a), sin(a));
    sum += part * at_(ringArt, v, blur);
    fiery += part * at_(ringMap, v, blur).rgb;
  }
  float solid = row == 2 ? mix(sum.a, smoothstep(0.2, 0.8, sum.a), 4.0 * w * (1.0 - w)) : sum.a;
  return vec4(plain(sum) * solid, solid);
}
const vec2 HINGE = vec2(-0.437, -0.519), AWAY = vec2(0.444727, 0.574805); // where the head is kept in the picture: in the empty middle
const float LID = 0.809473;
vec4 band(vec2 q, float D, float th, float t, float e, out vec4 glow) {
  float s = stirred(t), ahead = reach(t), place = fract(th + 0.3056 + 0.045) - 0.045, S = fract(th + ahead + 0.3056 + 0.045) - 0.045, along = clamp(S / 0.886, 0.0, 1.0), deep_ = smoothstep(0.878, 0.935, S) * smoothstep(0.985, 0.95, S);
  if (S < 0.4 && place > 0.6) place -= 1.0; // the neck goes on under the ear
  // The sides rise and fall; what is swallowed runs down the neck as a lump
  float u = bite(t), after = fract(u - 0.34), gulp = smoothstep(0.84, 1.0, u) + 1.0 - smoothstep(0.1, 0.17, u), lump = exp(-pow((along - 0.24 * after) / 0.035, 2.0)) * smoothstep(1.0, 0.6, after);
  float swell = 1.0 + 0.05 * smoothstep(0.03, 0.12, S) * smoothstep(0.87, 0.75, S) * sin(TAU * (8.0 * t - 1.3 * along)) + 0.1 * lump * smoothstep(0.02, 0.06, S);
  float hot = mix(heat(along, t, s), heat(0.0, t, s), deep_), fires = mix(blaze(along, s), blaze(0.0, s), deep_);
  glow = vec4(toned(vec3(1.0, 0.42, 0.12)), 1.0) * exp(-max(max(D - 0.78, INNER - D), 0.0) / 0.05) * (0.1 * hot + 0.42 * fires);
  vec4 sum = vec4(0.0);
  if (D < 0.5) return sum;
  // The throat behind the tail
  float roof = mix(0.795, 0.74, smoothstep(0.886, 0.9, S)), maw = smoothstep(0.882, 0.894, S) * smoothstep(0.955, 0.945, S) * smoothstep(0.605, 0.62, D) * smoothstep(roof, roof - 0.012, D);
  if (maw > 0.0) sum = vec4(mix(vec3(0.055, 0.03, 0.025), toned(vec3(1.0, 0.45, 0.1)) * (0.55 + 0.45 * smoothstep(0.89, 0.94, S)), fires), 1.0) * maw;
  // The head: it nods, and the lower jaw works
  float nod = 0.008 * sin(TAU * 8.0 * t + 0.6) - 0.028 * smoothstep(0.0, 1.6, s) * smoothstep(9.4, 6.8, s);
  vec2 at = turned(q, ahead), arm = at - NECK, v = at + vec2(-arm.y, arm.x) * nod;
  vec4 head = vec4(0.0);
  float shadow = 0.0;
  if (S > 0.84 || S < 0.07) {
    shadow = length(v + AWAY) < 0.47 ? at_(ringArt, v + AWAY - vec2(0.004, 0.014), 3.2).a : 0.0;
    vec2 r = v - HINGE;
    float side = atan(0.707 * (r.x + r.y), 0.707 * (r.y - r.x)), jaw = smoothstep(-0.05, -0.35, side) * smoothstep(-2.6, -1.5, side) * smoothstep(0.0, 0.05, length(r));
    v = HINGE + r + vec2(-r.y, r.x) * jaw * (0.12 * gulp - 0.025);
    if (length(v + AWAY) < 0.47) head = at_(ringArt, v + AWAY, 0.0);
  }
  if (head.a < 0.995) {
    vec3 fiery;
    vec4 made = body(place, S, MIDDLE + (D - MIDDLE) / swell, t, fiery);
    if (made.a > 0.0) {
      vec3 c = polished(plain(made), th, t) * (1.0 - 0.5 * shadow) * (1.0 - 0.72 * deep_ * (1.0 - fires));
      float warm = fiery.r - fiery.b, lit = clamp((hot * 1.6 - 1.0 + smoothstep(0.25, 0.92, warm)) / 0.6, 0.0, 1.0) * smoothstep(0.24, 0.42, warm);
      // First the depths between the scales begin to glow, then the scales themselves catch the light
      vec3 fire = fiery * mix(vec3(0.95, 0.6, 0.42), vec3(1.0), smoothstep(0.15, 0.85, hot));
      fire = mix(fire, toned(fire), smoothstep(0.3, 0.55, warm));
      c = mix(c, fire, lit);
      c = mix(c, toned(mix(vec3(1.0, 0.36, 0.05), vec3(1.0, 0.62, 0.12), deep_)), 0.8 * deep_ * fires); // it melts away in the throat
      sum = over(vec4(clamp(c, 0.0, 1.0), 1.0) * made.a, sum);
    }
  }
  if (head.a > 0.0) {
    vec3 c = plain(head), f = at_(ringMap, v + AWAY, 0.0).rgb;
    float open = awake(s), burn = blaze(0.0, s), heat_ = heat(0.0, t, s);
    vec2 d = v - EYE, w = vec2(dot(d, SLANT), dot(d, vec2(-SLANT.y, SLANT.x)));
    float round_ = length(w / vec2(0.051, 0.037));
    if (round_ < 1.15 && open > 0.0) {
      // The lids part along the painted line, the folds around follow
      float x = w.x / 0.0349, in_ = max(1.0 - x * x, 0.0), seam = -0.0006 + 0.0026 * in_, soft = max(e, 0.0012);
      float top = mix(seam, -0.0185 * in_, open), low = mix(seam, 0.0132 * in_, open);
      float gap = smoothstep(-soft, soft, w.y - top) * smoothstep(-soft, soft, low - w.y) * smoothstep(0.0, 0.05, in_);
      vec3 eye = mix(plain(at_(ringArt, d + LID, 0.0)), f, burn);
      eye *= mix(vec3(1.0), vec3(0.72, 0.36, 0.24), (1.0 - open) * (0.55 + 0.45 * exp(-max(w.y - top, 0.0) / 0.003)));
      c = mix(c, eye, max(gap, smoothstep(0.55, 1.0, open) * smoothstep(1.12, 0.87, round_)));
    }
    float warm = f.r - f.b, socket = smoothstep(1.3, 0.9, round_);
    float lit = clamp((heat_ * 1.6 - 1.0 + smoothstep(0.25, 0.92, warm)) / 0.6, 0.0, 1.0) * smoothstep(0.24, 0.42, warm) * mix(1.0, open, socket);
    vec3 fire = f * mix(vec3(0.95, 0.6, 0.42), vec3(1.0), smoothstep(0.15, 0.85, heat_));
    fire = mix(fire, toned(fire), smoothstep(0.3, 0.55, warm));
    sum = over(vec4(clamp(mix(polished(c, th, t), fire, lit), 0.0, 1.0), 1.0) * head.a, sum);
  }
  return over(smoke(q, t, s), over(sparks(q, t, s, e), sum));
}
#endif
`;
