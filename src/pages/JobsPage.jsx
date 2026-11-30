// OWNED BY onjamm-dev. See TASKS.md "onjamm's tasks" before editing.
// Route: /jobs
// Shows the signed-in user's jobs from the backend, or the guest's local recent jobs.
import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Container, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { getJobs } from '../api/jobs.js';
import { useAuth } from '../context/AuthContext.jsx';
import { isValidColorHex } from '../lib/settings.js';
import { isSafeResultLink } from '../lib/resultLink.js';
import { loadRecentJobs } from '../lib/recentJobs.js';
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
 * Converts a local recent job to the shape JobsTable expects (no live status or result).
 *
 * @param {import('../lib/recentJobs.js').RecentJob} job
 * @returns {import('../components/JobsTable.jsx').JobRow}
 */
function normalizeRecentJob(job) {
  return {
    jobId: job.jobId,
    filename: job.filename,
    colorHex: isValidColorHex(job.targetColorHex) ? job.targetColorHex.toUpperCase() : null,
    threshold: job.threshold,
    status: null,
    result: null,
    createdAt: job.startedAt,
  };
}

/**
 * Shows the signed-in user's saved jobs in a table with auto-refresh for in-progress rows.
 * Guests see a sign-in prompt and their locally saved recent jobs instead.
 *
 * @returns {JSX.Element}
 */
export function JobsPage() {
  const { user, loading: authLoading } = useAuth();

  if (authLoading) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }} aria-label="Loading jobs">
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  if (!user) {
    return <GuestView />;
  }

  return <SignedInView user={user} />;
}

/** Signed-in view: fetches jobs from the backend and polls while any are processing. */
function SignedInView({ user }) {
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
  }, [user, retryCount]);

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

/** Guest view: sign-in call-to-action above the local recent-jobs list. */
function GuestView() {
  const recentJobs = loadRecentJobs();
  const rows = recentJobs.map(normalizeRecentJob);

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Jobs
      </Typography>
      <Alert
        severity="info"
        sx={{ mb: 3 }}
        action={
          <Button component={RouterLink} to="/sign-in" size="small" color="inherit">
            Sign in
          </Button>
        }
      >
        Sign in to see jobs saved to your account across all devices.
      </Alert>
      {rows.length > 0 && (
        <>
          <Typography variant="h6" gutterBottom>
            Recent jobs on this device
          </Typography>
          <JobsTable rows={rows} loading={false} error={null} onRetry={null} />
        </>
      )}
      {rows.length === 0 && (
        <Typography color="text.secondary">
          No recent jobs on this device.
        </Typography>
      )}
    </Container>
  );
}
