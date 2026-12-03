// Runs before `npm run build`. Copies the MediaPipe WASM files and downloads the pose model into public/,
// so camera counting works offline inside the app. Never fails the build: the app shows a message instead.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';

const out = 'public/mediapipe';
mkdirSync(out, { recursive: true });
try {
  cpSync('node_modules/@mediapipe/tasks-vision/wasm', `${out}/wasm`, { recursive: true });
} catch (e) {
  console.warn('prepare-camera: could not copy MediaPipe WASM files:', e.message);
}

const model = `${out}/pose_landmarker_lite.task`;
if (!existsSync(model)) {
  const url = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(model, Buffer.from(await res.arrayBuffer()));
    console.log('prepare-camera: downloaded the pose model');
  } catch (e) {
    console.warn(`prepare-camera: pose model not downloaded (${e.message}). Add it at ${model} to enable camera counting.`);
  }
}
