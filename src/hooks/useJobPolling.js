// Hook: polls /process/:jobId/status with retry logic and a timeout.
import { useEffect, useState } from 'react';
import { getJobStatus } from '../api/process.js';

const JOB_POLL_INTERVAL_MS = 2000;
const JOB_TIMEOUT_MS = 5 * 60 * 1000;
const MAX_POLL_RETRIES = 3;
const TERMINAL_STATUSES = ['done', 'error'];

/**
 * Polls the job-status endpoint for `jobId` and manages the resulting state.
 * Resets automatically when `jobId` changes (new job started).
 *
 * Returns:
 * - `jobStatus`  — `{ status, result?, error? }` or null while pending
 * - `setJobStatus` — setter so the caller can record a submit-time error
 * - `pollError`  — string when polling gave up after MAX_POLL_RETRIES or timeout
 * - `isActive`   — true while the job is in-flight (use to gate the Process button)
 * - `retry`      — restart polling for the same jobId after a pollError
 *
 * @param {string | null} jobId
 * @returns {{ jobStatus, setJobStatus, pollError, isActive: boolean, retry: () => void }}
 */
export function useJobPolling(jobId) {
  const [jobStatus, setJobStatus] = useState(null);
  const [pollError, setPollError] = useState(null);
  const [pollTrigger, setPollTrigger] = useState(0);

  useEffect(function poll() {
    if (!jobId) return;

    let cancelled = false;
    let failCount = 0;
    const startedAt = Date.now();
    let timerId;

    async function checkOnce() {
      if (cancelled) return;

      if (Date.now() - startedAt >= JOB_TIMEOUT_MS) {
        setPollError('The job is taking too long — it may still be running on the server.');
        return;
      }

      try {
        const status = await getJobStatus(jobId);
        if (cancelled) return;
        failCount = 0;
        setJobStatus(status);
        if (!TERMINAL_STATUSES.includes(status.status)) {
          timerId = setTimeout(checkOnce, JOB_POLL_INTERVAL_MS);
        }
      } catch (err) {
        if (cancelled) return;
        failCount += 1;
        if (failCount >= MAX_POLL_RETRIES) {
          setPollError(err.message || 'Could not reach the server.');
        } else {
          timerId = setTimeout(checkOnce, JOB_POLL_INTERVAL_MS);
        }
      }
    }

    checkOnce();

    return function cleanup() {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, [jobId, pollTrigger]);

  // Called from event handlers (not effects) so React batches the updates.
  function reset() {
    setJobStatus(null);
    setPollError(null);
  }

  function retry() {
    setPollError(null);
    setJobStatus(null);
    setPollTrigger(function bump(c) { return c + 1; });
  }

  const isActive = jobId !== null
    && pollError === null
    && (jobStatus === null || !TERMINAL_STATUSES.includes(jobStatus.status));

  return { jobStatus, setJobStatus, pollError, isActive, reset, retry };
}
