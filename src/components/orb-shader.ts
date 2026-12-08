// Bloop Orb shader, ported from Space UI (https://www.spaceui.one), MIT License, by way of the KEBS
// B2B app's Kais orb (support-dashboard/src/app/shared/ui/orb-bloop.ts). GLSL ES 3.0 on a full-screen triangle.

export const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const FRAG = `#version 300 es
precision highp float;
uniform float uTime, uMic, uListen, uListenAt, uThink, uThinkAt, uSpeak, uSpeakAt, uWcStrength, uWcAnimated, uSphere;
uniform vec4 uAvg, uCum;
uniform vec2 uViewport;
uniform vec3 uMain, uLow, uMid, uHigh;
out vec4 outColor;

const float E = 2.71828182846;
const float PI = 3.141592653589793;
const float MAIN_R = 0.49;

// WGSL's % truncates toward zero; keep that so the noise matches the original.
vec4 tmod(vec4 x, float y) { return x - y * trunc(x / y); }
vec3 tmod(vec3 x, float y) { return x - y * trunc(x / y); }

float scaled(float e0, float e1, float x) { return clamp((x - e0) / (e1 - e0), 0.0, 1.0); }
float spring(float t, float d) { return 1.0 - exp(-E * 2.0 * t) * cos((1.0 - d) * 115.0 * t); }
float fixedSpring(float t, float d) {
  float s = mix(spring(t, d), 1.0, scaled(0.0, 1.0, t));
  return s * (1.0 - t) + t;
}
float silkySmooth(float t, float k) { return atan(k * sin((t - 0.5) * PI)) / atan(k) * 0.5 + 0.5; }
float opSmoothUnion(float d1, float d2, float kIn) {
  float k = max(kIn, 0.000001);
  float h = clamp(0.5 + 0.5 * (d2 - d1) / k, 0.0, 1.0);
  return mix(d2, d1, h) - k * h * (1.0 - h);
}
float sdRoundedBox(vec2 p, vec2 b, float rad) {
  vec2 q = abs(p) - b + rad;
  return min(max(q.x, q.y), 0.0) + length(max(q, vec2(0.0))) - rad;
}
vec4 permute(vec4 x) { return tmod((x * 34.0 + 1.0) * x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
vec3 fade3(vec3 t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

float cnoise(vec3 P) {
  vec3 Pi0 = floor(P);
  vec3 Pi1 = Pi0 + vec3(1.0);
  Pi0 = tmod(Pi0, 289.0);
  Pi1 = tmod(Pi1, 289.0);
  vec3 Pf0 = fract(P);
  vec3 Pf1 = Pf0 - vec3(1.0);
  vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);
  vec4 iy = vec4(Pi0.yy, Pi1.yy);
  vec4 iz0 = vec4(Pi0.z);
  vec4 iz1 = vec4(Pi1.z);
  vec4 ixy = permute(permute(ix) + iy);
  vec4 ixy0 = permute(ixy + iz0);
  vec4 ixy1 = permute(ixy + iz1);
  vec4 gx0 = ixy0 / 7.0;
  vec4 gy0 = fract(floor(gx0) / 7.0) - 0.5;
  gx0 = fract(gx0);
  vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0);
  vec4 sz0 = step(gz0, vec4(0.0));
  gx0 -= sz0 * (step(vec4(0.0), gx0) - 0.5);
  gy0 -= sz0 * (step(vec4(0.0), gy0) - 0.5);
  vec4 gx1 = ixy1 / 7.0;
  vec4 gy1 = fract(floor(gx1) / 7.0) - 0.5;
  gx1 = fract(gx1);
  vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1);
  vec4 sz1 = step(gz1, vec4(0.0));
  gx1 -= sz1 * (step(vec4(0.0), gx1) - 0.5);
  gy1 -= sz1 * (step(vec4(0.0), gy1) - 0.5);
  vec3 g000 = vec3(gx0.x, gy0.x, gz0.x);
  vec3 g100 = vec3(gx0.y, gy0.y, gz0.y);
  vec3 g010 = vec3(gx0.z, gy0.z, gz0.z);
  vec3 g110 = vec3(gx0.w, gy0.w, gz0.w);
  vec3 g001 = vec3(gx1.x, gy1.x, gz1.x);
  vec3 g101 = vec3(gx1.y, gy1.y, gz1.y);
  vec3 g011 = vec3(gx1.z, gy1.z, gz1.z);
  vec3 g111 = vec3(gx1.w, gy1.w, gz1.w);
  vec4 norm0 = taylorInvSqrt(vec4(dot(g000, g000), dot(g010, g010), dot(g100, g100), dot(g110, g110)));
  g000 *= norm0.x; g010 *= norm0.y; g100 *= norm0.z; g110 *= norm0.w;
  vec4 norm1 = taylorInvSqrt(vec4(dot(g001, g001), dot(g011, g011), dot(g101, g101), dot(g111, g111)));
  g001 *= norm1.x; g011 *= norm1.y; g101 *= norm1.z; g111 *= norm1.w;
  float n000 = dot(g000, Pf0);
  float n100 = dot(g100, vec3(Pf1.x, Pf0.yz));
  float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));
  float n110 = dot(g110, vec3(Pf1.xy, Pf0.z));
  float n001 = dot(g001, vec3(Pf0.xy, Pf1.z));
  float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));
  float n011 = dot(g011, vec3(Pf0.x, Pf1.yz));
  float n111 = dot(g111, Pf1);
  vec3 fxyz = fade3(Pf0);
  vec4 nz = mix(vec4(n000, n100, n010, n110), vec4(n001, n101, n011, n111), fxyz.z);
  vec2 nyz = mix(nz.xy, nz.zw, fxyz.y);
  return 2.2 * mix(nyz.x, nyz.y, fxyz.x);
}

float watercolorTex(vec2 uv, float z) {
  float a = cnoise(vec3(uv * 4.0, z));
  float b = cnoise(vec3(uv * 8.0 + vec2(5.2, 1.7), z + 1.1));
  return a * 0.65 + b * 0.35;
}
float texDisp(vec2 uv, float z, float mixT) {
  float r = watercolorTex(uv, z) * 0.5 + 0.5;
  float g = watercolorTex(vec2(uv.x, 1.0 - uv.y), z + 2.3) * 0.5 + 0.5;
  return mix(r - 0.5, g - 0.5, mixT);
}
float hash21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 4.1414))) * 43758.5453); }
float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float res = mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
  return res * res;
}
float fbm(vec2 xIn) {
  vec2 x = xIn;
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
  for (int i = 0; i < 4; i++) {
    v += a * noise2(x);
    x = rot * x * 2.0 + vec2(100.0);
    a *= 0.5;
  }
  return v;
}
vec3 blendLinearBurn(vec3 base, vec3 blend, float opacity) {
  vec3 burned = max(base + blend - vec3(1.0), vec3(0.0));
  return burned * opacity + base * (1.0 - opacity);
}

float idleDist(vec2 st, float time) {
  float midRadius = 0.12;
  float maxRadius = 0.3;
  float t1 = 1.0;
  float gamma = 3.0;
  float omega = PI / 2.0;
  float k = exp(-gamma) * omega;
  float radius;
  if (time <= t1) {
    float tp = time / t1;
    radius = midRadius * (1.0 - exp(-gamma * tp) * cos(omega * tp));
  } else {
    radius = midRadius + (maxRadius - midRadius) * (1.0 - exp(-k * (time - t1)));
  }
  return length(st) - radius;
}
float listenDist(vec2 st, float duration, float time, float mic) {
  float breathing = sin(time) * 0.5 + 0.5;
  float entry = fixedSpring(scaled(0.0, 3.0, duration), 0.9);
  float radius = 0.38 + mic * 0.05 + breathing * 0.03;
  radius *= 1.0 - (1.0 - entry) * 0.25;
  return length(st) - radius;
}
float thinkDist(vec2 st, float duration, float time) {
  float breathing = sin(time) * 0.5 + 0.5;
  float entry = fixedSpring(scaled(0.0, 1.4, duration), 0.9);
  float radius = 0.38 + breathing * 0.03;
  radius *= 1.0 - (1.0 - entry) * 0.25;
  float baseCircle = length(st) - radius;
  float deploy = smoothstep(0.35, 1.1, duration);
  float d = 1000.0;
  float ringRadi = MAIN_R * 0.45 * deploy;
  ringRadi -= (sin(PI * 4.0 + time * 3.0 - silkySmooth(time / 4.0, 2.0) * PI) * 0.5 + 0.5) * MAIN_R * 0.1 * deploy;
  float nodeRadius = mix(radius, MAIN_R * 0.5, deploy);
  for (int i = 0; i < 5; i++) {
    float f = (float(i) + 0.5) / 5.0;
    float a = -f * PI * 2.0 + time / 3.0;
    vec2 pos = vec2(cos(a), sin(a)) * ringRadi;
    d = opSmoothUnion(d, length(st - pos) - nodeRadius, 0.035);
  }
  float cornerDeploy = smoothstep(0.5, 1.1, duration);
  float dotR = 0.06 * cornerDeploy;
  if (dotR > 0.001) {
    for (int i = 0; i < 5; i++) {
      float f = (float(i) + 0.5) / 5.0;
      float dotAngle = f * PI * 2.0;
      float pulse = sin(PI * 4.0 + dotAngle * 2.0 + time * 0.4 * PI) * 0.5 + 0.5;
      float ringR = pulse * dotR * 0.3;
      vec2 dotPos = vec2(-MAIN_R, MAIN_R) * 0.8;
      vec2 dotOffset = vec2(cos(dotAngle + time), sin(dotAngle + time)) * ringR;
      d = opSmoothUnion(d, length(st - dotPos - dotOffset) - dotR * 0.8, 0.01);
    }
  }
  return mix(baseCircle, d, deploy);
}
float speakDist(vec2 st, float duration, float time, vec4 avg) {
  float breathing = sin(time) * 0.5 + 0.5;
  float zoom = fixedSpring(scaled(0.0, 1.15, duration), 0.9);
  float radius = 0.38 + breathing * 0.03;
  radius *= 1.0 - (1.0 - zoom) * 0.25;
  float baseCircle = length(st) - radius;
  float deploy = smoothstep(0.55, 1.25, duration);
  float d = 1000.0;
  float mag[4] = float[4](avg.x, avg.y, avg.z, avg.w);
  for (int i = 0; i < 4; i++) {
    float f = (float(i) + 0.5) / 4.0;
    float w = (1.0 / 4.0) * 0.44;
    float h = w;
    float wave = sin(f * PI * 0.8 + time) * 0.5 + 0.5;
    float barIn = spring(scaled(0.05 + wave * 0.25, 0.85 + wave * 0.2, max(duration - 0.5, 0.0)), 0.98);
    vec2 pos = vec2(f - 0.5, 0.0) * MAIN_R * 1.9;
    pos *= mix(0.15, 1.0, barIn);
    h += mag[i] * (0.1 + (1.0 - abs(f - 0.5) * 2.0) * 0.1);
    h *= barIn;
    d = opSmoothUnion(d, sdRoundedBox(st - pos, vec2(w, max(h, 0.001)), w), 0.2 * (1.0 - clamp(duration, 0.0, 1.0)));
  }
  return mix(baseCircle, d, deploy);
}

vec3 watercolor(vec2 st) {
  float time = uTime * 0.85;
  vec4 cum = uCum;
  vec4 audio = uAvg;
  float amp = clamp(uWcStrength, 0.0, 1.0) * 2.0;
  vec2 uv = st * (1.0 / (2.0 * 0.4)) + 0.5;
  uv.y = 1.0 - uv.y;
  float noiseX = cnoise(vec3(uv + vec2(0.0, 74.8572), (time + cum.x * 0.05) * 0.3));
  float noiseY = cnoise(vec3(uv + vec2(203.91282, 10.0), (time + cum.z * 0.05) * 0.3));
  uv += vec2(noiseX * 2.0, noiseY) * 0.19 * amp;
  float noiseA = cnoise(vec3(uv * 18.0 + vec2(344.91282, 0.0), time * 0.3))
    + cnoise(vec3(uv * 39.6 + vec2(723.937, 0.0), time * 0.4)) * 0.5;
  uv += noiseA * 0.01 * amp;
  uv.y -= 0.09;
  float mixT = (sin(time + cum.w * 2.0) + 1.0) * 0.5;
  float texZ = uWcAnimated > 0.5 ? time * 0.08 : 0.0;
  vec2 textureUv = uv;
  float tex0 = texDisp(textureUv, texZ, mixT) * 0.08 * amp;
  textureUv += vec2(63.861 + cum.x * 0.05, 368.937);
  float tex1 = texDisp(textureUv, texZ, mixT) * 0.08 * amp;
  textureUv += vec2(453.163 - cum.z * 0.1, 1649.808 + cum.y * 0.1);
  float tex3 = texDisp(textureUv, texZ, mixT) * 0.08 * amp;
  uv += vec2(tex0);
  vec2 stn = uv * 1.25;
  vec2 q = vec2(
    fbm(stn * 0.5 + 0.075 * (time + cum.w * 0.175)),
    fbm(stn * 0.5 + 0.075 * (time + cum.x * 0.136))
  );
  vec2 r = vec2(
    fbm(stn + q + vec2(0.3, 9.2) + 0.15 * (time + cum.y * 0.234)),
    fbm(stn + q + vec2(8.3, 0.8) + 0.126 * (time + cum.z * 0.165))
  );
  float f = fbm(stn + r - q);
  float fullFbm = (f + 0.6 * f * f + 0.7 * f + 0.5) * 0.5;
  fullFbm = pow(fullFbm, 0.55);
  vec3 sinOffsets = vec3(cum.x * 0.15, -cum.y * 0.5, cum.z * 1.5);
  vec2 snUv = uv + vec2((fullFbm - 0.5) * 1.2 + tex0, 0.025 + tex0);
  float sn = noise2(snUv * 2.0 + vec2(sin(sinOffsets.x * 0.25), time * 0.5 + sinOffsets.x)) * 2.0;
  float sn2 = smoothstep(sn - 1.8, sn + 1.8, (snUv.y - 0.5) * (5.0 - audio.x * 0.05) + 0.5);
  vec2 snUvBis = uv + vec2((fullFbm - 0.5) * 0.85 + tex1, 0.025 + tex1);
  float snBis = noise2(snUvBis * 4.0 + vec2(sin(sinOffsets.y * 0.15) * 2.4 + 293.0, time + sinOffsets.y * 0.5)) * 2.0;
  float sn2Bis = smoothstep(snBis - (0.9 + audio.y * 0.4), snBis + (0.9 + audio.y * 0.8), (snUvBis.y - 0.6) * (5.0 - audio.y * 0.75) + 0.5);
  vec2 snUvThird = uv + vec2((fullFbm - 0.5) * 1.1 + tex3, tex3);
  float snThird = noise2(snUvThird * 6.0 + vec2(sin(sinOffsets.z * 0.1) * 2.4 + 153.0, time * 1.2 + sinOffsets.z * 0.8)) * 2.0;
  float sn2Third = smoothstep(snThird - 0.7, snThird + 0.7, (snUvThird.y - 0.9) * 6.0 + 0.5);
  sn2 = pow(sn2, 0.8);
  sn2Bis = pow(sn2Bis, 0.9);
  vec3 col = blendLinearBurn(uMain, uLow, 1.0 - sn2);
  col = blendLinearBurn(col, mix(uMain, uMid, 1.0 - sn2Bis), sn2);
  col = mix(col, mix(uMain, uHigh, 1.0 - sn2Third), sn2 * sn2Bis);
  return col;
}

void main() {
  // WebGPU's uv runs top to bottom; flip so shapes sit where the original puts them.
  vec2 uv = gl_FragCoord.xy / uViewport;
  uv.y = 1.0 - uv.y;
  vec2 st = uv - 0.5;
  st.y *= uViewport.y / max(uViewport.x, 1.0);
  float t = uTime;
  float listenDur = max(0.0, t - uListenAt);
  float thinkDur = max(0.0, t - uThinkAt);
  float speakDur = max(0.0, t - uSpeakAt);

  float dist = idleDist(st, t);
  float aMul = sin(PI / 0.7 * t) * 0.3 + 0.7;
  if (uListen > 0.001) {
    dist = mix(dist, listenDist(st, listenDur, t, uMic), uListen);
    aMul = mix(aMul, 1.0, uListen);
  }
  if (uThink > 0.001) {
    dist = mix(dist, thinkDist(st, thinkDur, t), uThink);
    aMul = mix(aMul, 1.0, uThink);
  }
  if (uSpeak > 0.001) {
    dist = mix(dist, speakDist(st, speakDur, t, uAvg), uSpeak);
    aMul = mix(aMul, 1.0, uSpeak);
  }
  float alpha = smoothstep(0.0075, 0.0, dist) * aMul;
  vec3 col = watercolor(st);
  if (uSphere > 0.0) {
    // Light it as a glossy ball: a normal from the shape's edge (flat in the middle, turning at the
    // rim), soft light from the top left, a specular spot, and a deeper rim.
    vec2 g = vec2(dFdx(dist), dFdy(dist));
    float gl = length(g);
    vec2 nxy = gl > 1e-6 ? g / gl : vec2(0.0);
    float rr = 1.0 - clamp(-dist / 0.36, 0.0, 1.0);
    vec3 n = normalize(vec3(nxy * rr, sqrt(max(1.0 - rr * rr, 0.0))));
    vec3 L = normalize(vec3(-0.45, 0.55, 0.75));
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float diff = clamp(dot(n, L), 0.0, 1.0);
    float nh = max(dot(n, H), 0.0);
    vec3 lit = col * (0.7 + 0.42 * diff);
    lit = mix(lit, lit * uLow, pow(rr, 3.0) * 0.35);
    lit += pow(nh, 48.0) * 0.9 + pow(nh, 6.0) * 0.1;
    col = mix(col, min(lit, vec3(1.0)), uSphere);
  }
  outColor = vec4(col * alpha, alpha);
}`;

export const UNIFORMS = ['uSphere', 'uTime', 'uMic', 'uListen', 'uListenAt', 'uThink', 'uThinkAt', 'uSpeak', 'uSpeakAt', 'uWcStrength', 'uWcAnimated', 'uAvg', 'uCum', 'uViewport', 'uMain', 'uLow', 'uMid', 'uHigh'] as const;
