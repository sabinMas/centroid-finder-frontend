// Route: /preview/:filename
// Live preview of one video's thumbnail: the user tunes target color and threshold
// (computed in the browser by lib/centroid), then starts a backend processing job
// (api/process.js) and watches its status.
//
// When the `modes` feature flag is on, a mode gallery appears above the color controls.
// Each mode shows a settings panel (M1-F2):
//   color  — existing picker + slider + ThumbnailCanvas with color sampling
//   click  — BoxDrawCanvas to draw the initial tracking box
//   motion — info panel; plain first frame shown for reference
//   faces  — "blur faces" toggle (placeholder, wired in M3-B6); in-browser detection preview, or the plain frame
import { useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Container, Link, Paper, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { getThumbnailUrl } from '../api/thumbnail.js';
import { startProcessingJob } from '../api/process.js';
import { ThumbnailCanvas } from '../components/ThumbnailCanvas.jsx';
import { PlainFramePreview } from '../components/PlainFramePreview.jsx';
import { ThresholdSlider } from '../components/ThresholdSlider.jsx';
import { ColorPicker } from '../components/ColorPicker.jsx';
import { ModeGallery } from '../components/ModeGallery.jsx';
import { ClickModePanel } from '../components/settings/ClickModePanel.jsx';
import { FacesPreview } from '../components/FacesPreview.jsx';
import { MotionModePanel } from '../components/settings/MotionModePanel.jsx';
import { FacesModePanel } from '../components/settings/FacesModePanel.jsx';
import { ObjectsModePanel, CONFIDENCE_DEFAULT } from '../components/settings/ObjectsModePanel.jsx';
import { AnimalsModePanel } from '../components/settings/AnimalsModePanel.jsx';
import { CarsModePanel } from '../components/settings/CarsModePanel.jsx';
import { JobStatusPanel } from '../components/JobStatusPanel.jsx';
import { withLoading } from '../components/hoc/withLoading.jsx';
import { addRecentJob } from '../lib/recentJobs.js';
import { useJobPolling } from '../hooks/useJobPolling.js';
import { isValidColorHex, isValidThreshold, loadSettings } from '../lib/settings.js';
import { isEnabled } from '../lib/featureFlags.js';

const JobStatusPanelWithLoading = withLoading(JobStatusPanel);

/**
 * Route: `/preview/:filename`
 *
 * Shows the video's thumbnail so the user can tune `targetColorHex` and `threshold`
 * before submitting a backend processing job. Color and threshold can be pre-filled
 * via `?color=RRGGBB&threshold=N` URL params (validated against saved settings on
 * invalid input). Polls the job status after submission and stores each started job
 * in recent-jobs localStorage so the Jobs page can list it.
 *
 * @returns {JSX.Element}
 */
export function VideoPreview() {
  const { filename } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [targetColorHex, setTargetColorHex] = useState(function initColor() {
    const param = searchParams.get('color');
    if (isValidColorHex(param)) return param.toUpperCase();
    return loadSettings().defaultColorHex;
  });
  const [threshold, setThreshold] = useState(function initThreshold() {
    const param = searchParams.get('threshold');
    if (param) {
      const num = Number(param);
      if (Number.isInteger(num) && isValidThreshold(num)) return num;
    }
    return loadSettings().defaultThreshold;
  });
  const modesEnabled = isEnabled('modes');
  const [selectedMode, setSelectedMode] = useState(modesEnabled ? 'color' : null);
  const [box, setBox] = useState(null); // "x,y,w,h" for click mode
  const [objectsClasses, setObjectsClasses] = useState([]); // [] = all 80 classes
  const [objectsConfidence, setObjectsConfidence] = useState(CONFIDENCE_DEFAULT);
  const [animalsConfidence, setAnimalsConfidence] = useState(CONFIDENCE_DEFAULT);
  const [carsConfidence, setCarsConfidence] = useState(CONFIDENCE_DEFAULT);
  const [carsLine, setCarsLine] = useState(null); // "x1,y1,x2,y2" or null
  const isColorMode = !modesEnabled || selectedMode === 'color' || selectedMode === null;
  // Click mode cannot start without a box: the server rejects the job with a 400.
  const isMissingBox = modesEnabled && selectedMode === 'click' && !box;

  const [jobId, setJobId] = useState(null);
  const [isSubmittingJob, setIsSubmittingJob] = useState(false);

  const {
    jobStatus, setJobStatus, pollError,
    isActive: isJobActive, reset: resetPoll, retry: handlePollRetry,
  } = useJobPolling(jobId);

  async function handleProcessClick() {
    setIsSubmittingJob(true);
    try {
      const opts = selectedMode
        ? {
            mode: selectedMode,
            ...(selectedMode === 'click' && box ? { box } : {}),
            ...(selectedMode === 'objects' ? { classes: objectsClasses, confidence: objectsConfidence } : {}),
            ...(selectedMode === 'animals' ? { confidence: animalsConfidence } : {}),
            ...(selectedMode === 'cars' ? { confidence: carsConfidence, ...(carsLine ? { line: carsLine } : {}) } : {}),
          }
        : undefined;
      const { jobId: startedJobId } = await startProcessingJob(filename, targetColorHex, threshold, opts);
      resetPoll();
      setJobId(startedJobId);
      addRecentJob({
        filename,
        jobId: startedJobId,
        targetColorHex,
        threshold,
        ...(selectedMode ? { mode: selectedMode } : {}),
        startedAt: new Date().toISOString(),
      });
    } catch (error) {
      setJobStatus({ status: 'error', error: error.message });
    } finally {
      setIsSubmittingJob(false);
    }
  }

  function handleBackClick() {
    navigate('/videos');
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Button startIcon={<ArrowBackIcon />} onClick={handleBackClick} sx={{ mb: 2 }}>
        Back to Videos
      </Button>
      <Typography variant="h4" component="h1" gutterBottom>
        {filename}
      </Typography>
      {modesEnabled && (
        <Box sx={{ mb: 1 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Tracking mode
          </Typography>
          <ModeGallery selectedModeId={selectedMode} onSelect={setSelectedMode} />
        </Box>
      )}
      <Paper variant="outlined" sx={{ p: 2, mb: 1 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} sx={{ alignItems: { md: 'center' } }}>
          {isColorMode && (
            <>
              <ColorPicker valueHex={targetColorHex} onChange={setTargetColorHex} />
              <Box sx={{ flex: 1, minWidth: 200 }}>
                <ThresholdSlider value={threshold} onChange={setThreshold} />
              </Box>
            </>
          )}
          {modesEnabled && selectedMode === 'motion' && <MotionModePanel />}
          {modesEnabled && selectedMode === 'faces' && <FacesModePanel />}
          {modesEnabled && selectedMode === 'objects' && (
            <ObjectsModePanel
              classes={objectsClasses}
              confidence={objectsConfidence}
              onClassesChange={setObjectsClasses}
              onConfidenceChange={setObjectsConfidence}
            />
          )}
          {modesEnabled && selectedMode === 'animals' && (
            <AnimalsModePanel
              confidence={animalsConfidence}
              onConfidenceChange={setAnimalsConfidence}
            />
          )}
          {modesEnabled && selectedMode === 'cars' && (
            <CarsModePanel
              thumbnailUrl={getThumbnailUrl(filename)}
              confidence={carsConfidence}
              line={carsLine}
              onConfidenceChange={setCarsConfidence}
              onLineChange={setCarsLine}
            />
          )}
          <Button
            variant="contained"
            size="large"
            onClick={handleProcessClick}
            disabled={isSubmittingJob || isJobActive || isMissingBox}
            sx={{ ml: 'auto' }}
          >
            Process Video
          </Button>
        </Stack>
      </Paper>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 3 }}>
        {isColorMode
          ? <>Click the left frame to pick a color. Not sure what these settings do?{' '}
              <Link component={RouterLink} to="/help" variant="caption">See Help</Link></>
          : selectedMode === 'click'
            ? <>Drag a box on the frame below to mark the object to track.</>
            : selectedMode === 'cars'
              ? <>Draw a counting line in the panel above, or click Process Video without one.</>
              : <>Click Process Video when ready.</>}
      </Typography>
      {modesEnabled && selectedMode === 'click' ? (
        <ClickModePanel
          thumbnailUrl={getThumbnailUrl(filename)}
          box={box}
          onBoxChange={setBox}
        />
      ) : modesEnabled && selectedMode === 'faces' && isEnabled('webgpu') ? (
        <FacesPreview thumbnailUrl={getThumbnailUrl(filename)} />
      ) : isColorMode ? (
        <ThumbnailCanvas
          thumbnailUrl={getThumbnailUrl(filename)}
          targetColorHex={targetColorHex}
          threshold={threshold}
          onColorSample={setTargetColorHex}
        />
      ) : (
        <PlainFramePreview thumbnailUrl={getThumbnailUrl(filename)} />
      )}
      <Box sx={{ mt: 3 }}>
        <JobStatusPanelWithLoading
          loading={isSubmittingJob}
          status={jobStatus?.status ?? null}
          result={jobStatus?.result}
          error={jobStatus?.error}
          filename={filename}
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
