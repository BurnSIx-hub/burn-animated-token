/** The fire of Wild Canvas: frames of a gas simulation, coloured by the shader. Loaded once and only when something burns. */

const FRAMES = 120, COLS = 12, ROWS = 10;
const FILES = { fireLines: "lines", fireBody: "body", fireGas: "gas" };

let loading = null;

/** The frames hold numbers, so one channel is enough. */
async function grey(name) {
  const url = foundry.utils.getRoute(`modules/burn-animated-token/assets/fire/${name}.webp`), response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const bitmap = await createImageBitmap(await response.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const { width, height } = bitmap, data = new Uint8Array(width * height), step = 256;
  const context = new OffscreenCanvas(width, step).getContext("2d", { willReadFrequently: true });
  for (let y = 0; y < height; y += step) { // in strips, not to stop the game
    const lines = Math.min(step, height - y);
    context.drawImage(bitmap, 0, y, width, lines, 0, 0, width, lines);
    const pixels = context.getImageData(0, 0, width, lines).data;
    for (let i = 0, at = y * width; i < pixels.length; i += 4, at++) data[at] = pixels[i];
    await new Promise((resolve) => setTimeout(resolve));
  }
  bitmap.close();
  return PIXI.Texture.fromBuffer(data, width, height, {
    format: PIXI.FORMATS.RED, type: PIXI.TYPES.UNSIGNED_BYTE, alphaMode: PIXI.ALPHA_MODES.NO_PREMULTIPLIED_ALPHA,
    scaleMode: PIXI.SCALE_MODES.LINEAR, mipmap: PIXI.MIPMAP_MODES.ON, wrapMode: PIXI.WRAP_MODES.CLAMP
  });
}

/** What the shader has until the frames are here: no fire. */
export const cold = () => Object.fromEntries(Object.keys(FILES).map((key) => [key, PIXI.Texture.EMPTY]));

/** The frames for the shader. After a failure the next call asks for them again. */
export function frames() {
  if (loading) return loading;
  loading = Promise.all(Object.entries(FILES).map(async ([key, name]) => [key, await grey(name)])).then(Object.fromEntries);
  loading.catch(() => { loading = null; });
  return loading;
}

export const GLSL = `
#ifdef FX_FIRE
uniform sampler2D fireLines, fireBody, fireGas;

vec3 heatOf(float h) {
  vec3 c = mix(vec3(0.10, 0.008, 0.0), vec3(0.62, 0.10, 0.008), smoothstep(0.0, 0.20, h));
  c = mix(c, vec3(0.98, 0.34, 0.03), smoothstep(0.14, 0.40, h));
  c = mix(c, vec3(1.0, 0.62, 0.14), smoothstep(0.36, 0.64, h));
  c = mix(c, vec3(1.0, 0.84, 0.42), smoothstep(0.60, 0.84, h));
  return mix(c, vec3(1.0, 0.97, 0.82), smoothstep(0.84, 1.05, h));
}
// The same heat in another colour: dark and thick at the edge, almost white in the middle
vec3 burn(vec3 c, vec3 tone, bool own) {
  if (own) return c;
  float white = c.b, colour = max(c.r - c.b, 0.0), turn_ = clamp((c.g - c.b) / max(colour, 0.001), 0.0, 1.0);
  return white + colour * pow(max(tone, 0.004), vec3(mix(1.5, 0.55, smoothstep(0.1, 0.65, turn_))));
}
float frameOf(sampler2D s, vec2 uv, float k, float texels, float lod) {
  float row = floor(k / ${COLS}.0 + 0.001), edge = 0.5 * exp2(ceil(lod)) / texels;
  return textureLod(s, (vec2(k - row * ${COLS}.0, row) + clamp(uv, edge, 1.0 - edge)) / vec2(${COLS}.0, ${ROWS}.0), lod).r;
}
// One hexagon: a frame turned its own way and started at its own moment, so the repetition is not seen
vec3 hexagon(vec2 q, vec2 i, float k, float lod) {
  vec2 d = q - (i.x * vec2(1.0, 0.0) + i.y * vec2(0.5, 0.8660254));
  vec3 luck = dice(i, 60.0);
  float a = luck.x * 6.2831853, c = cos(a), s = sin(a);
  vec2 uv = 0.5 + vec2(d.x * c - d.y * s, d.x * s + d.y * c) * 0.48;
  float now = mod(k + floor(luck.y * ${FRAMES}.0), ${FRAMES}.0), k0 = floor(now), k1 = mod(k0 + 1.0, ${FRAMES}.0), part = now - k0;
  float fine = max(lod, 0.0), soft = max(lod - 1.0, 0.0), gas = max(lod - 1.4, 0.0);
  return vec3(mix(frameOf(fireLines, uv, k0, 256.0, fine), frameOf(fireLines, uv, k1, 256.0, fine), part),
    mix(frameOf(fireBody, uv, k0, 128.0, soft), frameOf(fireBody, uv, k1, 128.0, soft), part),
    mix(frameOf(fireGas, uv, k0, 96.0, gas), frameOf(fireGas, uv, k1, 96.0, gas), part));
}
vec3 flames(vec2 q, float k, float lod) {
  vec2 s = vec2(q.x - 0.57735027 * q.y, 1.15470054 * q.y), i = floor(s), f = fract(s);
  float z = 1.0 - f.x - f.y;
  vec3 w; vec2 a, b, c;
  if (z > 0.0) { w = vec3(z, f.y, f.x); a = i; b = i + vec2(0.0, 1.0); c = i + vec2(1.0, 0.0); }
  else { w = vec3(-z, 1.0 - f.y, 1.0 - f.x); a = i + vec2(1.0); b = i + vec2(1.0, 0.0); c = i + vec2(0.0, 1.0); }
  w = w * w * w; w /= w.x + w.y + w.z;
  vec3 r = vec3(0.0);
  if (w.x > 0.02) r += w.x * hexagon(q, a, k, lod);
  if (w.y > 0.02) r += w.y * hexagon(q, b, k, lod);
  if (w.z > 0.02) r += w.z * hexagon(q, c, k, lod);
  return r;
}
vec4 cover(vec4 under, vec3 c, float a) { return vec4(c * a, a) + under * (1.0 - a); }

vec4 fire(int n, float m, vec2 p, vec3 tone, float force, float t, float s) {
  const float SPAN = 500.0; // picture units per frame of the simulation
  const float DRAUGHT = 230.0; // on a token the fire is seen from the side, so it is drawn upwards
  bool own = distance(tone, vec3(1.0, 0.4157, 0.0784)) < 0.01;
  float unit = SPAN * s, lod = level + log2(256.0 / unit);
  vec2 c = p / (160.0 * s);
  float fl = 0.82 + 0.22 * grain(c * 0.45 + vec2(1.9, -1.3) * t) + 0.12 * grain(vec2(6.3 * t, c.x * 0.4));
  float fr = smoothstep(0.60, 0.85, grain(c * 0.30 + vec2(0.55, -0.4) * t + 7.0));
  vec2 shake = (vec2(grain(c * 3.4 + vec2(0.0, 1.5 * t)), grain(c * 3.4 + vec2(17.0, 1.7 * t))) - 0.5) * 8.0 * s;
  // On the floor the fire spreads, here it climbs: tongues of different height, torn by the air the more, the higher they are
  vec2 e = p / (100.0 * s), wind = vec2(grain(e * 1.3 + vec2(0.0, 2.1 * t)), grain(e * 1.3 + vec2(31.0, 2.1 * t))) - 0.5;
  wind.x += 0.4 * (grain(e * 3.4 + vec2(7.0, 4.2 * t)) - 0.5);
  vec2 torn = p + wind * 110.0 * s * (0.18 + 0.9 * (1.0 - m));
  float reach = 0.42 + 0.83 * smoothstep(0.2, 0.85, grain(vec2(torn.x / (44.0 * s), 1.5 * t + torn.y / (350.0 * s))));
  float fuel = clamp(1.0 - (1.0 - mask(n, torn)) / reach, 0.0, 1.0) * smoothstep(0.0, 0.14, m);
  if (fuel < 0.006) return vec4(0.0);
  vec3 A = flames((p + shake + vec2(0.0, DRAUGHT * s * t)) * vec2(1.0, 0.52) / (unit * 0.48), 30.0 * t, lod);
  // A second, finer fire fills the gaps of the first: a small area must not go out
  vec3 B = flames((p.yx * vec2(0.6, -1.0) + shake.yx + vec2(DRAUGHT * 0.69 * s * t, 0.0)) / (unit * 0.36) + 5.3, 30.0 * t + 47.0, lod + 0.42);
  A = max(A, B * vec3(0.85, 0.8, 0.9));
  float fa = min(force, 1.0), more = max(force - 1.0, 0.0);
  // The edge is torn by the flames themselves
  float pres = smoothstep(0.72 - 0.54 * A.y - 0.10 * more, 0.92 - 0.42 * A.y, fuel + 0.10 * fr);
  float hot = 0.80 + 0.34 * grain(c * 0.8 + vec2(-0.5, 0.35) * t) + 0.12 * fr;
  float h = A.x * pres * fa * hot * (0.90 + 0.16 * fl) * (1.0 + 0.2 * more);
  float body = min(1.0, A.y * 1.25) * pres * fa, gas = A.z * smoothstep(0.12, 0.80, fuel) * fa;
  float alpha = smoothstep(0.02, 0.60, h), tc = h * mix(0.50, 1.15, smoothstep(0.05, 0.75, body)) + 0.12;
  tc = min(tc, 0.60) + 0.41 * (1.0 - exp(-max(tc - 0.60, 0.0) / 0.44));
  vec4 o = cover(vec4(0.0), burn(vec3(0.50, 0.13, 0.012), tone, own), smoothstep(0.03, 0.7, gas) * 0.36);
  o = cover(o, burn(heatOf(clamp(0.12 + body * 0.40, 0.0, 0.52)), tone, own), smoothstep(0.02, 0.9, body) * 0.64);
  o = cover(o, burn(heatOf(tc), tone, own), alpha * 0.90);
  vec3 light = burn(vec3(1.0, 0.42, 0.08), tone, own) * (0.10 * smoothstep(0.0, 0.85, fuel) * fl * fa + 0.16 * gas * (1.0 - 0.6 * smoothstep(0.02, 0.6, h)) * fl + 0.10 * (body + gas) * (1.0 - 0.6 * alpha));
  vec3 lit = o.rgb + light;
  lit = min(lit, 0.80) + 0.20 * (1.0 - exp(-max(lit - 0.80, 0.0) / 0.28));
  return vec4(lit, o.a);
}
#endif
`;
