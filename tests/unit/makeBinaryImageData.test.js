import { strict as assert } from 'node:assert';
import { describe, it } from 'mocha';
import { makeBinaryImageData } from '../../src/hooks/makeBinaryImageData.js';

describe('makeBinaryImageData', function () {
  it('returns a Uint8ClampedArray of length width * height * 4', function () {
    const result = makeBinaryImageData([0, 1, 0, 1], 2, 2);
    assert.ok(result instanceof Uint8ClampedArray);
    assert.equal(result.length, 16);
  });

  it('maps 1 to white (255) and 0 to black (0), fully opaque', function () {
    const result = makeBinaryImageData([1, 0], 2, 1);
    // pixel 0 → white
    assert.equal(result[0], 255);
    assert.equal(result[1], 255);
    assert.equal(result[2], 255);
    assert.equal(result[3], 255);
    // pixel 1 → black
    assert.equal(result[4], 0);
    assert.equal(result[5], 0);
    assert.equal(result[6], 0);
    assert.equal(result[7], 255);
  });

  it('returns an empty array for a 0×0 image', function () {
    const result = makeBinaryImageData([], 0, 0);
    assert.equal(result.length, 0);
  });

  it('handles a single white pixel', function () {
    const result = makeBinaryImageData([1], 1, 1);
    assert.deepEqual(Array.from(result), [255, 255, 255, 255]);
  });

  it('handles a single black pixel', function () {
    const result = makeBinaryImageData([0], 1, 1);
    assert.deepEqual(Array.from(result), [0, 0, 0, 255]);
  });
});
