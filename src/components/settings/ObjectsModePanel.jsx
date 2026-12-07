// Settings panel for the "Objects" mode (RF-DETR, 80 COCO classes).
// Renders a class-filter Autocomplete (optional, multi-select from the 80 COCO names)
// and a confidence slider (optional, 0.01–1.0, default 0.4).
import { Autocomplete, Box, Chip, Slider, TextField, Typography } from '@mui/material';

/** The 80 COCO class names the RF-DETR model recognises. Must stay in sync with CocoClasses.java. */
export const COCO_CLASSES = [
  'person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck',
  'boat', 'traffic light', 'fire hydrant', 'stop sign', 'parking meter', 'bench',
  'bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear',
  'zebra', 'giraffe', 'backpack', 'umbrella', 'handbag', 'tie', 'suitcase',
  'frisbee', 'skis', 'snowboard', 'sports ball', 'kite', 'baseball bat',
  'baseball glove', 'skateboard', 'surfboard', 'tennis racket', 'bottle',
  'wine glass', 'cup', 'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple',
  'sandwich', 'orange', 'broccoli', 'carrot', 'hot dog', 'pizza', 'donut',
  'cake', 'chair', 'couch', 'potted plant', 'bed', 'dining table', 'toilet',
  'tv', 'laptop', 'mouse', 'remote', 'keyboard', 'cell phone', 'microwave',
  'oven', 'toaster', 'sink', 'refrigerator', 'book', 'clock', 'vase',
  'scissors', 'teddy bear', 'hair drier', 'toothbrush',
];

const CONFIDENCE_MIN = 0.01;
const CONFIDENCE_MAX = 1.0;
const CONFIDENCE_DEFAULT = 0.4;
const CONFIDENCE_STEP = 0.01;

/**
 * @param {{
 *   classes: string[],
 *   confidence: number,
 *   onClassesChange: (classes: string[]) => void,
 *   onConfidenceChange: (confidence: number) => void,
 * }} props
 */
export function ObjectsModePanel({ classes, confidence, onClassesChange, onConfidenceChange }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%' }}>
      <Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Detects and tracks everyday objects using RF-DETR (80 COCO classes).
          Leave the filter empty to track all classes.
        </Typography>
        <Autocomplete
          multiple
          options={COCO_CLASSES}
          value={classes}
          onChange={function handleClassChange(_event, newValue) {
            onClassesChange(newValue);
          }}
          renderTags={function renderTags(value, getTagProps) {
            return value.map(function renderTag(option, index) {
              const { key, ...tagProps } = getTagProps({ index });
              return <Chip key={key} label={option} size="small" {...tagProps} />;
            });
          }}
          renderInput={function renderInput(params) {
            return (
              <TextField
                {...params}
                label="Filter by class (optional)"
                placeholder={classes.length === 0 ? 'All 80 classes' : ''}
                size="small"
              />
            );
          }}
        />
      </Box>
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

export { CONFIDENCE_DEFAULT };
