// Shows the results of a mode job: a results player (M2-F2), label counts, a table of
// tracks, and per-track CSV export. Fetches the summary JSON and (on demand) the tracks CSV.
// Hidden behind no flag: rendered by JobStatusPanel when result is a track-result object.
import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, Table, TableBody, TableCell,
  TableHead, TableRow, Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import { parseTracksCsv, trackToCsv } from '../lib/export/parseTracksCsv.js';
import { TRACKS_LINK_PATTERN } from '../lib/resultLink.js';
import { ResultsPlayer } from './ResultsPlayer.jsx';

/**
 * @param {{ result: { tracks: string, summary: string, annotated?: string | null }, filename: string }} props
 *   `filename` is the video that was processed. The player needs it to load the video from
 *   `/videos/<filename>`; the summary's `video` field is the frame size and length, not a name.
 */
export function TrackResultsPanel({ result, filename }) {
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState(null);

  useEffect(function fetchSummary() {
    let cancelled = false;
    fetch(result.summary)
      .then(function checkOk(res) {
        if (!res.ok) throw new Error(`Server returned ${res.status}`);
        return res.json();
      })
      .then(function onData(data) { if (!cancelled) setSummary(data); })
      .catch(function onError(err) { if (!cancelled) setSummaryError(err.message); });
    return function cancel() { cancelled = true; };
  }, [result.summary]);

  function handleExportAll() {
    triggerDownload(result.tracks, tracksFilename(result.tracks));
  }

  async function handleExportTrack(trackId) {
    try {
      const res = await fetch(result.tracks);
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const text = await res.text();
      const rows = parseTracksCsv(text);
      const csv = trackToCsv(rows, trackId);
      const base = tracksFilename(result.tracks).replace(/\.tracks\.csv$/, '');
      triggerBlobDownload(csv, `${base}-track-${trackId}.csv`, 'text/csv');
    } catch (err) {
      console.error('Export failed:', err);
    }
  }

  return (
    <Box>
      <Alert
        severity="success"
        action={
          <Button color="inherit" size="small" startIcon={<DownloadIcon />} onClick={handleExportAll}>
            All tracks CSV
          </Button>
        }
        sx={{ mb: 2 }}
      >
        Processing complete.
      </Alert>

      {summaryError && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Could not load summary: {summaryError}
        </Alert>
      )}

      {!summary && !summaryError && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <CircularProgress size={16} />
          <Typography variant="body2" color="text.secondary">Loading summary…</Typography>
        </Box>
      )}

      {result.annotated && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" gutterBottom>Annotated video</Typography>
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video
            src={result.annotated}
            controls
            style={{ display: 'block', width: '100%', maxHeight: '60vh', background: '#000' }}
          />
        </Box>
      )}

      {summary && filename && (
        <ResultsPlayer
          filename={filename}
          tracksUrl={result.tracks}
          videoWidth={summary.params?.width}
          videoHeight={summary.params?.height}
        />
      )}

      {summary && (
        <>
          {summary.counts && Object.keys(summary.counts).length > 0 && (
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
              {Object.entries(summary.counts).map(function renderCount([label, count]) {
                return (
                  <Chip
                    key={label}
                    label={`${label}: ${count}`}
                    variant="outlined"
                    size="small"
                  />
                );
              })}
            </Box>
          )}

          {summary.crossings && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" gutterBottom>Line crossings</Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
                <Chip label={`→ left-to-right: ${summary.crossings.left_to_right}`} size="small" color="primary" variant="outlined" />
                <Chip label={`← right-to-left: ${summary.crossings.right_to_left}`} size="small" color="secondary" variant="outlined" />
              </Box>
              {summary.crossings.by_label && Object.keys(summary.crossings.by_label).length > 0 && (
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {Object.entries(summary.crossings.by_label).map(function renderByLabel([label, counts]) {
                    return (
                      <Chip
                        key={label}
                        label={`${label}: ${counts.left_to_right}→ / ${counts.right_to_left}←`}
                        size="small"
                        variant="outlined"
                      />
                    );
                  })}
                </Box>
              )}
            </Box>
          )}

          {summary.tracks && summary.tracks.length > 0 && (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Track</TableCell>
                  <TableCell>Label</TableCell>
                  <TableCell>First seen</TableCell>
                  <TableCell>Last seen</TableCell>
                  <TableCell>Frames</TableCell>
                  <TableCell>Confidence</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {summary.tracks.map(function renderTrack(track) {
                  return (
                    <TableRow key={track.id}>
                      <TableCell>{track.id}</TableCell>
                      <TableCell>{track.label}</TableCell>
                      <TableCell>{track.first_seen.toFixed(2)} s</TableCell>
                      <TableCell>{track.last_seen.toFixed(2)} s</TableCell>
                      <TableCell>{track.frames}</TableCell>
                      <TableCell>
                        {typeof track.avg_confidence === 'number'
                          ? track.avg_confidence.toFixed(2)
                          : '—'}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="small"
                          startIcon={<DownloadIcon />}
                          onClick={function exportTrack() { handleExportTrack(track.id); }}
                        >
                          CSV
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {(!summary.tracks || summary.tracks.length === 0) && (
            <Typography variant="body2" color="text.secondary">
              No tracks found in this video.
            </Typography>
          )}
        </>
      )}
    </Box>
  );
}

/**
 * Extracts the filename part of a tracks link for a download attribute.
 *
 * @param {string} tracksLink - e.g. "/results/abc.tracks.csv"
 * @returns {string}
 */
function tracksFilename(tracksLink) {
  const match = TRACKS_LINK_PATTERN.exec(tracksLink);
  return match ? `${match[1]}.tracks.csv` : 'tracks.csv';
}

/** Triggers a browser file download by creating and clicking a temporary <a>. */
function triggerDownload(href, filename) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/** Triggers a download from an in-memory string (for per-track exports). */
function triggerBlobDownload(text, filename, mimeType) {
  const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
  triggerDownload(url, filename);
  URL.revokeObjectURL(url);
}
