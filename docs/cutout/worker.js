// Finds the person in camera pictures. Runs beside the page, so drawing never waits for it.
self.exports = {};
importScripts('vision_bundle.cjs');
const { FilesetResolver, ImageSegmenter } = self.exports;
let segmenter = null;

const start = async () => {
  const files = await FilesetResolver.forVisionTasks(new URL('.', self.location.href).href.replace(/\/$/, ''));
  segmenter = await ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL('person.tflite', self.location.href).href, delegate: 'CPU' },
    runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false,
  });
  postMessage({ type: 'ready' });
};
start().catch((e) => postMessage({ type: 'failed', reason: String(e && e.message || e) }));

self.onmessage = ({ data: { picture, time } }) => {
  const from = performance.now();
  try {
    segmenter.segmentForVideo(picture, time, (result) => {
      const masks = result.confidenceMasks;
      const mask = masks[masks.length - 1];
      const values = mask.getAsFloat32Array();
      const data = new Uint8Array(values.length);
      for (let i = 0; i < data.length; i++) data[i] = values[i] * 255;
      postMessage({ type: 'mask', data, width: mask.width, height: mask.height, ms: performance.now() - from }, [data.buffer]);
    });
  } catch (e) {
    postMessage({ type: 'failed', reason: String(e && e.message || e) });
  } finally { picture.close(); }
};
