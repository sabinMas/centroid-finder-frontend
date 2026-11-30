// The form fields of the Settings page: default color, default threshold and theme mode.
//
// WHERE THIS FITS: this file only draws the fields and reports changes. The state, the
// validation and the saving all live in src/pages/SettingsPage.jsx, which uses the rules and
// storage in src/lib/settings.js. The values here are strings (what the person typed), because
// a half-typed color or an empty number field is not a valid setting yet.
//
// THEME TOGGLE: choosing Light, Dark or System changes the app's look at once (a live preview, see
// src/context/ThemeModeContext.jsx). The Save button on the page is what keeps it for next time.
import { useEffect } from 'react';
import { Box, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useThemeMode } from '../../context/ThemeModeContext.jsx';
import { MAX_THRESHOLD, THEME_MODES } from '../../lib/settings.js';

const THEME_MODE_LABELS = { system: 'System', light: 'Light', dark: 'Dark' };

/**
 * The editable fields. `errors` holds a message per field that is not valid yet.
 *
 * @param {{
 *   values: { colorText: string, thresholdText: string, themeMode: string },
 *   errors: { colorText?: string, thresholdText?: string },
 *   onChange: (field: 'colorText' | 'thresholdText' | 'themeMode', value: string) => void,
 * }} props
 * @returns {JSX.Element}
 */
export function SettingsForm({ values, errors, onChange }) {
  const colorPreview = errors.colorText ? 'transparent' : `#${values.colorText}`;

  // Keep the app's theme in step with the toggle. This also covers "Reset to defaults", which
  // changes `values.themeMode` from the page without anyone clicking the toggle.
  const { setMode } = useThemeMode();
  useEffect(
    function applyThemeMode() {
      setMode(values.themeMode);
    },
    [values.themeMode, setMode],
  );

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h6" component="h2" gutterBottom>
          Starting color
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
          {/* A plain colored box, not a color input: the browser's color popup is exactly what
              used to cover the video frame. */}
          <Box
            aria-hidden="true"
            sx={{ width: 40, height: 40, mt: 0.5, borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: colorPreview, flexShrink: 0 }}
          />
          <TextField
            label="Default target color (hex)"
            value={values.colorText}
            onChange={function onColorChange(event) {
              onChange('colorText', event.target.value.replace('#', '').toUpperCase());
            }}
            error={Boolean(errors.colorText)}
            helperText={errors.colorText || 'Six hex digits, like 4F080B. The preview page starts with this color.'}
            slotProps={{ htmlInput: { maxLength: 6 } }}
            sx={{ maxWidth: 360 }}
            fullWidth
          />
        </Box>
      </Box>

      <Box>
        <Typography variant="h6" component="h2" gutterBottom>
          Starting threshold
        </Typography>
        <TextField
          label="Default threshold"
          type="number"
          value={values.thresholdText}
          onChange={function onThresholdChange(event) {
            onChange('thresholdText', event.target.value);
          }}
          error={Boolean(errors.thresholdText)}
          helperText={errors.thresholdText || `A whole number from 0 to ${MAX_THRESHOLD}. Lower is stricter.`}
          slotProps={{ htmlInput: { min: 0, max: MAX_THRESHOLD, step: 1 } }}
          sx={{ maxWidth: 360 }}
          fullWidth
        />
      </Box>

      <Box>
        <Typography variant="h6" component="h2" gutterBottom>
          Theme
        </Typography>
        <ToggleButtonGroup
          exclusive
          value={values.themeMode}
          onChange={function onThemeChange(_event, newMode) {
            // Clicking the selected button reports null; keep the current choice.
            if (newMode) onChange('themeMode', newMode);
          }}
          aria-label="Theme mode"
        >
          {THEME_MODES.map(function renderMode(mode) {
            return (
              <ToggleButton key={mode} value={mode}>
                {THEME_MODE_LABELS[mode]}
              </ToggleButton>
            );
          })}
        </ToggleButtonGroup>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          The look changes straight away. Press Save to keep it next time.
        </Typography>
      </Box>
    </Stack>
  );
}
