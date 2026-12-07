// Settings panel for the "Cars" mode (RF-DETR, five vehicle classes).
// Confidence slider + optional counting line drawn on the first frame.
import { Box, Button, Slider, Typography } from '@mui/material';
import { LineDrawCanvas } from '../LineDrawCanvas.jsx';
import { CONFIDENCE_DEFAULT } from './ObjectsModePanel.jsx';

const CONFIDENCE_MIN = 0.01;
const CONFIDENCE_MAX = 1.0;
const CONFIDENCE_STEP = 0.01;

const CAR_CLASSES = ['bicycle', 'car', 'motorcycle', 'bus', 'truck'];

/**
 * @param {{
 *   thumbnailUrl: string,
 *   confidence: number,
 *   line: string | null,
 *   onConfidenceChange: (confidence: number) => void,
 *   onLineChange: (line: string | null) => void,
 * }} props
 */
export function CarsModePanel({ thumbnailUrl, confidence, line, onConfidenceChange, onLineChange }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%' }}>
      <Typography variant="body2" color="text.secondary">
        Detects and tracks vehicles using RF-DETR ({CAR_CLASSES.join(', ')}).
        Draw a counting line to count crossings (optional).
      </Typography>
      <Box>
        <Typography variant="body2" gutterBottom>
          Confidence threshold: <strong>{confidence.toFixed(2)}</strong>
        </Typography>
        <Slider
          value={confidence}
          min={CONFIDENCE_MIN}
          max={CONFIDENCE_MAX}
          step={CONFIDENCE_STEP}
          onChange={function handleSliderChange(_event, newValue) {
            onConfidenceChange(/** @type {number} */ (newValue));
          }}
          aria-label="Confidence threshold"
          valueLabelDisplay="auto"
          sx={{ maxWidth: 360 }}
        />
        <Typography variant="caption" color="text.secondary">
          Minimum detection score (0.01–1.0, default {CONFIDENCE_DEFAULT}). Lower = more detections, more noise.
        </Typography>
      </Box>
      <Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
          <Typography variant="body2">
            Counting line{line ? `: ${line}` : ' (optional)'}
          </Typography>
          {line && (
            <Button size="small" onClick={function clearLine() { onLineChange(null); }}>
              Clear line
            </Button>
          )}
        </Box>
        <LineDrawCanvas thumbnailUrl={thumbnailUrl} onLineChange={onLineChange} />
      </Box>
    </Box>
  );
}
