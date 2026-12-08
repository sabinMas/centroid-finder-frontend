// Settings panel for the "Animals" mode (RF-DETR, ten COCO animal classes).
// Confidence slider only — the class list is fixed in the processor.
import { Box, Slider, Typography } from '@mui/material';
import { CONFIDENCE_DEFAULT } from './ObjectsModePanel.jsx';

const CONFIDENCE_MIN = 0.01;
const CONFIDENCE_MAX = 1.0;
const CONFIDENCE_STEP = 0.01;

/** The ten fixed animal classes this mode tracks (for reference in the UI). */
const ANIMAL_CLASSES = ['bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe'];

/**
 * @param {{
 *   confidence: number,
 *   onConfidenceChange: (confidence: number) => void,
 * }} props
 */
export function AnimalsModePanel({ confidence, onConfidenceChange }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%' }}>
      <Typography variant="body2" color="text.secondary">
        Detects and tracks the ten COCO animal classes using RF-DETR:{' '}
        {ANIMAL_CLASSES.join(', ')}.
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
    </Box>
  );
}
