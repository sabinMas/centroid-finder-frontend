// Displays video metadata fields returned by GET /api/videos/:filename/metadata.
import { Box, Button, Divider, Stack, Typography } from '@mui/material';

function formatDuration(seconds) {
  if (seconds == null) return 'Unknown';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatSize(bytes) {
  if (bytes == null) return 'Unknown';
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${bytes} B`;
}

function formatCreatedAt(dateString) {
  if (!dateString) return 'Unknown';
  const d = new Date(dateString);
  return Number.isNaN(d.getTime()) ? 'Unknown' : d.toLocaleString();
}

function formatBitRate(bitsPerSecond) {
  if (bitsPerSecond == null) return 'Unknown';
  return `${Math.round(bitsPerSecond / 1000)} kbps`;
}

function formatResolution(width, height) {
  if (width == null || height == null) return 'Unknown';
  return `${width} × ${height}`;
}

function formatFrameRate(fps) {
  if (fps == null) return 'Unknown';
  return `${Number(fps.toFixed(2))} fps`;
}

function isValidLocation(loc) {
  return (
    loc != null &&
    Number.isFinite(loc.latitude) && loc.latitude >= -90 && loc.latitude <= 90 &&
    Number.isFinite(loc.longitude) && loc.longitude >= -180 && loc.longitude <= 180
  );
}

function MetaRow({ label, children }) {
  return (
    <Box sx={{ display: 'flex', gap: 2, py: 1.5, alignItems: 'baseline' }}>
      <Typography sx={{ width: 120, flexShrink: 0, color: 'text.secondary', fontSize: '0.875rem' }}>
        {label}
      </Typography>
      <Box>{children}</Box>
    </Box>
  );
}

/**
 * @param {{ meta: import('../api/videos.js').VideoMetadata }} props
 */
export function MetadataPanel({ meta }) {
  const locationValid = isValidLocation(meta.location);
  const mapUrl = locationValid
    ? `https://www.openstreetmap.org/?mlat=${meta.location.latitude}&mlon=${meta.location.longitude}&zoom=15`
    : null;

  return (
    <Box>
      <MetaRow label="Duration">
        <Typography>{formatDuration(meta.durationSeconds)}</Typography>
      </MetaRow>
      <Divider />
      <MetaRow label="Resolution">
        <Typography>{formatResolution(meta.width, meta.height)}</Typography>
      </MetaRow>
      <Divider />
      <MetaRow label="Frame rate">
        <Typography>{formatFrameRate(meta.frameRate)}</Typography>
      </MetaRow>
      <Divider />
      <MetaRow label="Codec">
        <Typography>{meta.videoCodec ?? 'Unknown'}</Typography>
      </MetaRow>
      <Divider />
      <MetaRow label="Bit rate">
        <Typography>{formatBitRate(meta.bitRate)}</Typography>
      </MetaRow>
      <Divider />
      <MetaRow label="Size">
        <Typography>{formatSize(meta.sizeBytes)}</Typography>
      </MetaRow>
      <Divider />
      <MetaRow label="Created">
        <Typography>{formatCreatedAt(meta.createdAt)}</Typography>
      </MetaRow>
      <Divider />
      <MetaRow label="Location">
        {locationValid ? (
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Typography>
              {meta.location.latitude.toFixed(6)}, {meta.location.longitude.toFixed(6)}
              {meta.location.altitude != null
                ? ` (${meta.location.altitude.toFixed(1)} m)`
                : ''}
            </Typography>
            <Button
              component="a"
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              variant="outlined"
            >
              Open in map
            </Button>
          </Stack>
        ) : (
          <Typography>No location in this file</Typography>
        )}
      </MetaRow>
    </Box>
  );
}
