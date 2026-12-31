import { MAX_CHANGE_PER_S } from './flashLimit';
import type { Gpu, PingPong, Target } from './gl';

// x = relative luminance, y = red. Averaged by mipmaps into 8x4 tiles and the whole screen.
const MEASURE = `
uniform sampler2D uTex;
uniform float uDecode;
void main() {
  vec2 px = 1.0 / vec2(128.0, 64.0);
  vec2 s = vec2(0.0);
  for (int y = 0; y < 3; y++) for (int x = 0; x < 3; x++) {
    vec3 c = texture(uTex, uv + (vec2(x, y) - 1.0) * px / 3.0).rgb;
    if (uDecode > 0.5) c = pow(c, vec3(2.2));
    s += vec2(luma(c), c.r);
  }
  o = vec4(s / 9.0, 0.0, 1.0);
}`;
// Same rule as blendAmount() in flashLimit.ts, for every tile, its neighbours and the whole screen.
const AMOUNT = `
uniform sampler2D uNow, uBefore;
uniform float uAllowed;
float amount(vec2 d) { return min(1.0, uAllowed / max(max(abs(d.x), abs(d.y)), 0.00001)); }
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  float a = amount(textureLod(uNow, vec2(0.5), 7.0).xy - textureLod(uBefore, vec2(0.5), 7.0).xy);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 q = clamp(at + ivec2(x, y), ivec2(0), ivec2(7, 3));
    a = min(a, amount(texelFetch(uNow, q, 4).xy - texelFetch(uBefore, q, 4).xy));
  }
  o = vec4(a);
}`;
const BLEND = `
uniform sampler2D uNow, uBefore, uAmount;
void main() {
  o = vec4(mix(texture(uBefore, uv).rgb, pow(texture(uNow, uv).rgb, vec3(2.2)), texture(uAmount, uv).r), 1.0);
}`;
const SHOW = `
uniform sampler2D uTex;
void main() {
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  o = vec4(pow(texture(uTex, uv).rgb, vec3(1.0 / 2.2)) + n / 255.0, 1.0);
}`;

/** Last step before the screen. No effect or preset can go around it. */
export class FlashLimiter {
  private shown: PingPong;
  private now: Target;
  private before: Target;
  private amount: Target;

  constructor(private gpu: Gpu, width: number, height: number) {
    this.shown = gpu.pingPong(width, height);
    this.now = gpu.target(128, 64, 'half', true);
    this.before = gpu.target(128, 64, 'half', true);
    this.amount = gpu.target(8, 4);
  }

  resize(width: number, height: number): void {
    this.shown = this.gpu.resized(this.shown, width, height);
  }

  /** picture: display-encoded colours. dt: real seconds since the last frame. */
  show(picture: Target, dt: number): void {
    const { gpu, shown } = this;
    gpu.draw(MEASURE, this.now, { uTex: picture, uDecode: 1 });
    gpu.mipmap(this.now);
    gpu.draw(MEASURE, this.before, { uTex: shown.read, uDecode: 0 });
    gpu.mipmap(this.before);
    gpu.draw(AMOUNT, this.amount, { uNow: this.now, uBefore: this.before, uAllowed: MAX_CHANGE_PER_S * dt });
    gpu.draw(BLEND, shown.write, { uNow: picture, uBefore: shown.read, uAmount: this.amount });
    shown.swap();
    gpu.draw(SHOW, null, { uTex: shown.read });
  }

  /** Emergency black: instant. Coming back is gradual because it starts from black. */
  black(): void {
    const { gl } = this.gpu;
    gl.clearColor(0, 0, 0, 1);
    for (const fbo of [this.shown.read.fbo, null]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }
}
