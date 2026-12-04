// The math around the YuNet face model, with no ONNX Runtime in it so it can run (and be tested) anywhere:
// turning a frame into the model's input tensor, and turning the model's twelve output tensors into
// face boxes. It follows OpenCV's FaceDetectorYN (the same model the Java processor runs), so the
// browser preview and the server's faces mode agree. See src/lib/detect/faceDetector.js for the part
// that actually runs the model.

/** The model's input is a fixed square of this many pixels (it was exported at 640 x 640). */
export const YUNET_INPUT_SIZE = 640;

/** The model looks for faces on three grids, one every 8, 16 and 32 pixels of the input. */
const STRIDES = [8, 16, 32];

/** Faces scoring below this are dropped (the Java detector uses the same value). */
export const SCORE_THRESHOLD = 0.6;

/** Two boxes that overlap more than this are the same face; the weaker one is dropped. */
export const NMS_THRESHOLD = 0.3;

/**
 * @typedef {{ x: number, y: number, width: number, height: number, score: number }} Face
 */

/**
 * Turns a frame into the model's input: the frame is scaled to fit inside a 640 x 640 square (keeping
 * its shape) and placed in the top-left corner, the rest stays black. The model wants channels in
 * blue, green, red order, values 0 to 255 (no scaling), laid out channel by channel.
 *
 * @param {{ data: Uint8ClampedArray | Uint8Array, width: number, height: number }} imageData RGBA pixels
 *   of the frame (a canvas ImageData, or anything shaped like one)
 * @returns {{ tensor: Float32Array, scale: number }} the input of length 3 * 640 * 640, and the factor
 *   the frame was scaled by (divide a box by it to get back to frame pixels)
 */
export function preprocess(imageData) {
  const { data, width, height } = imageData;
  const size = YUNET_INPUT_SIZE;
  const scale = size / Math.max(width, height);
  const resizedWidth = Math.max(1, Math.round(width * scale));
  const resizedHeight = Math.max(1, Math.round(height * scale));
  const plane = size * size;
  const tensor = new Float32Array(3 * plane);

  for (let y = 0; y < resizedHeight; y++) {
    // Sample at the center of the output pixel, like a normal bilinear resize.
    const sourceY = Math.min(height - 1, Math.max(0, (y + 0.5) / scale - 0.5));
    const y0 = Math.floor(sourceY);
    const y1 = Math.min(height - 1, y0 + 1);
    const fy = sourceY - y0;
    for (let x = 0; x < resizedWidth; x++) {
      const sourceX = Math.min(width - 1, Math.max(0, (x + 0.5) / scale - 0.5));
      const x0 = Math.floor(sourceX);
      const x1 = Math.min(width - 1, x0 + 1);
      const fx = sourceX - x0;
      const out = y * size + x;
      for (let channel = 0; channel < 3; channel++) {
        // Source is RGBA, the model wants BGR: blue is channel 0 there and offset 2 here.
        const offset = 2 - channel;
        const top = data[(y0 * width + x0) * 4 + offset] * (1 - fx) + data[(y0 * width + x1) * 4 + offset] * fx;
        const bottom = data[(y1 * width + x0) * 4 + offset] * (1 - fx) + data[(y1 * width + x1) * 4 + offset] * fx;
        tensor[channel * plane + out] = top * (1 - fy) + bottom * fy;
      }
    }
  }
  return { tensor, scale };
}

/**
 * Reads the model's outputs and returns every candidate face scoring at least `threshold`, in pixels
 * of the 640 x 640 input. For each grid cell the model gives a class score and an objectness score
 * (both already 0 to 1; the face score is their geometric mean), and a box as an offset from the
 * cell plus the log of its width and height.
 *
 * @param {Record<string, { data: ArrayLike<number> }>} outputs the model's outputs by name (cls_8 ...
 *   cls_32, obj_8 ... obj_32, bbox_8 ... bbox_32)
 * @param {number} [threshold] the lowest face score to keep
 * @returns {Face[]} candidates, in no particular order, before overlap removal
 */
export function decodeOutputs(outputs, threshold = SCORE_THRESHOLD) {
  const faces = [];
  for (const stride of STRIDES) {
    const columns = YUNET_INPUT_SIZE / stride;
    const cells = columns * columns;
    const cls = outputs[`cls_${stride}`].data;
    const obj = outputs[`obj_${stride}`].data;
    const bbox = outputs[`bbox_${stride}`].data;
    for (let cell = 0; cell < cells; cell++) {
      const score = Math.sqrt(clampToUnit(cls[cell]) * clampToUnit(obj[cell]));
      if (score < threshold) continue;
      const column = cell % columns;
      const row = Math.floor(cell / columns);
      const centerX = (column + bbox[cell * 4]) * stride;
      const centerY = (row + bbox[cell * 4 + 1]) * stride;
      const width = Math.exp(bbox[cell * 4 + 2]) * stride;
      const height = Math.exp(bbox[cell * 4 + 3]) * stride;
      faces.push({ x: centerX - width / 2, y: centerY - height / 2, width, height, score });
    }
  }
  return faces;
}

/**
 * Removes boxes that mostly cover a stronger box (non-maximum suppression), strongest first.
 *
 * @param {Face[]} faces candidate faces
 * @param {number} [overlap] boxes overlapping more than this (intersection over union) are duplicates
 * @returns {Face[]} the kept faces, strongest first
 */
export function removeOverlaps(faces, overlap = NMS_THRESHOLD) {
  const sorted = [...faces].sort(function strongestFirst(a, b) { return b.score - a.score; });
  const kept = [];
  for (const face of sorted) {
    const isDuplicate = kept.some(function overlapsKept(other) { return intersectionOverUnion(face, other) > overlap; });
    if (!isDuplicate) kept.push(face);
  }
  return kept;
}

/**
 * Moves faces from the 640 x 640 input back to the frame: divides by the scale, rounds to whole
 * pixels, and keeps each box inside the frame. Boxes that end up empty are dropped.
 *
 * @param {Face[]} faces faces in input pixels
 * @param {number} scale the factor preprocess() scaled the frame by
 * @param {number} frameWidth the frame's width in pixels
 * @param {number} frameHeight the frame's height in pixels
 * @returns {Face[]} faces in frame pixels
 */
export function toFrameCoordinates(faces, scale, frameWidth, frameHeight) {
  const result = [];
  for (const face of faces) {
    const left = Math.max(0, Math.round(face.x / scale));
    const top = Math.max(0, Math.round(face.y / scale));
    const right = Math.min(frameWidth, Math.round((face.x + face.width) / scale));
    const bottom = Math.min(frameHeight, Math.round((face.y + face.height) / scale));
    if (right - left < 1 || bottom - top < 1) continue;
    result.push({ x: left, y: top, width: right - left, height: bottom - top, score: face.score });
  }
  return result;
}

/**
 * Finds the faces in one frame from the model's raw outputs: decode, remove duplicates, and map back
 * to the frame.
 *
 * @param {Record<string, { data: ArrayLike<number> }>} outputs the model's outputs by name
 * @param {number} scale the factor preprocess() scaled the frame by
 * @param {number} frameWidth the frame's width in pixels
 * @param {number} frameHeight the frame's height in pixels
 * @returns {Face[]} faces in frame pixels, strongest first
 */
export function facesFromOutputs(outputs, scale, frameWidth, frameHeight) {
  const kept = removeOverlaps(decodeOutputs(outputs));
  return toFrameCoordinates(kept, scale, frameWidth, frameHeight);
}

/** Keeps a model score inside 0 to 1, so a tiny rounding overshoot cannot give a bad square root. */
function clampToUnit(value) {
  return Math.min(1, Math.max(0, value));
}

/** How much two boxes overlap: the area they share divided by the area they cover together. */
function intersectionOverUnion(a, b) {
  const overlapWidth = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const overlapHeight = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (overlapWidth <= 0 || overlapHeight <= 0) return 0;
  const shared = overlapWidth * overlapHeight;
  return shared / (a.width * a.height + b.width * b.height - shared);
}
