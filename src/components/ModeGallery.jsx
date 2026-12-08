// Mode gallery: fetches the backend's mode catalog and renders one card per mode.
// The currently selected card is outlined; clicking another card fires onSelect.
// Hidden behind the `modes` feature flag: render this only when isEnabled('modes').
import { useEffect, useState } from 'react';
import { Alert, Box, Card, CardActionArea, CardContent, Chip, CircularProgress, Stack, Typography } from '@mui/material';
import { getModes } from '../api/modes.js';

const SPEED_COLOR = { fast: 'success', medium: 'warning', slow: 'error' };

/**
 * Fetches the mode catalog from `/api/modes` and renders a row of cards. Selecting a card
 * calls `onSelect(modeId)`. The card for `selectedModeId` is highlighted.
 *
 * @param {{
 *   selectedModeId: string | null,
 *   onSelect: (modeId: string) => void,
 * }} props
 * @returns {JSX.Element}
 */
export function ModeGallery({ selectedModeId, onSelect }) {
  const [modes, setModes] = useState(null);
  const [error, setError] = useState(null);

  useEffect(function fetchModes() {
    let cancelled = false;
    getModes()
      .then(function onModes(data) {
        if (!cancelled) setModes(data);
      })
      .catch(function onError(err) {
        if (!cancelled) setError(err.message);
      });
    return function cancel() { cancelled = true; };
  }, []);

  if (error) {
    return <Alert severity="error" sx={{ mb: 2 }}>Could not load modes: {error}</Alert>;
  }

  if (!modes) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
        <CircularProgress size={24} />
      </Box>
    );
  }

  return (
    <Box
      sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 2 }}
      role="radiogroup"
      aria-label="Tracking mode"
    >
      {modes.map(function renderModeCard(mode) {
        const isSelected = mode.id === selectedModeId;
        return (
          <Card
            key={mode.id}
            variant="outlined"
            sx={{
              flex: '1 1 180px',
              maxWidth: 240,
              outline: isSelected ? 2 : 0,
              outlineColor: 'primary.main',
              outlineOffset: 2,
            }}
          >
            <CardActionArea
              onClick={function selectMode() { onSelect(mode.id); }}
              aria-pressed={isSelected}
              aria-label={mode.name}
            >
              <CardContent>
                <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                  {mode.name}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, minHeight: 36 }}>
                  {mode.description}
                </Typography>
                <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <Chip
                    label={mode.speed}
                    size="small"
                    color={SPEED_COLOR[mode.speed] ?? 'default'}
                    variant="outlined"
                  />
                  {mode.experimental && (
                    <Chip label="Experimental" size="small" variant="outlined" />
                  )}
                </Stack>
              </CardContent>
            </CardActionArea>
          </Card>
        );
      })}
    </Box>
  );
}
