// Canvas that shows a thumbnail and lets the user click-drag to draw a counting line.
// Reports the line in image pixels as "x1,y1,x2,y2" via onLineChange whenever the
// user finishes a drag. Drags shorter than 4 display pixels are ignored.
import { useRef, useState } from 'react';
import { Alert, Box, Typography } from '@mui/material';
import { useThumbnailImage } from '../hooks/useThumbnailImage.js';

/**
 * @param {{
 *   thumbnailUrl: string,
 *   onLineChange: (lineString: string | null) => void,
 * }} props
 * @returns {JSX.Element}
 */
export function LineDrawCanvas({ thumbnailUrl, onLineChange }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const { sourceImageData, loadError } = useThumbnailImage(thumbnailUrl, canvasRef);

  // drag: { startX, startY } in fraction of container (0–1)
  const [drag, setDrag] = useState(null);
  // displayLine: { x1, y1, x2, y2 } in fraction of container (0–1) while dragging or after
  const [displayLine, setDisplayLine] = useState(null);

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
    setDisplayLine(null);
  }

  function handleMouseMove(event) {
    if (!drag) return;
    const { x, y } = getFraction(event);
    setDisplayLine({ x1: drag.startX, y1: drag.startY, x2: x, y2: y });
  }

  function handleMouseUp(event) {
    if (!drag) return;
    const { x, y } = getFraction(event);
    setDrag(null);

    const container = containerRef.current;
    const rect = container.getBoundingClientRect();
    const dx = (x - drag.startX) * rect.width;
    const dy = (y - drag.startY) * rect.height;
    // Drop tiny accidental clicks.
    if (Math.sqrt(dx * dx + dy * dy) < 4) {
      setDisplayLine(null);
      onLineChange(null);
      return;
    }

    const line = { x1: drag.startX, y1: drag.startY, x2: x, y2: y };
    setDisplayLine(line);

    if (sourceImageData) {
      const imgX1 = Math.round(line.x1 * sourceImageData.width);
      const imgY1 = Math.round(line.y1 * sourceImageData.height);
      const imgX2 = Math.round(line.x2 * sourceImageData.width);
      const imgY2 = Math.round(line.y2 * sourceImageData.height);
      onLineChange(`${imgX1},${imgY1},${imgX2},${imgY2}`);
    }
  }

  // SVG line in percentage units (SVG viewBox 0 0 100 100)
  const svgLine = displayLine
    ? {
        x1: displayLine.x1 * 100,
        y1: displayLine.y1 * 100,
        x2: displayLine.x2 * 100,
        y2: displayLine.y2 * 100,
      }
    : null;

  return (
    <Box>
      {loadError && <Alert severity="error" sx={{ mb: 2 }}>{loadError}</Alert>}
      <Typography variant="caption" color="text.secondary">
        Drag to draw the counting line. The arrow shows the direction: objects crossing left-to-right means moving from the line&apos;s left side to its right side.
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
        {svgLine && (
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
            <defs>
              <marker id="arrowhead" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto">
                <polygon points="0 0, 6 2, 0 4" fill="#f9a825" />
              </marker>
            </defs>
            <line
              x1={svgLine.x1}
              y1={svgLine.y1}
              x2={svgLine.x2}
              y2={svgLine.y2}
              stroke="#f9a825"
              strokeWidth="0.6"
              markerEnd="url(#arrowhead)"
            />
          </Box>
        )}
      </Box>
    </Box>
  );
}
