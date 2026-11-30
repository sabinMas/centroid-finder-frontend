// Draws a video's thumbnail on a canvas, binarizes it in the browser, and marks the
// largest centroid so the user can tune color and threshold before running a full job.
import { useRef } from 'react';
import { Alert, Box, Typography } from '@mui/material';
import { useThumbnailImage } from '../hooks/useThumbnailImage.js';
import { useBinarizedPreview } from '../hooks/useBinarizedPreview.js';

/**
 * @param {{ thumbnailUrl: string, targetColorHex: string, threshold: number }} props
 */
export function ThumbnailCanvas({ thumbnailUrl, targetColorHex, threshold }) {
  const originalCanvasRef = useRef(null);
  const binaryCanvasRef = useRef(null);

  const { sourceImageData, loadError } = useThumbnailImage(thumbnailUrl, originalCanvasRef);
  useBinarizedPreview(binaryCanvasRef, sourceImageData, targetColorHex, threshold);

  return (
    <Box>
      {loadError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {loadError}
        </Alert>
      )}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2 }}>
        <FramePanel label="Original" canvasRef={originalCanvasRef} />
        <FramePanel label="Binarized" canvasRef={binaryCanvasRef} testId="thumbnail-canvas" />
      </Box>
    </Box>
  );
}

function FramePanel({ label, canvasRef, testId }) {
  return (
    <Box sx={{ flex: '1 1 0', minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <canvas
        ref={canvasRef}
        data-testid={testId}
        style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 8 }}
      />
    </Box>
  );
}
