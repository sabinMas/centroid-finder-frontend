// Route: /preview/:filename
// Live preview of one video's thumbnail: the user tunes target color and threshold
// (computed in the browser by lib/centroid), then starts a backend processing job
// (api/process.js) and watches its status.
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, Container, Paper, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { getThumbnailUrl } from '../api/thumbnail.js';
import { startProcessingJob, getJobStatus } from '../api/process.js';
import { ThumbnailCanvas } from '../components/ThumbnailCanvas.jsx';
import { ThresholdSlider } from '../components/ThresholdSlider.jsx';
import { ColorPicker } from '../components/ColorPicker.jsx';
import { JobStatusPanel } from '../components/JobStatusPanel.jsx';
import { withLoading } from '../components/hoc/withLoading.jsx';
import { addRecentJob } from '../lib/recentJobs.js';

// Tuned against the sample Ensatina video: isolates the salamander from the red backdrop.
const DEFAULT_TARGET_COLOR_HEX = '4F080B';
const DEFAULT_THRESHOLD = 60;
const JOB_POLL_INTERVAL_MS = 2000;
const JOB_TIMEOUT_MS = 5 * 60 * 1000;  // stop polling after 5 minutes
const MAX_POLL_RETRIES = 3;             // consecutive failures before giving up
const TERMINAL_JOB_STATUSES = ['done', 'error'];

const JobStatusPanelWithLoading = withLoading(JobStatusPanel);

export function VideoPreview() {
  const { filename } = useParams();
  const navigate = useNavigate();
  const [targetColorHex, setTargetColorHex] = useState(DEFAULT_TARGET_COLOR_HEX);
  const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD);
  const [jobId, setJobId] = useState(null);
  const [jobStatus, setJobStatus] = useState(null);
  const [isSubmittingJob, setIsSubmittingJob] = useState(false);
  // Non-null when polling gives up after MAX_POLL_RETRIES failures or a timeout.
  const [pollError, setPollError] = useState(null);
  // Incrementing this re-runs the polling effect after a "Try again" click.
  const [pollTrigger, setPollTrigger] = useState(0);

  // True while a job is in flight and hasn't reached a terminal state or given up.
  const isJobActive = jobId !== null
    && pollError === null
    && (jobStatus === null || !TERMINAL_JOB_STATUSES.includes(jobStatus.status));

  useEffect(function pollJobStatus() {
    if (!jobId) return;

    let cancelled = false;
    let failCount = 0;
    const startedAt = Date.now();
    let timerId;

    async function poll() {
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
        if (!TERMINAL_JOB_STATUSES.includes(status.status)) {
          timerId = setTimeout(poll, JOB_POLL_INTERVAL_MS);
        }
      } catch (err) {
        if (cancelled) return;
        failCount += 1;
        if (failCount >= MAX_POLL_RETRIES) {
          setPollError(err.message || 'Could not reach the server.');
        } else {
          timerId = setTimeout(poll, JOB_POLL_INTERVAL_MS);
        }
      }
    }

    poll();

    return function cleanup() {
      cancelled = true;
      clearTimeout(timerId);
    };
  }, [jobId, pollTrigger]);

  async function handleProcessClick() {
    setIsSubmittingJob(true);
    setPollError(null);
    try {
      const { jobId: startedJobId } = await startProcessingJob(filename, targetColorHex, threshold);
      setJobStatus(null);
      setJobId(startedJobId);
      addRecentJob({
        filename,
        jobId: startedJobId,
        targetColorHex,
        threshold,
        startedAt: new Date().toISOString(),
      });
    } catch (error) {
      setJobStatus({ status: 'error', error: error.message });
    } finally {
      setIsSubmittingJob(false);
    }
  }

  function handlePollRetry() {
    setPollError(null);
    setJobStatus(null);
    setPollTrigger(function bump(c) { return c + 1; });
  }

  function handleBackClick() {
    navigate('/videos');
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Button startIcon={<ArrowBackIcon />} onClick={handleBackClick} sx={{ mb: 2 }}>
        Back to Videos
      </Button>
      <Typography variant="h4" gutterBottom>
        {filename}
      </Typography>
      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} sx={{ alignItems: { md: 'center' } }}>
          <ColorPicker valueHex={targetColorHex} onChange={setTargetColorHex} />
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <ThresholdSlider value={threshold} onChange={setThreshold} />
          </Box>
          <Button
            variant="contained"
            size="large"
            onClick={handleProcessClick}
            disabled={isSubmittingJob || isJobActive}
          >
            Process Video with These Settings
          </Button>
        </Stack>
      </Paper>
      <ThumbnailCanvas
        thumbnailUrl={getThumbnailUrl(filename)}
        targetColorHex={targetColorHex}
        threshold={threshold}
      />
      <Box sx={{ mt: 3 }}>
        <JobStatusPanelWithLoading
          loading={isSubmittingJob}
          status={jobStatus?.status ?? null}
          result={jobStatus?.result}
          error={jobStatus?.error}
        />
        {pollError && (
          <Box sx={{ mt: 2 }}>
            <Alert severity="error" sx={{ mb: 1 }}>
              {pollError}
            </Alert>
            <Button variant="outlined" onClick={handlePollRetry}>
              Try again
            </Button>
          </Box>
        )}
      </Box>
    </Container>
  );
}
