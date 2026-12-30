export interface CameraInfo { label: string; width: number; height: number; fps: number }

/** Phones name a camera by its side: 'front' or 'back'. Anything else is a device id. */
export function cameraConstraints(id: string | null): MediaTrackConstraints {
  const size = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
  if (id === 'front') return { ...size, facingMode: { ideal: 'user' } };
  if (id === 'back') return { ...size, facingMode: { ideal: 'environment' } };
  return id ? { ...size, deviceId: { exact: id } } : size;
}

export function openCamera(id: string | null): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({ video: cameraConstraints(id) });
}

/** Counts frames that really arrive, instead of trusting the declared frame rate. */
export function measureCamera(video: HTMLVideoElement, seconds: number): Promise<CameraInfo> {
  return new Promise((resolve, reject) => {
    let first = 0;
    let last = 0;
    let frames = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (frames < 2) return reject(new Error('Kamera nie przysyła klatek.'));
      const label = (video.srcObject as MediaStream | null)?.getVideoTracks()[0]?.label ?? '';
      resolve({
        label, width: video.videoWidth, height: video.videoHeight,
        fps: Math.round(((frames - 1) / (last - first)) * 10_000) / 10,
      });
    };
    const timer = setTimeout(finish, seconds * 1000 + 500);
    const tick = (now: number) => {
      if (done) return;
      if (!first) first = now;
      last = now;
      frames++;
      if (now - first >= seconds * 1000) finish();
      else video.requestVideoFrameCallback(tick);
    };
    video.requestVideoFrameCallback(tick);
  });
}
