// Gets the files the in-browser face detector needs into public/, where the dev server and the built app
// serve them. They are too big to commit and the model is a downloaded weight (CLAUDE.md rule 12), so
// every checkout, CI and the Docker build run this once: `npm run setup:ml`.
//
//   public/ort/ort-wasm-simd-threaded.asyncify.{mjs,wasm}   ONNX Runtime Web's runtime (the .wasm is
//                                                       about 29 MB), copied out of node_modules (run
//                                                       npm ci first). This is the variant the
//                                                       onnxruntime-web/webgpu build asks for, with or
//                                                       without WebGPU in the browser.
//   public/models/face_detection_yunet_2023mar.onnx    the YuNet face model (MIT license, 232,589 bytes),
//                                                       downloaded and checked against its SHA-256
//
// Running it again is safe: a file that is already there and correct is left alone.

import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const RUNTIME_FILES = ['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm'];
const MODEL_FILE = 'face_detection_yunet_2023mar.onnx';
const MODEL_URL =
  'https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx';
const MODEL_SHA256 = '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4';

/** @returns {Promise<string | null>} the SHA-256 of a file, or null when it does not exist */
async function sha256Of(path) {
  try {
    return createHash('sha256').update(await readFile(path)).digest('hex');
  } catch {
    return null;
  }
}

async function copyRuntime() {
  for (const file of RUNTIME_FILES) {
    const from = join(root, 'node_modules', 'onnxruntime-web', 'dist', file);
    const to = join(root, 'public', 'ort', file);
    await mkdir(dirname(to), { recursive: true });
    const [wanted, present] = await Promise.all([stat(from).catch(() => null), stat(to).catch(() => null)]);
    if (!wanted) {
      throw new Error(`${from} is missing. Run "npm ci" first.`);
    }
    if (present && present.size === wanted.size) {
      console.log(`ok    ort/${file} (already copied)`);
      continue;
    }
    await copyFile(from, to);
    console.log(`ok    ort/${file}`);
  }
}

async function downloadModel() {
  const to = join(root, 'public', 'models', MODEL_FILE);
  await mkdir(dirname(to), { recursive: true });
  if ((await sha256Of(to)) === MODEL_SHA256) {
    console.log(`ok    models/${MODEL_FILE} (already downloaded)`);
    return;
  }
  const response = await fetch(MODEL_URL);
  if (!response.ok) {
    throw new Error(`Downloading ${MODEL_FILE} failed: HTTP ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  const actual = createHash('sha256').update(bytes).digest('hex');
  if (actual !== MODEL_SHA256) {
    throw new Error(`${MODEL_FILE}: SHA-256 is ${actual}, expected ${MODEL_SHA256}`);
  }
  // Write next to the target and rename, so an interrupted run never leaves a half-written model.
  await writeFile(`${to}.part`, bytes);
  await rename(`${to}.part`, to);
  console.log(`ok    models/${MODEL_FILE}`);
}

try {
  await copyRuntime();
  await downloadModel();
} catch (error) {
  console.error(`error ${error.message}`);
  process.exit(1);
}
