// Hook: draws a binarized preview with the centroid dot onto a canvas ref.
import { useEffect } from 'react';
import { binarize } from '../lib/centroid/binarize.js';
import { findLargestCentroid } from '../lib/centroid/index.js';
import { makeBinaryImageData } from './makeBinaryImageData.js';

const CENTROID_DOT_COLOR = '#ff1744';

/**
 * Binarizes `sourceImageData` using `targetColorHex` and `threshold`, draws the
 * result onto `canvasRef`, and overlays a red dot at the largest centroid (if any).
 * Re-runs whenever any input changes.
 *
 * @param {React.RefObject<HTMLCanvasElement>} canvasRef
 * @param {ImageData | null}                   sourceImageData
 * @param {string}                             targetColorHex - six hex digits, no '#'
 * @param {number}                             threshold
 */
export function useBinarizedPreview(canvasRef, sourceImageData, targetColorHex, threshold) {
  useEffect(function drawBinarizedPreview() {
    if (!sourceImageData) return;

    const { width, height } = sourceImageData;
    const canvas = canvasRef.current;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const binaryImageData = ctx.createImageData(width, height);
    binaryImageData.data.set(makeBinaryImageData(
      binarize(sourceImageData, targetColorHex, threshold),
      width,
      height,
    ));
    ctx.putImageData(binaryImageData, 0, 0);

    const centroid = findLargestCentroid(sourceImageData, targetColorHex, threshold);
    if (centroid) {
      const dotRadius = Math.max(4, Math.round(width / 100));
      ctx.fillStyle = CENTROID_DOT_COLOR;
      ctx.beginPath();
      ctx.arc(centroid.x, centroid.y, dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [canvasRef, sourceImageData, targetColorHex, threshold]);
}
