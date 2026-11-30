// Pure helper: converts a binarize() result into a flat RGBA Uint8ClampedArray
// that can be handed to ctx.createImageData / binaryImageData.data.set().
// No browser APIs used — fully testable in plain Node.

/**
 * Converts a binary (0/1) pixel array into a greyscale RGBA byte array.
 * White (255) for pixels whose value is 1, black (0) for 0, fully opaque.
 *
 * @param {number[]} binary   - one entry per pixel, 0 or 1, row-major
 * @param {number}   width    - image width in pixels
 * @param {number}   height   - image height in pixels
 * @returns {Uint8ClampedArray} RGBA bytes, length = width * height * 4
 */
export function makeBinaryImageData(binary, width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < binary.length; i++) {
    const shade = binary[i] === 1 ? 255 : 0;
    const offset = i * 4;
    data[offset] = shade;
    data[offset + 1] = shade;
    data[offset + 2] = shade;
    data[offset + 3] = 255;
  }
  return data;
}
