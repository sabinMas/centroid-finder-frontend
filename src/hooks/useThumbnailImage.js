// Hook: loads a thumbnail image URL onto a canvas ref and returns the pixel data.
import { useEffect, useState } from 'react';

const THUMBNAIL_LOAD_ERROR =
  "Couldn't load this video's first frame. Make sure the backend is running and ffmpeg is installed.";

/**
 * Loads the image at `thumbnailUrl`, draws it onto `canvasRef`, and returns the
 * raw pixel data for downstream processing (binarize, centroid, etc.).
 * Re-runs whenever `thumbnailUrl` changes.
 *
 * @param {string}                   thumbnailUrl
 * @param {React.RefObject<HTMLCanvasElement>} canvasRef
 * @returns {{ sourceImageData: ImageData | null, loadError: string | null }}
 */
export function useThumbnailImage(thumbnailUrl, canvasRef) {
  const [sourceImageData, setSourceImageData] = useState(null);
  const [loadError, setLoadError] = useState(null);

  useEffect(function loadThumbnailImage() {
    let isCurrentLoad = true;
    const image = new Image();

    image.onload = function handleImageLoad() {
      if (!isCurrentLoad) return;
      const canvas = canvasRef.current;
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      setLoadError(null);
      setSourceImageData(ctx.getImageData(0, 0, image.naturalWidth, image.naturalHeight));
    };

    image.onerror = function handleImageError() {
      if (!isCurrentLoad) return;
      setSourceImageData(null);
      setLoadError(THUMBNAIL_LOAD_ERROR);
    };

    image.src = thumbnailUrl;

    return function ignoreStaleLoad() {
      isCurrentLoad = false;
    };
  }, [thumbnailUrl, canvasRef]);

  return { sourceImageData, loadError };
}
