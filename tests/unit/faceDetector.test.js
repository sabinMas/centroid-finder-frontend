// Tests for src/lib/detect/faceDetector.js with the real YuNet model, run through ONNX Runtime's
// WebAssembly build in plain Node. The model is downloaded by `npm run setup:ml` (never committed), so
// these tests skip when it is not there; CI runs the setup first.
//
// No test has a real face in it: the repository does not carry photos of people. What is checked is that
// the model loads, runs on frames of different shapes, and reports nothing for things that are not faces.

import { expect } from 'chai';
import { existsSync, readFileSync } from 'node:fs';
import * as ort from 'onnxruntime-web';
import { createFaceDetector, hasWebGpu } from '../../src/lib/detect/faceDetector.js';

const MODEL_PATH = new URL('../../public/models/face_detection_yunet_2023mar.onnx', import.meta.url);

/** A gray frame of the given size with a lighter square in the middle. */
function frame(width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inSquare = Math.abs(x - width / 2) < width / 8 && Math.abs(y - height / 2) < height / 8;
      data.set(inSquare ? [220, 220, 220, 255] : [60, 60, 60, 255], (y * width + x) * 4);
    }
  }
  return { data, width, height };
}

describe('faceDetector with the real model', function () {
  // The first run starts the WebAssembly runtime, which takes a few seconds.
  this.timeout(60000);

  let modelBytes;
  let detector;

  before(async function loadModel() {
    if (!existsSync(MODEL_PATH)) this.skip();
    ort.env.wasm.numThreads = 1;
    modelBytes = readFileSync(MODEL_PATH);
    detector = await createFaceDetector({ ort, modelBytes });
  });

  after(async function releaseModel() {
    if (detector) await detector.dispose();
  });

  it('uses the CPU when the GPU is not asked for', function () {
    expect(detector.backend).to.equal('wasm');
  });

  it('falls back to the CPU when WebGPU cannot start (Node has none)', async function () {
    const fallback = await createFaceDetector({ ort, modelBytes, useGpu: true });

    expect(fallback.backend).to.equal('wasm');
    await fallback.dispose();
  });

  it('finds no faces in frames of different shapes', async function () {
    expect(await detector.detect(frame(160, 120))).to.deep.equal([]);
    expect(await detector.detect(frame(640, 480))).to.deep.equal([]);
    expect(await detector.detect(frame(720, 1280))).to.deep.equal([]);
  });

  it('can be used again after an earlier frame', async function () {
    await detector.detect(frame(320, 240));

    expect(await detector.detect(frame(320, 240))).to.deep.equal([]);
  });

  it('says there is no WebGPU in Node', function () {
    expect(hasWebGpu()).to.equal(false);
  });
});
