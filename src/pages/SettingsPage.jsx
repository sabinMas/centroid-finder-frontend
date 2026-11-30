// The Settings page (route /settings): edit the saved preferences, or reset them.
//
// WHERE THIS FITS: the rules and the storage are in src/lib/settings.js (loadSettings,
// saveSettings, resetSettings); the fields are drawn by src/components/settings/SettingsForm.jsx.
// This page holds what the person has typed so far, checks it, and saves when they press Save.
// Nothing here talks to the backend: the settings live only in this browser.
import { useState } from 'react';
import { Alert, Box, Button, Container, Stack, Typography } from '@mui/material';
import { SettingsForm } from '../components/settings/SettingsForm.jsx';
import {
  MAX_THRESHOLD,
  isValidColorHex,
  isValidThreshold,
  loadSettings,
  resetSettings,
  saveSettings,
} from '../lib/settings.js';

/**
 * Turns saved settings into what the form shows: text for every field.
 *
 * @param {import('../lib/settings.js').Settings} settings
 * @returns {{ colorText: string, thresholdText: string, themeMode: string }}
 */
function toFormValues(settings) {
  return {
    colorText: settings.defaultColorHex,
    thresholdText: String(settings.defaultThreshold),
    themeMode: settings.themeMode,
  };
}

/**
 * Checks what was typed and says what is wrong with each field.
 *
 * @param {{ colorText: string, thresholdText: string }} values
 * @returns {{ colorText?: string, thresholdText?: string }} a message per invalid field
 */
function validate(values) {
  const errors = {};
  if (!isValidColorHex(values.colorText)) {
    errors.colorText = 'Enter exactly six hex digits (0-9 and A-F), like 4F080B.';
  }
  // The number field gives text, so check it is a whole number before checking the range.
  const threshold = values.thresholdText.trim() === '' ? NaN : Number(values.thresholdText);
  if (!isValidThreshold(threshold)) {
    errors.thresholdText = `Enter a whole number from 0 to ${MAX_THRESHOLD}.`;
  }
  return errors;
}

/**
 * The Settings page.
 *
 * @returns {JSX.Element}
 */
export function SettingsPage() {
  const [values, setValues] = useState(function readSavedSettings() {
    return toFormValues(loadSettings());
  });
  // "saved", "reset", "not-persisted" or null: which message to show under the buttons.
  const [outcome, setOutcome] = useState(null);

  const errors = validate(values);
  const hasErrors = Object.keys(errors).length > 0;

  function handleFieldChange(field, value) {
    setValues(function applyChange(current) {
      return { ...current, [field]: value };
    });
    setOutcome(null);
  }

  function handleSaveClick() {
    if (hasErrors) return;
    const { settings, persisted } = saveSettings({
      defaultColorHex: values.colorText,
      defaultThreshold: Number(values.thresholdText),
      themeMode: values.themeMode,
    });
    setValues(toFormValues(settings));
    setOutcome(persisted ? 'saved' : 'not-persisted');
  }

  function handleResetClick() {
    setValues(toFormValues(resetSettings()));
    setOutcome('reset');
  }

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Settings
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        These are saved in this browser only. They set where the preview starts; you can still change
        the color and threshold on the preview page.
      </Typography>

      <SettingsForm values={values} errors={errors} onChange={handleFieldChange} />

      <Stack direction="row" spacing={2} sx={{ mt: 4 }}>
        <Button variant="contained" onClick={handleSaveClick} disabled={hasErrors}>
          Save settings
        </Button>
        <Button variant="outlined" onClick={handleResetClick}>
          Reset to defaults
        </Button>
      </Stack>

      <Box sx={{ mt: 2 }} aria-live="polite">
        {outcome === 'saved' && <Alert severity="success">Settings saved.</Alert>}
        {outcome === 'reset' && <Alert severity="info">Settings reset to the defaults.</Alert>}
        {outcome === 'not-persisted' && (
          <Alert severity="warning">
            Your browser would not save the settings (private browsing, or storage is full). They apply
            until you close this page.
          </Alert>
        )}
      </Box>
    </Container>
  );
}
