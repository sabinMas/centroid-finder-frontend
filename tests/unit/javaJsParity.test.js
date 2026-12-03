// N-3: the Java processor and the browser's JS port must agree. Mocha runs in plain Node with no
// decoder for video, so tests/fixtures/ball/ holds the four frames the Java app samples from
// processor/sampleInput/ball.mp4 (frame 0, 5, 10 and 15 at 10 fps, so t = 0.00, 0.50, 1.00 and
// 1.50) as PNGs, plus expected.csv, a copy of the backend's processor/sampleInput/ball.expected.csv.
// The JS centroid for each frame must land within 1 px of the CSV row Java produced.

import { expect } from 'chai';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { findLargestCentroid } from '../../src/lib/centroid/index.js';

const FIXTURE_DIR = new URL('../fixtures/ball/', import.meta.url);

// The same arguments the backend end-to-end test passes to the JAR.
const TARGET_COLOR = 'FF0000';
const THRESHOLD = 100;
const MAX_PIXEL_DIFFERENCE = 1;

const PNG_SIGNATURE = '89504e470d0a1a0a';

/**
 * Decodes an 8-bit RGB PNG into canvas-style ImageData. Only filter type 0 ("none") is
 * supported, which is what the fixtures use (`ffmpeg -pred none`), so no PNG library is needed.
 *
 * @param {Buffer} bytes - the PNG file
 * @returns {{ data: Uint8ClampedArray, width: number, height: number }} RGBA pixels, row-major
 * @throws if the file is not an 8-bit RGB, non-interlaced, unfiltered PNG
 */
function decodePng(bytes) {
  if (bytes.subarray(0, 8).toString('hex') !== PNG_SIGNATURE) throw new Error('Not a PNG file');
  let width = 0;
  let height = 0;
  const compressed = [];
  for (let offset = 8; offset < bytes.length; ) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    const body = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      const [bitDepth, colorType, , , interlace] = body.subarray(8, 13);
      if (bitDepth !== 8 || colorType !== 2 || interlace !== 0) {
        throw new Error('Fixture must be an 8-bit RGB, non-interlaced PNG');
      }
    } else if (type === 'IDAT') {
      compressed.push(body);
    }
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(compressed));
  const rowBytes = width * 3;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (rowBytes + 1);
    if (raw[rowStart] !== 0) throw new Error('Fixture must use PNG filter type 0 (ffmpeg -pred none)');
    for (let x = 0; x < width; x++) {
      const source = rowStart + 1 + x * 3;
      const target = (y * width + x) * 4;
      data[target] = raw[source];
      data[target + 1] = raw[source + 1];
      data[target + 2] = raw[source + 2];
      data[target + 3] = 255;
    }
  }
  return { data, width, height };
}

/**
 * Reads the expected CSV the Java app produced.
 *
 * @returns {{ timestamp: string, x: number, y: number }[]} one entry per CSV row
 */
function readExpectedRows() {
  const text = readFileSync(new URL('expected.csv', FIXTURE_DIR), 'utf8');
  return text
    .split('\n')
    .filter(function isNotBlank(line) {
      return line.trim() !== '';
    })
    .map(function parseRow(line) {
      const [timestamp, x, y] = line.trim().split(',');
      return { timestamp, x: Number(x), y: Number(y) };
    });
}

describe('Java and JS color pipelines on ball.mp4', function () {
  const expectedRows = readExpectedRows();

  it('has one fixture frame for every row Java wrote', function () {
    expect(expectedRows).to.have.length(4);
  });

  expectedRows.forEach(function checkRow(row, index) {
    it(`finds the centroid within 1 px of Java's row at t=${row.timestamp}`, function () {
      const frame = decodePng(readFileSync(new URL(`frame-${index + 1}.png`, FIXTURE_DIR)));

      const centroid = findLargestCentroid(frame, TARGET_COLOR, THRESHOLD);

      expect(centroid, 'a centroid was found').to.not.equal(null);
      expect(Math.abs(centroid.x - row.x), 'x difference').to.be.at.most(MAX_PIXEL_DIFFERENCE);
      expect(Math.abs(centroid.y - row.y), 'y difference').to.be.at.most(MAX_PIXEL_DIFFERENCE);
    });
  });

  it('finds nothing for a color that is not in the frames, like Java\'s -1,-1 rows', function () {
    const frame = decodePng(readFileSync(new URL('frame-1.png', FIXTURE_DIR)));

    expect(findLargestCentroid(frame, '00FF00', 50)).to.equal(null);
  });
});
