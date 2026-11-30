// Pure helpers for sampling a color from canvas ImageData.

/**
 * Returns the RGB hex string (no '#') for a single pixel.
 * Clamps (x, y) to the image boundary.
 *
 * @param {ImageData} imageData
 * @param {number} x  - pixel column (0-indexed)
 * @param {number} y  - pixel row (0-indexed)
 * @returns {string}  - six upper-case hex characters
 */
export function pixelToHex(imageData, x, y) {
  const px = Math.max(0, Math.min(imageData.width - 1, Math.round(x)));
  const py = Math.max(0, Math.min(imageData.height - 1, Math.round(y)));
  const offset = (py * imageData.width + px) * 4;
  const r = imageData.data[offset];
  const g = imageData.data[offset + 1];
  const b = imageData.data[offset + 2];
  return (r << 16 | g << 8 | b).toString(16).padStart(6, '0').toUpperCase();
}

/**
 * Averages pixels in a (2*radius+1) × (2*radius+1) area around (cx, cy),
 * staying within image boundaries, and returns the hex string.
 *
 * @param {ImageData} imageData
 * @param {number} cx     - center column
 * @param {number} cy     - center row
 * @param {number} radius - half-size of sample window (default 1 → 3×3 area)
 * @returns {string}      - six upper-case hex characters
 */
export function averageHex(imageData, cx, cy, radius = 1) {
  const { width, height, data } = imageData;
  const x0 = Math.max(0, Math.round(cx) - radius);
  const x1 = Math.min(width - 1, Math.round(cx) + radius);
  const y0 = Math.max(0, Math.round(cy) - radius);
  const y1 = Math.min(height - 1, Math.round(cy) + radius);

  let totalR = 0, totalG = 0, totalB = 0, count = 0;
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const offset = (py * width + px) * 4;
      totalR += data[offset];
      totalG += data[offset + 1];
      totalB += data[offset + 2];
      count += 1;
    }
  }

  if (count === 0) return '000000';
  const r = Math.round(totalR / count);
  const g = Math.round(totalG / count);
  const b = Math.round(totalB / count);
  return (r << 16 | g << 8 | b).toString(16).padStart(6, '0').toUpperCase();
}
