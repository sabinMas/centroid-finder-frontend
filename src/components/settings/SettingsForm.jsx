// The form fields of the Settings page, in three cards: Appearance (theme mode), the Color tracking
// defaults (starting color and threshold) and, from the page itself, Your data.
//
// WHERE THIS FITS: this file only draws the fields and reports changes. The state, the
// validation and the saving all live in src/pages/SettingsPage.jsx, which uses the rules and
// storage in src/lib/settings.js. The values here are strings (what the person typed), because
// a half-typed color or an empty number field is not a valid setting yet.
//
// THEME TOGGLE: choosing Light, Dark or System changes the app's look at once (a live preview, see
// src/context/ThemeModeContext.jsx). The Save button on the page is what keeps it for next time.
import { useEffect } from 'react';
import { Box, Paper, Slider, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useThemeMode } from '../../context/ThemeModeContext.jsx';
import { MAX_THRESHOLD, THEME_MODES } from '../../lib/settings.js';

const THEME_MODE_LABELS = { system: 'System', light: 'Light', dark: 'Dark' };

/**
 * One titled card of the settings page.
 *
 * @param {{ title: string, description: string, children: import('react').ReactNode }} props
 * @returns {JSX.Element}
 */
export function SettingsSection({ title, description, children }) {
  return (
    <Paper component="section" variant="outlined" sx={{ p: { xs: 2.5, sm: 3 } }}>
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
        {description}
      </Typography>
      {children}
    </Paper>
  );
}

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

  // The slider needs a number in range; while the text is empty or invalid, park it at the nearest end.
  const typedThreshold = values.thresholdText.trim() === '' ? NaN : Number(values.thresholdText);
  const sliderValue = Number.isFinite(typedThreshold) ? Math.min(Math.max(typedThreshold, 0), MAX_THRESHOLD) : 0;

  return (
    <Stack spacing={2.5}>
      <SettingsSection title="Appearance" description="How the app looks. The change shows straight away; press Save to keep it next time.">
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
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          System follows your device's light or dark setting.
        </Typography>
      </SettingsSection>

      <SettingsSection
        title="Color tracking defaults"
        description="Where the Color mode preview starts. You can still change the color and threshold on the preview page."
      >
        <Stack spacing={3}>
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
              helperText={errors.colorText || 'Six hex digits, like 4F080B.'}
              slotProps={{ htmlInput: { maxLength: 6 } }}
              sx={{ maxWidth: 360 }}
              fullWidth
            />
          </Box>

          <Box>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 3, flexWrap: 'wrap' }}>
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
                sx={{ width: 220 }}
              />
              <Box sx={{ flex: 1, minWidth: 180, px: 1, pt: 1.5 }}>
                <Slider
                  aria-label="Threshold slider"
                  value={sliderValue}
                  min={0}
                  max={MAX_THRESHOLD}
                  step={1}
                  onChange={function onSliderChange(_event, newValue) {
                    onChange('thresholdText', String(newValue));
                  }}
                />
              </Box>
            </Box>
          </Box>
        </Stack>
      </SettingsSection>
    </Stack>
  );
}
