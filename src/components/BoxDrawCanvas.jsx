// Canvas that shows a thumbnail and lets the user drag to draw a bounding box.
// Reports the box in image pixels as "x,y,w,h" via onBoxChange whenever the user
// finishes a drag. Drags smaller than 4×4 display pixels are ignored.
import { useRef, useState } from 'react';
import { Alert, Box, Typography } from '@mui/material';
import { useThumbnailImage } from '../hooks/useThumbnailImage.js';

/**
 * @param {{
 *   thumbnailUrl: string,
 *   onBoxChange: (boxString: string | null) => void,
 * }} props
 * @returns {JSX.Element}
 */
export function BoxDrawCanvas({ thumbnailUrl, onBoxChange }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const { sourceImageData, loadError } = useThumbnailImage(thumbnailUrl, canvasRef);

  // drag: { startX, startY } in fraction of container (0–1)
  const [drag, setDrag] = useState(null);
  // displayBox: { x, y, w, h } in fraction of container (0–1) while dragging or after
  const [displayBox, setDisplayBox] = useState(null);

  function getFraction(event) {
    const rect = containerRef.current.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    };
  }

  function handleMouseDown(event) {
    event.preventDefault();
    const { x, y } = getFraction(event);
    setDrag({ startX: x, startY: y });
    setDisplayBox(null);
  }

  function handleMouseMove(event) {
    if (!drag) return;
    const { x, y } = getFraction(event);
    setDisplayBox(normalizeRect(drag.startX, drag.startY, x, y));
  }

  function handleMouseUp(event) {
    if (!drag) return;
    const { x, y } = getFraction(event);
    const box = normalizeRect(drag.startX, drag.startY, x, y);
    setDrag(null);

    const container = containerRef.current;
    const rect = container.getBoundingClientRect();
    // Drop tiny accidental drags.
    if (box.w * rect.width < 4 || box.h * rect.height < 4) {
      setDisplayBox(null);
      onBoxChange(null);
      return;
    }

    setDisplayBox(box);

    if (sourceImageData) {
      const imgX = Math.round(box.x * sourceImageData.width);
      const imgY = Math.round(box.y * sourceImageData.height);
      const imgW = Math.max(1, Math.round(box.w * sourceImageData.width));
      const imgH = Math.max(1, Math.round(box.h * sourceImageData.height));
      onBoxChange(`${imgX},${imgY},${imgW},${imgH}`);
    }
  }

  // SVG overlay rect in percentage units (SVG viewBox 0 0 100 100)
  const svgRect = displayBox
    ? {
        x: displayBox.x * 100,
        y: displayBox.y * 100,
        w: displayBox.w * 100,
        h: displayBox.h * 100,
      }
    : null;

  return (
    <Box>
      {loadError && <Alert severity="error" sx={{ mb: 2 }}>{loadError}</Alert>}
      <Typography variant="caption" color="text.secondary">
        Drag to draw a box around the object to track
      </Typography>
      <Box
        ref={containerRef}
        sx={{ position: 'relative', display: 'inline-block', width: '100%', userSelect: 'none' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={function onLeave() { if (drag) setDrag(null); }}
      >
        <Box
          component="canvas"
          ref={canvasRef}
          sx={{
            width: '100%',
            height: 'auto',
            display: 'block',
            borderRadius: '8px',
            border: '1px solid',
            borderColor: 'divider',
            cursor: 'crosshair',
          }}
        />
        {svgRect && (
          <Box
            component="svg"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            sx={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              borderRadius: '8px',
              overflow: 'hidden',
            }}
          >
            <rect
              x={svgRect.x}
              y={svgRect.y}
              width={svgRect.w}
              height={svgRect.h}
              fill="none"
              stroke="rgb(25,118,210)"
              strokeWidth="0.5"
              strokeDasharray="2 1"
            />
          </Box>
        )}
      </Box>
    </Box>
  );
}

/**
 * Turns two corners into a normalized rectangle (w and h are always positive).
 *
 * @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
function normalizeRect(x1, y1, x2, y2) {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.abs(x2 - x1),
    h: Math.abs(y2 - y1),
  };
}
