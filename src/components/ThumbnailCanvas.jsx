// Draws a video's thumbnail on a canvas, binarizes it in the browser, and marks the
// largest centroid so the user can tune color and threshold before running a full job.
// Clicking the original frame samples that spot's color (crosshair cursor).
import { useRef } from 'react';
import { Alert, Box, Typography } from '@mui/material';
import { useThumbnailImage } from '../hooks/useThumbnailImage.js';
import { useBinarizedPreview } from '../hooks/useBinarizedPreview.js';
import { averageHex } from '../hooks/colorSampling.js';

/**
 * @param {{
 *   thumbnailUrl: string,
 *   targetColorHex: string,
 *   threshold: number,
 *   onColorSample?: (hex: string) => void,
 * }} props
 */
export function ThumbnailCanvas({ thumbnailUrl, targetColorHex, threshold, onColorSample }) {
  const originalCanvasRef = useRef(null);
  const binaryCanvasRef = useRef(null);

  const { sourceImageData, loadError } = useThumbnailImage(thumbnailUrl, originalCanvasRef);
  useBinarizedPreview(binaryCanvasRef, sourceImageData, targetColorHex, threshold);

  function handleCanvasClick(event) {
    if (!sourceImageData || !onColorSample) return;
    const canvas = originalCanvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    onColorSample(averageHex(sourceImageData, x, y));
  }

  return (
    <Box>
      {loadError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {loadError}
        </Alert>
      )}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2 }}>
        <FramePanel
          label="Original (click to pick color)"
          canvasRef={originalCanvasRef}
          testId="original-canvas"
          dataLoaded={sourceImageData !== null}
          onClick={onColorSample ? handleCanvasClick : undefined}
          clickable={Boolean(onColorSample)}
        />
        <FramePanel label="Binarized" canvasRef={binaryCanvasRef} testId="thumbnail-canvas" />
      </Box>
    </Box>
  );
}

function FramePanel({ label, canvasRef, testId, dataLoaded, onClick, clickable }) {
  return (
    <Box sx={{ flex: '1 1 0', minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Box
        component="canvas"
        ref={canvasRef}
        data-testid={testId}
        data-loaded={dataLoaded ? 'true' : undefined}
        onClick={onClick}
        sx={{
          width: '100%',
          height: 'auto',
          display: 'block',
          borderRadius: '8px',
          cursor: clickable ? 'crosshair' : 'default',
          border: '1px solid',
          borderColor: 'divider',
        }}
      />
    </Box>
  );
}
