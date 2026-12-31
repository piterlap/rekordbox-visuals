import { Health, type HealthPoint } from '../control/health';
import type { OutputState } from '../control/link';
import { btn, el } from './dom';

const SVG = 'http://www.w3.org/2000/svg';
const [W, H] = [600, 90];
const clock = (s: number) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;

/** One measure over time, with a crosshair. */
function lineChart(title: string, unit: string, pick: (p: HealthPoint) => number, minTop: number) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  const add = (name: string, cls: string) => { const n = document.createElementNS(SVG, name); n.setAttribute('class', cls); svg.append(n); return n; };
  const line = add('polyline', 'line');
  const cross = add('line', 'cross-line');
  const head = el('span', { className: 'dim' });
  const top = el('span', { className: 'dim' });
  let points: HealthPoint[] = [];
  const x = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * W : 0);
  const latest = () => { const p = points.at(-1); head.textContent = p ? `teraz ${Math.round(pick(p))} ${unit}` : ''; };
  svg.onpointermove = (e) => {
    if (!points.length) return;
    const b = svg.getBoundingClientRect();
    const i = Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - b.left) / b.width) * (points.length - 1))));
    for (const [k, v] of [['x1', x(i)], ['x2', x(i)], ['y1', 0], ['y2', H]] as const) cross.setAttribute(k, String(v));
    cross.setAttribute('visibility', 'visible');
    head.textContent = `po ${clock(points[i]!.t - points[0]!.t)} godz.: ${Math.round(pick(points[i]!))} ${unit}`;
  };
  svg.onpointerleave = () => { cross.setAttribute('visibility', 'hidden'); latest(); };
  return {
    node: el('div', { className: 'chart' }, el('div', { className: 'chart-head' }, el('b', { textContent: title }), head), top, svg as unknown as HTMLElement),
    show(next: HealthPoint[]) {
      points = next;
      const max = Math.max(minTop, ...points.map(pick)) * 1.05;
      top.textContent = `${Math.round(max)} ${unit}`;
      line.setAttribute('points', points.map((p, i) => `${x(i).toFixed(1)},${(H - (pick(p) / max) * H).toFixed(1)}`).join(' '));
      latest();
    },
  };
}

interface Battery { charging: boolean }

/** Checklist before the set and a record of how smoothly it runs. */
export function partyPanel() {
  const health = new Health();
  const fps = lineChart('Płynność, najgorszy moment', 'kl./s', (p) => p.fps, 60);
  const memory = lineChart('Pamięć programu', 'MB', (p) => p.mb, 50);
  const verdict = el('p', { ariaLive: 'polite' });
  const VERDICTS = {
    short: 'Wykres pojawi się po kilku minutach.', steady: '✓ Działa równo od początku.',
    slower: '! Obraz zwolnił w porównaniu z początkiem. Podłącz zasilacz i sprawdź, czy laptop się nie grzeje.',
    memory: '! Zużycie pamięci rośnie. W przerwie odśwież okno obrazu, ustawienia zostaną.',
  };

  let charging: boolean | null = null;
  const nav = navigator as Navigator & { getBattery?: () => Promise<Battery> };
  const battery = nav.getBattery?.().catch(() => null);
  let bassAt = -1e9;
  const auto: [string, (s: OutputState, now: number) => boolean | null, string][] = [
    ['Kamera działa', (s) => s.camera.ok && s.settings.cameraId !== 'demo', 'Sprawdź kabel albo wybierz kamerę niżej.'],
    ['Kamera widzi mnie wyraźnie', (s) => s.camera.ok && !s.camera.dark, 'Za ciemno. Doświetl siebie.'],
    ['Słychać bas z miksera', (s, now) => s.audio.ok && s.settings.audioId !== 'demo' && now - bassAt < 20_000, 'Puść utwór i sprawdź wejście dźwięku.'],
    ['Tempo złapane', (s) => s.features.sure, 'Puść utwór ze stopą na 10 sekund albo nabij tempo.'],
    ['Kontroler połączony', (s) => s.midi.ports.length > 0, 'Kliknij „Połącz kontroler” w części Mikser.'],
    ['Obraz na pełnym ekranie', (s) => s.fullscreen, 'Kliknij okno obrazu i naciśnij F.'],
    ['Co najmniej 28 klatek na sekundę', (s) => s.fps >= 28, 'Zamknij inne karty i programy.'],
    ['Laptop na zasilaczu', () => charging, 'Podłącz zasilacz.'],
  ];
  const rows = auto.map(([name, test, help]) => {
    const mark = el('b');
    const hint = el('span', { className: 'dim' });
    return { test, help, mark, hint, node: el('li', {}, mark, ' ', name, ' ', hint) };
  });
  const byHand = ['Beat FX w panelu ustawione tak samo jak na kontrolerze', 'Każda gałka i fader ruszone raz', 'Telewizor lub projektor jako drugi ekran, bez klonowania', 'Tryb „Nie przeszkadzać” włączony', 'Automatyczne usypianie Maca wyłączone', 'Kabel kamery przyklejony, kamera na zasilaniu']
    .map((name) => el('label', { className: 'check' }, el('input', { type: 'checkbox' }), name));
  const summary = el('summary');
  const list = el('details', { className: 'more' }, summary, el('p', { className: 'dim', textContent: 'Te punkty sprawdzają się same:' }), el('ul', { className: 'checks' }, ...rows.map((r) => r.node)),
    el('p', { className: 'dim', textContent: 'A te odhacz ręcznie:' }), ...byHand, btn('Wyczyść ręczne', () => { for (const l of byHand) l.querySelector('input')!.checked = false; }));
  const chart = el('details', { className: 'more' }, el('summary', { textContent: 'Płynność i pamięć przez cały set' }), verdict, fps.node, memory.node);
  verdict.textContent = VERDICTS.short;

  let shown = 0;
  return {
    nodes: [list, chart],
    update(s: OutputState) {
      const now = performance.now();
      if (health.add(now / 1000, s.fps, s.memoryMb)) {
        fps.show(health.points);
        memory.show(health.points);
        memory.node.hidden = s.memoryMb === 0; // only Chrome tells
        verdict.textContent = VERDICTS[health.verdict()];
      }
      if (s.features.bass > 0.3) bassAt = now;
      if (now - shown < 500) return;
      shown = now;
      void battery?.then((b) => { charging = b ? b.charging : null; });
      let good = 0, known = 0;
      for (const r of rows) {
        const ok = r.test(s, now);
        if (ok !== null) known++;
        if (ok) good++;
        r.mark.textContent = ok === null ? '?' : ok ? '✓' : '✕';
        r.mark.className = ok === null ? '' : ok ? 'ok' : 'bad';
        r.hint.textContent = ok === null ? 'Sprawdź ręcznie.' : ok ? '' : r.help;
      }
      summary.textContent = `Lista przed setem: ${good} z ${known} gotowe`;
    },
  };
}
