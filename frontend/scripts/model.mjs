import { mkdir, writeFile } from 'node:fs/promises';
const url = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const result = await fetch(url, {signal: AbortSignal.timeout(45000)});
if (!result.ok) throw new Error(`Model download returned HTTP ${result.status}`);
const model = new Uint8Array(await result.arrayBuffer());
// MediaPipe .task bundles are ZIP archives with a leading two-byte alignment pad.
if (model.length < 1000000 || ![0, 2].some(i => model[i] === 80 && model[i+1] === 75)) {
  throw new Error('The download is not a MediaPipe model bundle');
}
const directory = new URL('../public/models/', import.meta.url);
await mkdir(directory, {recursive: true});
await writeFile(new URL('pose_landmarker_lite.task', directory), model);
console.log('Installed the official Pose Landmarker Lite model.');
