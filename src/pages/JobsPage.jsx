// OWNED BY onjamm-dev. See TASKS.md "onjamm's tasks" before editing.
// Route: /jobs
// Shows the jobs started from this browser, which the backend keeps under an anonymous cookie.
import { useEffect, useRef, useState } from 'react';
import { Alert, Container, Typography } from '@mui/material';
import { getJobs } from '../api/jobs.js';
import { isValidColorHex } from '../lib/settings.js';
import { isSafeResultLink } from '../lib/resultLink.js';
import { JobsTable } from '../components/JobsTable.jsx';

/** How often to re-fetch when any job is still processing (ms). */
const POLL_INTERVAL_MS = 5000;

/**
 * Converts an API job to the shape JobsTable expects.
 *
 * @param {object} job
 * @returns {import('../components/JobsTable.jsx').JobRow}
 */
function normalizeApiJob(job) {
  return {
    jobId: job.jobId,
    filename: job.filename,
    colorHex: isValidColorHex(job.targetColor) ? job.targetColor.toUpperCase() : null,
    threshold: job.threshold,
    status: job.status,
    result: isSafeResultLink(job.result) ? job.result : null,
    createdAt: job.createdAt,
  };
}

/**
 * Shows the jobs started from this browser in a table, refreshing while any are processing.
 * There is no sign-in: the server ties jobs to an anonymous cookie that lasts 30 days.
 *
 * @returns {JSX.Element}
 */
export function JobsPage() {
  const [rows, setRows] = useState([]);
  const [fetchStatus, setFetchStatus] = useState('loading');
  const [fetchError, setFetchError] = useState(null);
  const [pollError, setPollError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  const hasProcessingRef = useRef(false);
  // True once we've received at least one successful response — background polls failing after
  // this point should not replace the table.
  const hasLoadedRef = useRef(false);

  useEffect(function fetchAndScheduleRefresh() {
    let cancelled = false;
    let timeoutId;

    getJobs()
      .then(function onSuccess(list) {
        if (cancelled) return;
        hasLoadedRef.current = true;
        setPollError(null);
        const normalized = list.map(normalizeApiJob);
        setRows(normalized);
        setFetchStatus(normalized.length === 0 ? 'empty' : 'success');
        setFetchError(null);

        const hasProcessing = normalized.some(function isProcessing(r) { return r.status === 'processing'; });
        hasProcessingRef.current = hasProcessing;

        if (hasProcessing && !document.hidden) {
          timeoutId = setTimeout(function poll() {
            if (!cancelled) setRetryCount(function inc(c) { return c + 1; });
          }, POLL_INTERVAL_MS);
        }
      })
      .catch(function onError(err) {
        if (cancelled) return;
        if (hasLoadedRef.current) {
          // Background poll failed — keep the table and show a dismissible banner.
          setPollError(err.message ?? 'Failed to refresh jobs');
        } else {
          setFetchStatus('error');
          setFetchError(err.message ?? 'Failed to load jobs');
        }
      });

    function onVisibilityChange() {
      if (!document.hidden && hasProcessingRef.current) {
        clearTimeout(timeoutId);
        setRetryCount(function inc(c) { return c + 1; });
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange);

    return function cleanup() {
      cancelled = true;
      clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryCount]);

  function handleRetry() {
    hasLoadedRef.current = false;
    setFetchStatus('loading');
    setFetchError(null);
    setRetryCount(function inc(c) { return c + 1; });
  }

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Jobs
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Your jobs are kept in this browser for 30 days.
      </Typography>
      {pollError && (
        <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setPollError(null)}>
          {pollError}
        </Alert>
      )}
      <JobsTable
        rows={rows}
        loading={fetchStatus === 'loading'}
        error={fetchStatus === 'error' ? (fetchError ?? 'Failed to load jobs') : null}
        onRetry={handleRetry}
      />
    </Container>
  );
}
