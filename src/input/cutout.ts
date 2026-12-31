export interface Mask { data: Uint8Array; width: number; height: number }
export interface CutoutState { on: boolean; ready: boolean; problem: string; ms: number }
const PER_SECOND = 15;
/** Pause between masks in ms: finding a person takes at most a third of one processor core. */
export const restFor = (cost: number) => Math.max(1000 / PER_SECOND, cost * 3);

/** Separates the DJ from the room, on this computer only. Everything keeps working without it. */
export class Cutout {
  state: CutoutState = { on: false, ready: false, problem: '', ms: 0 };
  /** The newest mask, taken once. */
  private fresh: Mask | null = null;
  private worker: Worker | null = null;
  private busy = false;
  private last = 0;

  set(on: boolean): void {
    if (on === this.state.on) return;
    this.worker?.terminate();
    this.worker = this.fresh = null;
    this.busy = false;
    this.state = { on, ready: false, problem: '', ms: 0 };
    if (!on) return;
    if (location.protocol === 'file:') { this.fail('Wycięcie z tła działa tylko na stronie otwartej z adresu internetowego, nie z pliku na dysku.'); return; }
    try {
      const w = (this.worker = new Worker(new URL('cutout/worker.js', document.baseURI)));
      w.onerror = () => this.fail('Nie udało się wczytać wycięcia z tła. Sprawdź internet i włącz je jeszcze raz.');
      w.onmessage = ({ data }) => {
        if (data.type === 'ready') this.state.ready = true;
        else if (data.type === 'failed') this.fail(`Wycięcie z tła nie działa: ${data.reason}`);
        else {
          this.busy = false;
          this.fresh = data;
          this.state.ms = this.state.ms ? this.state.ms * 0.9 + data.ms * 0.1 : data.ms;
        }
      };
    } catch { this.fail('Ta przeglądarka nie pozwala na wycięcie z tła.'); }
  }

  /** Call for every new camera frame. */
  offer(video: HTMLVideoElement, now: number): void {
    if (!this.state.ready || this.busy || now - this.last < restFor(this.state.ms)) return;
    this.busy = true;
    this.last = now;
    const w = this.worker;
    createImageBitmap(video, { resizeWidth: 256, resizeHeight: 144 }).then((picture) => {
      if (w && w === this.worker) w.postMessage({ picture, time: Math.round(now) }, [picture]);
      else picture.close();
    }, () => { this.busy = false; });
  }

  take(): Mask | null { const m = this.fresh; this.fresh = null; return m; }

  private fail(problem: string): void {
    this.worker?.terminate();
    this.worker = null;
    this.state = { ...this.state, ready: false, problem };
  }
}
