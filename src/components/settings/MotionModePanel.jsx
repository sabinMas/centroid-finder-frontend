// Settings panel for Motion mode (OpenCV MOG2 background subtraction).
// Motion mode has no user-tunable parameters in Phase 1; this panel
// explains what the mode does so the user knows what to expect.
import { Typography } from '@mui/material';

/**
 * @returns {JSX.Element}
 */
export function MotionModePanel() {
  return (
    <Typography variant="body2" color="text.secondary">
      Motion mode detects moving objects using background subtraction (OpenCV MOG2)
      and tracks each one independently. No additional settings are needed.
    </Typography>
  );
}
