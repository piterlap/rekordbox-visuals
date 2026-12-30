import { demoCamera } from '../diag/demo';
import { cleanLabel } from '../diag/report';
import { measureCamera, openCamera } from '../input/camera';
import { btn, el, explain } from './dom';
import { lamp } from './lamps';
import { DEMO, save, session } from './store';

export function cameraView(): HTMLElement {
  const video = el('video', { muted: true, playsInline: true, autoplay: true });
  const pick = el('select', { hidden: true, ariaLabel: 'Kamera' });
  const info = el('p', { ariaLive: 'polite' });
  let stream: MediaStream | null = null;
  let run = 0;

  const start = async (id: string | null) => {
    const mine = ++run;
    stream?.getTracks().forEach((t) => t.stop());
    info.className = '';
    info.textContent = 'Mierzę obraz przez 5 sekund…';
    try {
      const next = DEMO ? demoCamera() : await openCamera(id);
      if (mine !== run) return next.getTracks().forEach((t) => t.stop());
      stream = next;
      video.srcObject = next;
      next.getVideoTracks()[0]!.onended = () => { lamp('camera', false); info.textContent = 'Kamera się rozłączyła.'; };
      await video.play();
      await list(next.getVideoTracks()[0]?.getSettings().deviceId);
      const m = await measureCamera(video, 5);
      if (mine !== run) return;
      session.camera = { ...m, label: cleanLabel(m.label) };
      save();
      lamp('camera', true);
      info.className = 'good';
      info.textContent = `Działa: ${m.width}×${m.height}, ${m.fps} klatek na sekundę.`;
    } catch (e) {
      if (mine !== run) return;
      lamp('camera', false);
      info.className = 'err';
      info.textContent = explain(e, 'kamera');
    }
  };
  const list = async (current?: string) => {
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    pick.replaceChildren(...cams.map((d) => el('option', { value: d.deviceId, textContent: d.label || 'Kamera', selected: d.deviceId === current })));
    pick.hidden = cams.length === 0;
  };
  pick.onchange = () => void start(pick.value);
  navigator.mediaDevices.addEventListener('devicechange', () => { if (stream) void list(pick.value); });

  return el('section', {},
    el('h2', { textContent: 'Kamera' }),
    el('p', { textContent: 'Połóż iPhone’a blisko Maca, zablokowanego i z włączonym Wi-Fi oraz Bluetooth. Włącz kamerę, a potem wybierz iPhone’a z listy.' }),
    video, el('div', { className: 'row' }, btn('Włącz kamerę', () => void start(null), 'main'), pick), info);
}
