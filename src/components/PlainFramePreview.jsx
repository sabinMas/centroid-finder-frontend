// Shows a video's first frame as-is, with none of the color controls' binarized view or centroid dot.
// Used by VideoPreview for the modes that have no color settings (Motion, and Faces when the in-browser
// detector is off), so those modes do not show a "click to pick color" preview that does not apply to them.
import { Box } from '@mui/material';

/**
 * @param {{ thumbnailUrl: string, alt?: string }} props the URL of the video's first frame
 * @returns {JSX.Element}
 */
export function PlainFramePreview({ thumbnailUrl, alt = 'First frame of the video' }) {
  return (
    <Box
      component="img"
      src={thumbnailUrl}
      alt={alt}
      sx={{ display: 'block', width: '100%', maxHeight: '60vh', objectFit: 'contain', borderRadius: 1 }}
    />
  );
}
