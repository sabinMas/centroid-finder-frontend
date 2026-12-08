// Settings panel for the "Click to track" mode (OpenCV CSRT).
// Shows a BoxDrawCanvas so the user can drag a bounding box on the first frame,
// then passes the resulting "x,y,w,h" string up via onBoxChange.
import { Box, Typography } from '@mui/material';
import { BoxDrawCanvas } from '../BoxDrawCanvas.jsx';

/**
 * @param {{
 *   thumbnailUrl: string,
 *   box: string | null,
 *   onBoxChange: (box: string | null) => void,
 * }} props
 * @returns {JSX.Element}
 */
export function ClickModePanel({ thumbnailUrl, box, onBoxChange }) {
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Draw a box around the object you want to track on the first frame.
        The tracker will follow it through the video using OpenCV CSRT.
      </Typography>
      <BoxDrawCanvas thumbnailUrl={thumbnailUrl} onBoxChange={onBoxChange} />
      {box && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
          Box: {box}
        </Typography>
      )}
    </Box>
  );
}
