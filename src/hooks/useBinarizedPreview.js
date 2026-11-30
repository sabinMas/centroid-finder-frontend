// Hook: draws a binarized preview with the centroid dot onto a canvas ref.
// Schedules each draw via requestAnimationFrame so rapid slider drags only
// trigger one recompute per animation frame (~16 ms), not one per React render.
import { useEffect } from 'react';
import { analyzeFrame } from '../lib/centroid/index.js';
import { makeBinaryImageData } from './makeBinaryImageData.js';

const CENTROID_DOT_COLOR = '#ff1744';

/**
 * Binarizes `sourceImageData` once (using analyzeFrame so the binary array and
 * the centroid come from the same pass), draws it onto `canvasRef`, and overlays
 * a red dot at the largest centroid (if any).
 *
 * Each effect schedules exactly one requestAnimationFrame; the cleanup cancels it,
 * so if deps change again before the frame fires (e.g. rapid slider drag) the
 * pending draw is dropped and a new one is queued — capping redraws at ~60 fps.
 *
 * @param {React.RefObject<HTMLCanvasElement>} canvasRef
 * @param {ImageData | null}                   sourceImageData
 * @param {string}                             targetColorHex - six hex digits, no '#'
 * @param {number}                             threshold
 */
export function useBinarizedPreview(canvasRef, sourceImageData, targetColorHex, threshold) {
  useEffect(function drawBinarizedPreview() {
    if (!sourceImageData) return;

    const rafId = requestAnimationFrame(function draw() {
      const { width, height } = sourceImageData;
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      const { binary, centroid } = analyzeFrame(sourceImageData, targetColorHex, threshold);

      const binaryImageData = ctx.createImageData(width, height);
      binaryImageData.data.set(makeBinaryImageData(binary, width, height));
      ctx.putImageData(binaryImageData, 0, 0);

      if (centroid) {
        const dotRadius = Math.max(4, Math.round(width / 100));
        ctx.fillStyle = CENTROID_DOT_COLOR;
        ctx.beginPath();
        ctx.arc(centroid.x, centroid.y, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    return function cancelPendingFrame() { cancelAnimationFrame(rafId); };
  }, [canvasRef, sourceImageData, targetColorHex, threshold]);
}
