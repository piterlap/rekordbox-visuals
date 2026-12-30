import { facesFor, moveFace, nearestFace } from '../control/faces';
import type { Settings } from '../control/params';
import { emptyMask, isWhole, packMask, paint, unpackMask } from '../render/mask';
import { NOT_EDITING, toPicture, type EditMode, type Editing } from '../render/projection';
import { homography } from '../render/warp';

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Mouse or finger on the picture: moves faces, paints the lit area, pulls the corners. */
export class Editor {
  state: Editing = { ...NOT_EDITING, brush: { ...NOT_EDITING.brush } };
  private held = -1; // corner or face being dragged
  private down = false;
  private last: [number, number] | null = null; // previous point of the stroke

  constructor(private canvas: HTMLCanvasElement, private get: () => Settings, private set: (s: Settings) => void) {
    canvas.addEventListener('pointerdown', (e) => this.start(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    for (const type of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(type, () => this.end());
    canvas.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
  }

  setMode(mode: EditMode): void {
    this.end();
    this.state.mode = mode;
    const painting = mode === 'light' || mode === 'dark';
    this.state.mask = painting ? unpackMask(this.get().mask) ?? emptyMask() : null;
    this.state.brush.visible = false;
    this.canvas.style.cursor = mode === 'none' ? '' : painting ? 'none' : 'move';
    this.canvas.style.touchAction = mode === 'none' ? '' : 'none';
  }
  setBrush(radius: number): void { this.state.brush.radius = radius; }

  /** Picture keeps 16:9 inside the window, so black bars are left out. */
  private point(e: PointerEvent | WheelEvent): [number, number] {
    const box = this.canvas.getBoundingClientRect();
    const scale = Math.min(box.width / 16, box.height / 9);
    const [w, h] = [scale * 16, scale * 9];
    return [clamp((e.clientX - box.left - (box.width - w) / 2) / w), clamp(1 - (e.clientY - box.top - (box.height - h) / 2) / h)];
  }

  private start(e: PointerEvent): void {
    if (this.state.mode === 'none') return;
    e.preventDefault();
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
    this.down = true;
    const [x, y] = this.point(e);
    const s = this.get();
    if (this.state.mode === 'corners')
      this.held = s.corners.reduce((best, c, i) => (Math.hypot(c[0] - x, c[1] - y) < Math.hypot(s.corners[best]![0] - x, s.corners[best]![1] - y) ? i : best), 0);
    if (this.state.mode === 'faces') {
      const p = toPicture(s, x, y);
      this.held = nearestFace(facesFor(s.faces, s.params['god-count']!), p.x, p.y);
    }
    this.move(e);
  }

  private move(e: PointerEvent): void {
    const { mode, mask, brush } = this.state;
    if (mode === 'none') return;
    const [x, y] = this.point(e);
    const s = this.get();
    if (mask) {
      if (this.down) { // a quick stroke has few points, so the gaps are filled
        const from = this.last ?? [x, y];
        const steps = Math.ceil(Math.hypot(x - from[0], y - from[1]) / (brush.radius * 0.5)) || 1;
        for (let i = 1; i <= steps; i++) paint(mask, from[0] + (x - from[0]) * i / steps, from[1] + (y - from[1]) * i / steps, brush.radius, mode === 'light');
        this.last = [x, y];
      }
      Object.assign(brush, { x, y, visible: true });
    } else if (this.down && mode === 'corners') {
      const corners = s.corners.map((c, i) => (i === this.held ? [x, y] : c)) as Settings['corners'];
      if (homography(corners)) this.set({ ...s, corners });
    } else if (this.down && mode === 'faces') {
      const p = toPicture(s, x, y);
      this.set({ ...s, faces: moveFace(s.faces, s.params['god-count']!, this.held, { x: clamp(p.x), y: clamp(p.y) }) });
    }
  }

  private end(): void {
    if (this.down && this.state.mask) this.set({ ...this.get(), mask: isWhole(this.state.mask) ? '' : packMask(this.state.mask) });
    this.down = false;
    this.last = null;
    this.held = -1;
  }

  private wheel(e: WheelEvent): void {
    const { mode, mask, brush } = this.state;
    if (mode === 'none') return;
    e.preventDefault();
    const k = Math.exp(-e.deltaY * 0.001);
    if (mask) brush.radius = Math.min(0.4, Math.max(0.01, brush.radius * k));
    if (mode !== 'faces') return;
    const s = this.get();
    const p = toPicture(s, ...this.point(e));
    const all = facesFor(s.faces, s.params['god-count']!);
    const i = nearestFace(all, p.x, p.y);
    this.set({ ...s, faces: moveFace(s.faces, all.length, i, { size: Math.min(0.8, Math.max(0.08, all[i]!.size * k)) }) });
  }
}
