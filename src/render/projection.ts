import type { Face } from '../control/faces';
import type { Settings } from '../control/params';
import type { Gpu, Target } from './gl';
import { MASK_H, MASK_W, unpackMask } from './mask';
import { homography, SQUARE } from './warp';

const PROJECT = `
uniform sampler2D uTex, uMask;
uniform vec3 uH[3];
uniform vec4 uCorners01, uCorners23, uBrush; // brush: xy, radius, 1 = visible
uniform float uDeep, uEdit; // edit: 0 none, 1 faces, 2 mask, 3 corners
float dotAt(vec2 at, float r) { return smoothstep(r, r * 0.8, length((uv - at) * vec2(16.0 / 9.0, 1.0))); }
void main() {
  vec3 h = uH[0] * uv.x + uH[1] * uv.y + uH[2];
  vec2 p = h.xy / h.z;
  vec2 e = smoothstep(vec2(0.0), fwidth(p) + 0.0005, p) * smoothstep(vec2(0.0), fwidth(p) + 0.0005, 1.0 - p);
  float shown = h.z > 0.0 ? e.x * e.y : 0.0;
  vec3 c = texture(uTex, clamp(p, 0.0, 1.0)).rgb;
  // On trees only strong light is visible: greys go black, colours go up.
  float peak = max(c.r, max(c.g, c.b)) + 0.0001;
  c *= mix(1.0, min(smoothstep(0.05, 0.3, peak) * 1.7, 0.96 / peak), uDeep);
  float mask = smoothstep(0.25, 0.75, texture(uMask, uv).r);
  if (uEdit > 1.5 && uEdit < 2.5) c = max(c * 0.6, vec3(0.32)); // paint on an evenly lit wall
  if (uEdit > 2.5) {
    vec2 g = abs(fract(p * vec2(8.0, 4.5)) - 0.5);
    c = mix(c * 0.4, vec3(0.9), smoothstep(0.485, 0.495, max(g.x, g.y)));
  }
  c *= shown * mask;
  if (uEdit > 2.5) c += (dotAt(uCorners01.xy, 0.03) + dotAt(uCorners01.zw, 0.03) + dotAt(uCorners23.xy, 0.03) + dotAt(uCorners23.zw, 0.03)) * vec3(1.0, 0.7, 0.1);
  float ring = abs(length((uv - uBrush.xy) * vec2(16.0 / 9.0, 1.0)) - uBrush.z);
  c = mix(c, vec3(1.0, 0.7, 0.1), smoothstep(0.004, 0.002, ring) * uBrush.w);
  o = vec4(min(c, 0.96), 1.0);
}`;

export type EditMode = 'none' | 'faces' | 'light' | 'dark' | 'corners';
export interface Editing { mode: EditMode; brush: { x: number; y: number; radius: number; visible: boolean }; mask: Uint8Array | null }
export const NOT_EDITING: Editing = { mode: 'none', brush: { x: 0, y: 0, radius: 0.05, visible: false }, mask: null };

/** Fits the finished picture to trees or walls: corners, lit areas, contrast. Runs before the flash limiter. */
export class Projection {
  private mask: Target;
  private shown: string | null = null;
  private table = new Float32Array(MASK_W * MASK_H * 4);

  constructor(private gpu: Gpu) { this.mask = gpu.target(MASK_W, MASK_H); }

  needed(s: Settings, edit: Editing): boolean {
    return edit.mode !== 'none' || s.projector || s.mask !== '' || s.corners.some((c, i) => c[0] !== SQUARE[i]![0] || c[1] !== SQUARE[i]![1]);
  }

  draw(from: Target, to: Target, s: Settings, edit: Editing): void {
    const live = edit.mask;
    if (live || this.shown !== s.mask) {
      const m = live ?? unpackMask(s.mask);
      for (let i = 0; i < MASK_W * MASK_H; i++) this.table[i * 4] = m ? m[i]! / 255 : 1;
      this.gpu.data(this.mask, this.table);
      this.shown = live ? null : s.mask;
    }
    const [a, b, c, d] = s.corners as unknown as [number[], number[], number[], number[]];
    this.gpu.draw(PROJECT, to, {
      uTex: from, uMask: this.mask, uH: homography(s.corners) ?? homography(SQUARE)!,
      uCorners01: [...a, ...b], uCorners23: [...c, ...d],
      uBrush: [edit.brush.x, edit.brush.y, edit.brush.radius, edit.brush.visible ? 1 : 0],
      uDeep: s.projector ? 1 : 0, uEdit: edit.mode === 'none' ? 0 : edit.mode === 'faces' ? 1 : edit.mode === 'corners' ? 3 : 2,
    });
  }
}

/** Screen point to picture point, through the moved corners. */
export function toPicture(s: Settings, x: number, y: number): Pick<Face, 'x' | 'y'> {
  const h = homography(s.corners);
  if (!h) return { x, y };
  const w = h[2]! * x + h[5]! * y + h[8]!;
  return { x: (h[0]! * x + h[3]! * y + h[6]!) / w, y: (h[1]! * x + h[4]! * y + h[7]!) / w };
}
