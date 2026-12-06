// Shows the state of a backend processing job (in progress, done, or failed).
// When done: mode jobs (result is {tracks, summary}) show TrackResultsPanel; legacy jobs
// (result is a plain CSV path) show the Download CSV button and ExportMenu.
import { Alert, Button, LinearProgress, Stack } from '@mui/material';
import { ExportMenu } from './export/ExportMenu.jsx';
import { isSafeResultLink, isTrackResult } from '../lib/resultLink.js';
import { TrackResultsPanel } from './TrackResultsPanel.jsx';

/**
 * Displays the current status of a processing job and the result when done.
 *
 * @param {{
 *   status: 'processing' | 'done' | 'error' | null,
 *   result?: string | { tracks: string, summary: string },
 *   error?: string,
 *   filename?: string,
 * }} props
 *   `filename` is the processed video, which the results player for a mode job plays back.
 */
export function JobStatusPanel({ status, result, error, filename }) {
  if (!status) return null;

  if (status === 'processing') {
    return (
      <Stack spacing={1}>
        <Alert severity="info">Processing video...</Alert>
        <LinearProgress />
      </Stack>
    );
  }

  if (status === 'error') {
    return <Alert severity="error">{error || "The job failed, but the server did not say why."}</Alert>;
  }

  // Mode job: result is { tracks, summary }
  if (isTrackResult(result)) {
    return <TrackResultsPanel result={result} filename={filename} />;
  }

  // Legacy job: result is a plain CSV path
  if (!isSafeResultLink(result)) {
    return <Alert severity="error">The server finished the job but sent an invalid result link.</Alert>;
  }

  return (
    <Alert
      severity="success"
      action={
        <Stack direction="row" spacing={1}>
          <Button color="inherit" size="small" href={result} target="_blank" rel="noreferrer">
            Download CSV
          </Button>
          <ExportMenu resultLink={result} />
        </Stack>
      }
    >
      Processing complete.
    </Alert>
  );
}
