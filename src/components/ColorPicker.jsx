// Hex color input for choosing the target color that the centroid search looks for.
// Rendered as a swatch + text field so it never covers the canvas.
import { useState } from 'react';
import { Box, TextField, Typography } from '@mui/material';

const HEX_RE = /^[0-9A-Fa-f]{6}$/;

/**
 * @param {{ valueHex: string, onChange: (hex: string) => void }} props
 */
export function ColorPicker({ valueHex, onChange }) {
  // What is typed in the text field. It is kept separately from `valueHex` because a
  // half-typed color (such as "4F08") is not valid yet, and a field that always snapped back
  // to the last valid color could not be edited at all.
  const [draftHex, setDraftHex] = useState(valueHex);
  const [lastValueHex, setLastValueHex] = useState(valueHex);

  // When the color changes from outside (clicking the frame, or the swatch), show it in the
  // field. This is React's "adjust state while rendering" pattern, so there is no extra render
  // with stale text and no effect.
  if (valueHex !== lastValueHex) {
    setLastValueHex(valueHex);
    setDraftHex(valueHex);
  }

  function handleSwatchChange(event) {
    const hex = event.target.value.replace('#', '').toUpperCase();
    onChange(hex);
  }

  function handleTextChange(event) {
    const typed = event.target.value.replace('#', '').toUpperCase();
    setDraftHex(typed);
    // Only a complete, valid color reaches the page; partial text stays in the field.
    if (HEX_RE.test(typed)) {
      onChange(typed);
    }
  }

  // Leaving the field with an incomplete color puts the last valid one back.
  function handleTextBlur() {
    setDraftHex(valueHex);
  }

  return (
    <Box>
      <Typography gutterBottom>Target Color</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box
          component="input"
          type="color"
          value={`#${valueHex}`}
          onChange={handleSwatchChange}
          aria-label="Color swatch"
          sx={{
            width: 40,
            height: 40,
            '@media (pointer: coarse)': { width: 44, height: 44 },
            padding: 0,
            border: 'none',
            borderRadius: 1,
            cursor: 'pointer',
            flexShrink: 0,
            // Suppress the browser's default gray inset border on mobile WebKit.
            WebkitAppearance: 'none',
            appearance: 'none',
            overflow: 'hidden',
          }}
        />
        <TextField
          size="small"
          label="Hex"
          value={draftHex}
          onChange={handleTextChange}
          onBlur={handleTextBlur}
          error={!HEX_RE.test(draftHex)}
          slotProps={{ htmlInput: { maxLength: 6, 'aria-label': 'Hex color value' } }}
          sx={{ width: 110 }}
        />
      </Box>
    </Box>
  );
}
