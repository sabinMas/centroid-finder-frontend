// Shows the video's first frame with a box around every face the YuNet model finds, running the model in the
// visitor's own browser (WebGPU when the browser has it, WebAssembly on the CPU otherwise). The frame never
// leaves the browser, and only detection happens: it says where faces are, never whose.
//
// Shown by VideoPreview for the Faces mode when the `webgpu` feature flag is on. The model and runtime come
// from `npm run setup:ml` (see src/lib/detect/faceDetector.js).
import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Stack, Typography } from '@mui/material';
import { useThumbnailImage } from '../hooks/useThumbnailImage.js';
import { loadFaceDetector } from '../lib/detect/faceDetector.js';

/**
 * Loads the face model once for the page, detects faces on the thumbnail, and draws the boxes.
 *
 * @param {{ thumbnailUrl: string }} props the URL of the video's first frame
 * @returns {JSX.Element}
 */
export function FacesPreview({ thumbnailUrl }) {
  const canvasRef = useRef(null);
  const { sourceImageData, loadError } = useThumbnailImage(thumbnailUrl, canvasRef);

  // status: 'loading' (model or frame not ready), 'detecting', 'done' or 'error'
  const [status, setStatus] = useState('loading');
  const [faces, setFaces] = useState([]);
  const [backend, setBackend] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(function detectFacesOnThumbnail() {
    if (!sourceImageData) return undefined;
    let isCurrent = true;
    let detector = null;

    async function run() {
      setStatus('loading');
      setErrorMessage(null);
      try {
        detector = await loadFaceDetector();
        if (!isCurrent) return;
        setBackend(detector.backend);
        setStatus('detecting');
        const found = await detector.detect(sourceImageData);
        if (!isCurrent) return;
        setFaces(found);
        setStatus('done');
      } catch (error) {
        if (!isCurrent) return;
        setErrorMessage(error.message);
        setStatus('error');
      }
    }
    run();

    return function stopAndRelease() {
      isCurrent = false;
      if (detector) detector.dispose().catch(function ignoreReleaseError() {});
    };
  }, [sourceImageData, attempt]);

  const width = sourceImageData?.width ?? 1;
  const height = sourceImageData?.height ?? 1;
  const backendLabel = backend === 'webgpu' ? 'GPU (WebGPU)' : 'CPU (WebAssembly)';

  return (
    <Box>
      {loadError && <Alert severity="error" sx={{ mb: 2 }}>{loadError}</Alert>}
      {errorMessage && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={<Button color="inherit" size="small" onClick={function retry() { setAttempt(attempt + 1); }}>Try again</Button>}
        >
          Could not find faces: {errorMessage}
        </Alert>
      )}

      <Stack direction="row" spacing={1} useFlexGap sx={{ mb: 1, minHeight: 32, alignItems: 'center', flexWrap: 'wrap' }}>
        {(status === 'loading' || status === 'detecting') && !errorMessage && (
          <>
            <CircularProgress size={16} />
            <Typography variant="body2" color="text.secondary">
              {status === 'loading' ? 'Loading the face model…' : `Finding faces on the ${backendLabel}…`}
            </Typography>
          </>
        )}
        {status === 'done' && (
          <>
            <Chip size="small" color={faces.length > 0 ? 'primary' : 'default'} variant="outlined"
              label={faces.length === 1 ? '1 face found' : `${faces.length} faces found`} />
            <Typography variant="caption" color="text.secondary">
              on this device, {backendLabel}. The frame is not uploaded.
            </Typography>
          </>
        )}
      </Stack>

      <Box sx={{ position: 'relative', display: 'inline-block', width: '100%' }}>
        <Box
          component="canvas"
          ref={canvasRef}
          sx={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px', border: '1px solid', borderColor: 'divider' }}
        />
        {status === 'done' && faces.length > 0 && (
          <Box
            component="svg"
            viewBox={`0 0 ${width} ${height}`}
            aria-label={`${faces.length} detected ${faces.length === 1 ? 'face' : 'faces'}`}
            role="img"
            sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          >
            {faces.map(function drawFace(face, index) {
              return (
                <rect
                  key={index}
                  x={face.x}
                  y={face.y}
                  width={face.width}
                  height={face.height}
                  fill="none"
                  stroke="rgb(25,118,210)"
                  strokeWidth={Math.max(2, width / 300)}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </Box>
        )}
      </Box>
    </Box>
  );
}
