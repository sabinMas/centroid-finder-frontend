// Runs the YuNet face model in the browser with ONNX Runtime Web: on the graphics card through WebGPU
// when the browser has it, otherwise on the CPU through WebAssembly. Only detection happens here (where
// faces are, never whose), the same as the Java processor's faces mode. The math around the model is in
// src/lib/detect/yunet.js.
//
// The model file and the ONNX Runtime WebAssembly file are too big to commit, so `npm run setup:ml`
// copies them into public/models/ and public/ort/ (both gitignored).

import { YUNET_INPUT_SIZE, preprocess, facesFromOutputs } from './yunet.js';

/** Where the dev server and the built app serve the model file from (copied by `npm run setup:ml`). */
export const MODEL_URL = '/models/face_detection_yunet_2023mar.onnx';

/** The folder the ONNX Runtime WebAssembly file is served from (copied by `npm run setup:ml`). */
export const RUNTIME_URL = '/ort/';

/** The text shown when the model file cannot be fetched. */
const MODEL_MISSING_MESSAGE =
  'The face model is missing. Run "npm run setup:ml" in the frontend and reload.';

/**
 * @typedef {import('./yunet.js').Face} Face
 * @typedef {{
 *   backend: 'webgpu' | 'wasm',
 *   detect: (imageData: { data: Uint8ClampedArray | Uint8Array, width: number, height: number }) => Promise<Face[]>,
 *   dispose: () => Promise<void>,
 * }} FaceDetector
 */

/**
 * Says whether this browser can use WebGPU (the check is only for the API; the graphics card may still
 * refuse, which createFaceDetector handles by falling back to the CPU).
 *
 * @returns {boolean}
 */
export function hasWebGpu() {
  return typeof navigator !== 'undefined' && Boolean(navigator.gpu);
}

/**
 * Starts the model with a given ONNX Runtime. Taking the runtime and the model bytes as arguments keeps
 * this testable in plain Node, where the tests pass the Node build of onnxruntime-web.
 *
 * @param {object} options
 * @param {any} options.ort the onnxruntime-web module (needs InferenceSession and Tensor)
 * @param {ArrayBuffer | Uint8Array} options.modelBytes the contents of the YuNet .onnx file
 * @param {boolean} [options.useGpu] try WebGPU first (falls back to the CPU if it cannot start)
 * @returns {Promise<FaceDetector>}
 * @throws if the model cannot be loaded by either backend
 */
export async function createFaceDetector({ ort, modelBytes, useGpu = false }) {
  let session = null;
  let backend = 'wasm';
  if (useGpu) {
    try {
      session = await ort.InferenceSession.create(modelBytes, { executionProviders: ['webgpu'] });
      backend = 'webgpu';
    } catch {
      // The browser has WebGPU but the card or driver refused it: use the CPU instead.
      session = null;
    }
  }
  if (!session) {
    session = await ort.InferenceSession.create(modelBytes, { executionProviders: ['wasm'] });
  }

  return {
    backend,
    async detect(imageData) {
      const { tensor, scale } = preprocess(imageData);
      const input = new ort.Tensor('float32', tensor, [1, 3, YUNET_INPUT_SIZE, YUNET_INPUT_SIZE]);
      const outputs = await session.run({ [session.inputNames[0]]: input });
      return facesFromOutputs(outputs, scale, imageData.width, imageData.height);
    },
    async dispose() {
      await session.release();
    },
  };
}

/**
 * Loads ONNX Runtime Web and the model for use in the page. ONNX Runtime is imported only here, so the
 * big library is not downloaded by pages that never use it.
 *
 * @param {object} [options]
 * @param {string} [options.modelUrl] where to fetch the model from
 * @returns {Promise<FaceDetector>}
 * @throws {Error} with a message to show the user when the model file is missing
 */
export async function loadFaceDetector({ modelUrl = MODEL_URL } = {}) {
  const [ort, response] = await Promise.all([import('onnxruntime-web/webgpu'), fetch(modelUrl)]);
  if (!response.ok) {
    throw new Error(MODEL_MISSING_MESSAGE);
  }
  // The WebAssembly file is served from public/ort/ instead of being bundled into the page.
  ort.env.wasm.wasmPaths = RUNTIME_URL;
  const modelBytes = new Uint8Array(await response.arrayBuffer());
  return createFaceDetector({ ort, modelBytes, useGpu: hasWebGpu() });
}
