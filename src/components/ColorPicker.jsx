// Hex color input for choosing the target color that the centroid search looks for.
// Rendered as a swatch + text field so it never covers the canvas.
import { Box, TextField, Typography } from '@mui/material';

const HEX_RE = /^[0-9A-Fa-f]{6}$/;

/**
 * @param {{ valueHex: string, onChange: (hex: string) => void }} props
 */
export function ColorPicker({ valueHex, onChange }) {
  function handleSwatchChange(event) {
    const hex = event.target.value.replace('#', '').toUpperCase();
    onChange(hex);
  }

  function handleTextChange(event) {
    const raw = event.target.value.replace('#', '');
    if (HEX_RE.test(raw)) {
      onChange(raw.toUpperCase());
    }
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
            padding: 0,
            border: 'none',
            borderRadius: 1,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        />
        <TextField
          size="small"
          label="Hex"
          value={valueHex}
          onChange={handleTextChange}
          slotProps={{ htmlInput: { maxLength: 6, 'aria-label': 'Hex color value' } }}
          sx={{ width: 110 }}
        />
      </Box>
    </Box>
  );
}
