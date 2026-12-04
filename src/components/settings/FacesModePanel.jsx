// Settings panel for Faces mode (YuNet face detection + tracking).
// The "blur faces in output" toggle is wired up in M3-B6; it is shown here
// as a disabled placeholder so the UI is complete.
import { FormControlLabel, Switch, Typography } from '@mui/material';

/**
 * @returns {JSX.Element}
 */
export function FacesModePanel() {
  return (
    <>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Faces mode detects and tracks faces anonymously using YuNet.
        No face recognition is performed.
      </Typography>
      <FormControlLabel
        control={<Switch disabled />}
        label="Blur faces in output video (coming soon)"
      />
    </>
  );
}
