import type { Settings } from '../control/params';
import type { Gpu, PingPong, Target } from '../render/gl';

const W = 160;
const H = 90;

const PREPARE = `
uniform sampler2D uVideo;
uniform vec2 uSource;
uniform vec4 uCrop; // left, right, top, bottom
uniform float uAngle, uMirror, uBrightness, uContrast;
void main() {
  vec2 p = uv - 0.5;
  if (uMirror > 0.5) p.x = -p.x;
  p.x *= 16.0 / 9.0;
  float c = cos(uAngle), s = sin(uAngle);
  p = mat2(c, -s, s, c) * p;
  float aspect = uSource.x / uSource.y;
  vec2 turned = abs(s) > 0.5 ? vec2(1.0, 16.0 / 9.0) : vec2(16.0 / 9.0, 1.0);
  p /= max(turned.x / aspect, turned.y); // cover the screen
  p.x /= aspect;
  vec3 col = texture(uVideo, p + 0.5).rgb;
  col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0) * uBrightness;
  vec2 lo = smoothstep(uCrop.xw - 0.02, uCrop.xw + 0.02, uv + step(uCrop.xw, vec2(0.0)));
  vec2 hi = smoothstep(uCrop.yz - 0.02, uCrop.yz + 0.02, 1.0 - uv + step(uCrop.yz, vec2(0.0)));
  o = vec4(min(col, 1.0) * lo.x * lo.y * hi.x * hi.y, 1.0);
}`;

const LUMA = `
uniform sampler2D uTex;
void main() {
  vec2 px = 1.0 / vec2(${W}.0, ${H}.0);
  vec3 c = vec3(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++)
    c += texture(uTex, uv + vec2(x, y) * px * 0.5).rgb;
  o = vec4(c / 9.0, luma(c / 9.0));
}`;

// Lucas-Kanade optical flow. Runs coarse first, then refines at full motion resolution.
const FLOW = `
uniform sampler2D uNow, uBefore, uGuess;
uniform vec2 uSize;
uniform float uLod, uHasGuess;
void main() {
  vec2 px = 1.0 / uSize;
  vec2 guess = uHasGuess * texture(uGuess, uv).xy; // uv per camera frame
  float xx = 0.0, yy = 0.0, xy = 0.0, xt = 0.0, yt = 0.0, diff = 0.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 q = uv + vec2(i, j) * px;
    float r = textureLod(uNow, q + vec2(px.x, 0.0), uLod).a;
    float l = textureLod(uNow, q - vec2(px.x, 0.0), uLod).a;
    float u = textureLod(uNow, q + vec2(0.0, px.y), uLod).a;
    float d = textureLod(uNow, q - vec2(0.0, px.y), uLod).a;
    float gx = (r - l) * 0.5, gy = (u - d) * 0.5;
    float t = textureLod(uNow, q, uLod).a - textureLod(uBefore, q - guess, uLod).a;
    xx += gx * gx; yy += gy * gy; xy += gx * gy; xt += gx * t; yt += gy * t;
    diff += abs(t);
  }
  xx += 0.002; yy += 0.002;
  float det = xx * yy - xy * xy;
  vec2 v = vec2(xy * yt - yy * xt, xy * xt - xx * yt) / det;
  v = clamp(v, -3.0, 3.0) * px;
  o = vec4(guess + v, diff / 25.0, 1.0);
}`;

const COMBINE = `
uniform sampler2D uFlow, uOld, uNow, uBefore, uBackground;
uniform float uDt;
void main() {
  vec4 old = texture(uOld, uv);
  vec4 now = texture(uNow, uv);
  float change = abs(now.a - texture(uBefore, uv).a);
  vec2 flow = texture(uFlow, uv).xy * vec2(16.0 / 9.0, 1.0) / uDt;
  float speed = length(flow);
  flow *= min(1.0, 3.0 / max(speed, 0.001));
  // Sensor noise changes brightness a little everywhere; real motion changes it more.
  float moving = smoothstep(0.025, 0.09, change) * smoothstep(0.03, 0.25, speed);
  vec3 diff = abs(now.rgb - texture(uBackground, uv).rgb);
  float present = max(smoothstep(0.07, 0.22, max(diff.r, max(diff.g, diff.b))), moving);
  float rate = present > old.w ? 0.12 : 0.9;
  o = vec4(mix(old.xy, flow * moving, 0.55),
           mix(old.z, moving, moving > old.z ? 0.7 : 0.25),
           mix(old.w, present, 1.0 - exp(-uDt / rate)));
}`;

// Slow memory of the room without the DJ.
const BACKGROUND = `
uniform sampler2D uOld, uNow, uMotion;
uniform float uDt, uReset;
void main() {
  float still = 1.0 - smoothstep(0.0, 0.2, texture(uMotion, uv).z);
  o = mix(texture(uOld, uv), texture(uNow, uv), max(uReset, still * (1.0 - exp(-uDt / 25.0))));
}`;

const WEIGHT = `
uniform sampler2D uMotion;
void main() {
  vec4 m = texture(uMotion, uv);
  float w = m.w * 0.3 + m.z;
  o = vec4(uv * w, w, 1.0);
}`;
const CENTER = `
uniform sampler2D uOld, uWeight;
uniform float uDt;
void main() {
  vec3 w = textureLod(uWeight, vec2(0.5), 6.0).xyz;
  vec2 old = texture(uOld, vec2(0.5)).xy;
  if (old == vec2(0.0)) old = vec2(0.5);
  float trust = smoothstep(0.003, 0.03, w.z);
  vec2 goal = mix(vec2(0.5), clamp(w.xy / max(w.z, 0.0001), 0.2, 0.8), trust);
  o = vec4(mix(old, goal, 1.0 - exp(-uDt / 0.5)), 0.0, 1.0);
}`;

/** Camera picture -> movement direction, movement strength and a rough mask of the DJ. */
export class Vision {
  readonly camera: Target;
  private video: WebGLTexture;
  private now: Target;
  private before: Target;
  private coarse: Target;
  private fine: Target;
  private result: PingPong;
  private background: PingPong;
  private weight: Target;
  private centerPos: PingPong;
  private fresh = 0; // camera frames since the source changed

  constructor(private gpu: Gpu) {
    const { gl } = gpu;
    this.camera = gpu.target(960, 540, 'byte');
    this.now = gpu.target(W, H, 'half', true);
    this.before = gpu.target(W, H, 'half', true);
    this.coarse = gpu.target(W / 4, 23);
    this.fine = gpu.target(W, H);
    this.result = gpu.pingPong(W, H);
    this.background = gpu.pingPong(W, H);
    this.weight = gpu.target(64, 64, 'half', true);
    this.centerPos = gpu.pingPong(1, 1);
    this.video = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.video);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
  }

  get motion(): Target { return this.result.read; }
  get center(): Target { return this.centerPos.read; }

  sourceChanged(): void { this.fresh = 0; }

  /** Call once per new camera frame. dt = time between camera frames. */
  update(video: HTMLVideoElement, s: Settings, dt: number): void {
    const { gpu } = this;
    const { gl } = gpu;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, this.video);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, video);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gpu.draw(PREPARE, this.camera, {
      uVideo: this.video, uSource: [video.videoWidth, video.videoHeight],
      uCrop: [s.crop.left, s.crop.right, s.crop.top, s.crop.bottom],
      uAngle: (s.rotate * Math.PI) / 180, uMirror: s.mirror ? 1 : 0,
      uBrightness: s.brightness, uContrast: s.contrast,
    });

    [this.now, this.before] = [this.before, this.now];
    gpu.draw(LUMA, this.now, { uTex: this.camera });
    gpu.mipmap(this.now);
    if (this.fresh++ === 0) {
      gpu.draw(BACKGROUND, this.background.write, { uOld: this.background.read, uNow: this.now, uMotion: this.result.read, uDt: dt, uReset: 1 });
      this.background.swap();
      return; // nothing to compare with yet
    }
    gpu.draw(FLOW, this.coarse, { uNow: this.now, uBefore: this.before, uGuess: this.fine, uSize: [W / 4, H / 4], uLod: 2, uHasGuess: 0 });
    gpu.draw(FLOW, this.fine, { uNow: this.now, uBefore: this.before, uGuess: this.coarse, uSize: [W, H], uLod: 0, uHasGuess: 1 });
    gpu.draw(COMBINE, this.result.write, { uFlow: this.fine, uOld: this.result.read, uNow: this.now, uBefore: this.before, uBackground: this.background.read, uDt: dt });
    this.result.swap();
    gpu.draw(BACKGROUND, this.background.write, { uOld: this.background.read, uNow: this.now, uMotion: this.result.read, uDt: dt, uReset: 0 });
    this.background.swap();
    gpu.draw(WEIGHT, this.weight, { uMotion: this.result.read });
    gpu.mipmap(this.weight);
    gpu.draw(CENTER, this.centerPos.write, { uOld: this.centerPos.read, uWeight: this.weight, uDt: dt });
    this.centerPos.swap();
  }

  /** Without a camera the last picture stays, but its movement must not push the fluid forever. */
  still(): void {
    const { gl } = this.gpu;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.result.read.fbo);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  dispose(): void { this.gpu.gl.deleteTexture(this.video); }
}
