import { strict as assert } from 'node:assert';
import { describe, it } from 'mocha';
import { pixelToHex, averageHex } from '../../src/hooks/colorSampling.js';

function makeImageData(pixels, width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < pixels.length; i++) {
    const [r, g, b] = pixels[i];
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { data, width, height };
}

describe('pixelToHex', function () {
  it('returns the hex of a single pixel', function () {
    const imageData = makeImageData([[255, 0, 0]], 1, 1);
    assert.equal(pixelToHex(imageData, 0, 0), 'FF0000');
  });

  it('clamps x to image right edge', function () {
    const imageData = makeImageData([[0, 255, 0], [0, 0, 255]], 2, 1);
    assert.equal(pixelToHex(imageData, 99, 0), '0000FF');
  });

  it('clamps y to image bottom edge', function () {
    const imageData = makeImageData([[255, 0, 0], [0, 0, 255]], 1, 2);
    assert.equal(pixelToHex(imageData, 0, 99), '0000FF');
  });

  it('rounds fractional coordinates', function () {
    const imageData = makeImageData([[255, 0, 0], [0, 255, 0]], 2, 1);
    assert.equal(pixelToHex(imageData, 0.6, 0), '00FF00');
  });

  it('pads hex to 6 digits', function () {
    const imageData = makeImageData([[0, 0, 1]], 1, 1);
    assert.equal(pixelToHex(imageData, 0, 0), '000001');
  });
});

describe('averageHex', function () {
  it('averages a 3x3 area', function () {
    // 3×3 grid: 4 black corners + 4 white edges + 1 red center
    // But we only need to check the math — use all-same-color to verify averaging.
    const pixels = Array.from({ length: 9 }, () => [100, 150, 200]);
    const imageData = makeImageData(pixels, 3, 3);
    assert.equal(averageHex(imageData, 1, 1), '6496C8');
  });

  it('stays within boundaries at the top-left corner (radius=1)', function () {
    const pixels = Array.from({ length: 4 }, () => [0, 0, 255]);
    const imageData = makeImageData(pixels, 2, 2);
    // radius=1 around (0,0) → clamps to (0,0)-(1,1), 4 pixels, all blue
    assert.equal(averageHex(imageData, 0, 0, 1), '0000FF');
  });

  it('stays within boundaries at the bottom-right corner', function () {
    const pixels = Array.from({ length: 4 }, () => [255, 255, 0]);
    const imageData = makeImageData(pixels, 2, 2);
    assert.equal(averageHex(imageData, 1, 1, 1), 'FFFF00');
  });

  it('works with a 1x1 image', function () {
    const imageData = makeImageData([[128, 64, 32]], 1, 1);
    assert.equal(averageHex(imageData, 0, 0), '804020');
  });

  it('averages correctly with mixed colors', function () {
    // 1x2: left pixel (0,200,0), right pixel (200,0,0); center at x=0.5 → averages both
    const imageData = makeImageData([[0, 200, 0], [200, 0, 0]], 2, 1);
    const hex = averageHex(imageData, 0, 0, 1);
    // radius=1, center=(0,0), clamps to x=[0,1], y=[0,0] → 2 pixels
    // avg: r=100, g=100, b=0 → 646400
    assert.equal(hex, '646400');
  });
});
