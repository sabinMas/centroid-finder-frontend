// Unit tests for src/lib/detect/yunet.js: the math around the YuNet face model, on made-up tensors, so no
// model file or ONNX Runtime is needed.

import { expect } from 'chai';
import {
  YUNET_INPUT_SIZE,
  decodeOutputs,
  facesFromOutputs,
  preprocess,
  removeOverlaps,
  toFrameCoordinates,
} from '../../src/lib/detect/yunet.js';

const PLANE = YUNET_INPUT_SIZE * YUNET_INPUT_SIZE;

/** An RGBA frame filled with one color. */
function solidFrame(width, height, [r, g, b]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data.set([r, g, b, 255], i * 4);
  }
  return { data, width, height };
}

/** Model outputs where nothing is a face: scores 0 on all three grids. */
function emptyOutputs() {
  const outputs = {};
  for (const stride of [8, 16, 32]) {
    const cells = (YUNET_INPUT_SIZE / stride) ** 2;
    outputs[`cls_${stride}`] = { data: new Float32Array(cells) };
    outputs[`obj_${stride}`] = { data: new Float32Array(cells) };
    outputs[`bbox_${stride}`] = { data: new Float32Array(cells * 4) };
  }
  return outputs;
}

/** Puts one face into a stride 8 cell: the center is the cell plus (0.5, 0.5), the size 2 x 3 cells' worth. */
function addFace(outputs, { cell, score, stride = 8 }) {
  outputs[`cls_${stride}`].data[cell] = score;
  outputs[`obj_${stride}`].data[cell] = score;
  outputs[`bbox_${stride}`].data.set([0.5, 0.5, Math.log(2), Math.log(3)], cell * 4);
}

describe('yunet preprocess', function () {
  it('puts blue, green and red in separate planes, in that order', function () {
    const { tensor, scale } = preprocess(solidFrame(640, 640, [10, 20, 30]));

    expect(scale).to.equal(1);
    expect(tensor).to.have.length(3 * PLANE);
    expect(tensor[0]).to.equal(30);
    expect(tensor[PLANE]).to.equal(20);
    expect(tensor[2 * PLANE]).to.equal(10);
  });

  it('scales a wide frame to fit and leaves black padding below it', function () {
    const { tensor, scale } = preprocess(solidFrame(320, 160, [200, 100, 50]));

    expect(scale).to.equal(2);
    const insideRow = 100;
    const paddingRow = 400;
    expect(tensor[insideRow * YUNET_INPUT_SIZE + 10]).to.be.closeTo(50, 1e-3);
    expect(tensor[paddingRow * YUNET_INPUT_SIZE + 10]).to.equal(0);
    expect(tensor[2 * PLANE + paddingRow * YUNET_INPUT_SIZE + 10]).to.equal(0);
  });

  it('scales a tall frame to fit and leaves black padding to its right', function () {
    const { tensor, scale } = preprocess(solidFrame(160, 320, [255, 255, 255]));

    expect(scale).to.equal(2);
    expect(tensor[300 * YUNET_INPUT_SIZE + 100]).to.be.closeTo(255, 1e-3);
    expect(tensor[300 * YUNET_INPUT_SIZE + 500]).to.equal(0);
  });

  it('shrinks a large frame', function () {
    const { scale } = preprocess(solidFrame(1280, 720, [0, 0, 0]));

    expect(scale).to.equal(0.5);
  });
});

describe('yunet decodeOutputs', function () {
  it('finds nothing when every score is zero', function () {
    expect(decodeOutputs(emptyOutputs())).to.deep.equal([]);
  });

  it('decodes a face from its cell: the center is the cell plus the offset, the size is e to the log size times the stride', function () {
    const outputs = emptyOutputs();
    // Stride 8 has 80 columns: cell 163 is row 2, column 3.
    addFace(outputs, { cell: 2 * 80 + 3, score: 0.9 });

    const [face] = decodeOutputs(outputs);

    expect(face.score).to.be.closeTo(0.9, 1e-6);
    // center (3.5 * 8, 2.5 * 8) = (28, 20); width 2 * 8 = 16, height 3 * 8 = 24
    expect(face.x).to.be.closeTo(20, 1e-3);
    expect(face.y).to.be.closeTo(8, 1e-3);
    expect(face.width).to.be.closeTo(16, 1e-3);
    expect(face.height).to.be.closeTo(24, 1e-3);
  });

  it('uses each grid\'s own stride', function () {
    const outputs = emptyOutputs();
    // Stride 32 has 20 columns: cell 21 is row 1, column 1; the box is 2 x 3 strides of 32.
    addFace(outputs, { cell: 21, score: 0.8, stride: 32 });

    const [face] = decodeOutputs(outputs);

    expect(face.width).to.be.closeTo(64, 1e-3);
    expect(face.height).to.be.closeTo(96, 1e-3);
    expect(face.x + face.width / 2).to.be.closeTo(1.5 * 32, 1e-3);
  });

  it('drops faces below the score threshold', function () {
    const outputs = emptyOutputs();
    addFace(outputs, { cell: 100, score: 0.5 });

    expect(decodeOutputs(outputs)).to.deep.equal([]);
    expect(decodeOutputs(outputs, 0.4)).to.have.length(1);
  });

  it('is not thrown off by a score a hair above 1 or below 0', function () {
    const outputs = emptyOutputs();
    outputs.cls_8.data[5] = 1.0000001;
    outputs.obj_8.data[5] = 1;
    outputs.cls_8.data[6] = -0.0001;
    outputs.obj_8.data[6] = 1;

    const faces = decodeOutputs(outputs);

    expect(faces).to.have.length(1);
    expect(faces[0].score).to.equal(1);
  });
});

describe('yunet removeOverlaps', function () {
  const box = (x, y, score) => ({ x, y, width: 20, height: 20, score });

  it('keeps the stronger of two boxes on the same face', function () {
    const kept = removeOverlaps([box(10, 10, 0.7), box(11, 10, 0.95)]);

    expect(kept).to.have.length(1);
    expect(kept[0].score).to.equal(0.95);
  });

  it('keeps boxes that do not overlap, strongest first', function () {
    const kept = removeOverlaps([box(0, 0, 0.7), box(100, 100, 0.9)]);

    expect(kept.map((face) => face.score)).to.deep.equal([0.9, 0.7]);
  });

  it('keeps boxes that only touch', function () {
    expect(removeOverlaps([box(0, 0, 0.9), box(20, 0, 0.8)])).to.have.length(2);
  });
});

describe('yunet toFrameCoordinates', function () {
  it('divides by the scale and rounds to whole pixels', function () {
    const faces = toFrameCoordinates([{ x: 100, y: 50, width: 40, height: 60, score: 0.9 }], 2, 640, 360);

    expect(faces).to.deep.equal([{ x: 50, y: 25, width: 20, height: 30, score: 0.9 }]);
  });

  it('keeps boxes inside the frame', function () {
    const faces = toFrameCoordinates([{ x: -10, y: 90, width: 40, height: 60, score: 0.9 }], 1, 100, 120);

    expect(faces).to.deep.equal([{ x: 0, y: 90, width: 30, height: 30, score: 0.9 }]);
  });

  it('drops a box that ends up outside the frame', function () {
    expect(toFrameCoordinates([{ x: 500, y: 500, width: 20, height: 20, score: 0.9 }], 1, 100, 100)).to.deep.equal([]);
  });
});

describe('yunet facesFromOutputs', function () {
  it('decodes, removes duplicates and maps back to the frame', function () {
    const outputs = emptyOutputs();
    // The same face seen by two neighboring cells: the stronger one wins.
    addFace(outputs, { cell: 2 * 80 + 3, score: 0.9 });
    addFace(outputs, { cell: 2 * 80 + 4, score: 0.7 });

    const faces = facesFromOutputs(outputs, 0.5, 1280, 720);

    expect(faces).to.have.length(1);
    expect(faces[0]).to.deep.equal({ x: 40, y: 16, width: 32, height: 48, score: faces[0].score });
    expect(faces[0].score).to.be.closeTo(0.9, 1e-6);
  });
});
