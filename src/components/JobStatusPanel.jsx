// Shows the state of a backend processing job (in progress, done, or failed). When the job is
// done it offers the original CSV download and the Export menu (JSON, TSV, PNG, see
// src/components/export/ExportMenu.jsx).
import { Alert, Button, LinearProgress, Stack } from '@mui/material';
import { ExportMenu } from './export/ExportMenu.jsx';
import { isSafeResultLink } from '../lib/resultLink.js';

/**
 * Displays the current status of a processing job, and a link to the result CSV plus the Export
 * menu once done. The link is only shown when it has the form /results/<uuid>.csv; anything
 * else is treated as a bad server response instead of being put in an href (and the Export menu
 * is not shown either, since it fetches that same link).
 *
 * @param {{ status: 'processing' | 'done' | 'error' | null, result?: string, error?: string }} props
 */
export function JobStatusPanel({ status, result, error }) {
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
