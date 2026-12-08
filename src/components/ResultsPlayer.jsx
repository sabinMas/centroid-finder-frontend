// Plays back a video with bounding boxes and track ids drawn on a canvas overlay,
// synced to the timestamps in the tracks CSV.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, CircularProgress, Typography } from '@mui/material';
import { parseTracksCsv } from '../lib/export/parseTracksCsv.js';

/** How many seconds of tolerance either side of the video time when picking CSV rows. */
const FRAME_WINDOW = 0.4;

/** Hue values assigned round-robin to track ids so each object has a stable colour. */
const TRACK_HUES = [0, 210, 120, 45, 270, 180, 330, 90];

/**
 * Returns the CSS colour string for a given track id.
 *
 * @param {number} trackId
 * @returns {string}
 */
function trackColor(trackId) {
  const hue = TRACK_HUES[(trackId - 1) % TRACK_HUES.length];
  return `hsl(${hue}, 90%, 55%)`;
}

/**
 * Finds the rows in the parsed CSV that are closest to the given video time.
 * All detections within {@link FRAME_WINDOW} seconds of the nearest sampled timestamp
 * are returned, so every object visible at that moment is included.
 *
 * @param {import('../lib/export/parseTracksCsv.js').TrackDetection[]} rows
 * @param {number} currentTime - seconds
 * @returns {import('../lib/export/parseTracksCsv.js').TrackDetection[]}
 */
function detectionsAtTime(rows, currentTime) {
  if (rows.length === 0) return [];

  // Find the timestamp in the CSV that is closest to the current playback time.
  let best = rows[0].timestamp;
  let bestDist = Math.abs(rows[0].timestamp - currentTime);
  for (const row of rows) {
    const d = Math.abs(row.timestamp - currentTime);
    if (d < bestDist) { bestDist = d; best = row.timestamp; }
  }

  if (bestDist > FRAME_WINDOW) return [];
  return rows.filter(function withinWindow(r) { return Math.abs(r.timestamp - best) < 0.001; });
}

/**
 * Draws the detections for the current frame onto the canvas.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../lib/export/parseTracksCsv.js').TrackDetection[]} detections
 * @param {number} scaleX - pixels per CSV-pixel horizontally
 * @param {number} scaleY - pixels per CSV-pixel vertically
 */
function drawDetections(ctx, detections, scaleX, scaleY) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.lineWidth = 2;
  ctx.font = 'bold 13px sans-serif';
  ctx.textBaseline = 'bottom';

  for (const d of detections) {
    const color = trackColor(d.trackId);
    const x = d.boxX * scaleX;
    const y = d.boxY * scaleY;
    const w = d.boxW * scaleX;
    const h = d.boxH * scaleY;

    // Box
    ctx.strokeStyle = color;
    ctx.strokeRect(x, y, w, h);

    // Label background + text
    const label = `${d.trackId} ${d.label}`;
    const textWidth = ctx.measureText(label).width;
    const textHeight = 16;
    const labelY = Math.max(y, textHeight);

    ctx.fillStyle = color;
    ctx.fillRect(x - 1, labelY - textHeight, textWidth + 6, textHeight);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, x + 2, labelY);
  }
}

/**
 * A video player with a canvas overlay that draws bounding boxes and track ids from the
 * tracks CSV, synced to the video's current playback time.
 *
 * The video is served from `/videos/:filename`; a proxy entry in `vite.config.js` forwards
 * that to the Express backend in development. The tracks CSV is fetched from `tracksUrl`.
 *
 * @param {{
 *   filename: string,
 *   tracksUrl: string,
 *   videoWidth?: number,
 *   videoHeight?: number,
 * }} props
 */
export function ResultsPlayer({ filename, tracksUrl, videoWidth, videoHeight }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [rows, setRows] = useState(null);
  const [csvError, setCsvError] = useState(null);
  const [videoSize, setVideoSize] = useState(
    videoWidth && videoHeight ? { w: videoWidth, h: videoHeight } : null
  );

  // Fetch and parse the tracks CSV once
  useEffect(function fetchTracks() {
    let cancelled = false;
    fetch(tracksUrl)
      .then(function checkOk(res) {
        if (!res.ok) throw new Error(`Server returned ${res.status}`);
        return res.text();
      })
      .then(function parseCsv(text) {
        if (!cancelled) setRows(parseTracksCsv(text));
      })
      .catch(function onError(err) {
        if (!cancelled) setCsvError(err.message);
      });
    return function cancel() { cancelled = true; };
  }, [tracksUrl]);

  // When the video metadata loads, record the natural dimensions so we can scale boxes
  const handleVideoMetadata = useCallback(function onMetadata() {
    const v = videoRef.current;
    if (v) setVideoSize({ w: v.videoWidth, h: v.videoHeight });
  }, []);

  // On every timeupdate, redraw the overlay canvas
  const handleTimeUpdate = useCallback(function onTimeUpdate() {
    if (!rows || !canvasRef.current || !videoRef.current || !videoSize) return;
    const v = videoRef.current;
    const c = canvasRef.current;

    // Keep canvas display size in sync with the video element
    const rect = v.getBoundingClientRect();
    if (c.width !== Math.round(rect.width) || c.height !== Math.round(rect.height)) {
      c.width  = Math.round(rect.width);
      c.height = Math.round(rect.height);
    }

    const scaleX = c.width  / videoSize.w;
    const scaleY = c.height / videoSize.h;
    const ctx = c.getContext('2d');
    drawDetections(ctx, detectionsAtTime(rows, v.currentTime), scaleX, scaleY);
  }, [rows, videoSize]);

  // Clear the overlay when the video is reset or seeked to avoid stale boxes
  const handleSeeked = useCallback(function onSeeked() {
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    handleTimeUpdate();
  }, [handleTimeUpdate]);

  if (csvError) {
    return (
      <Alert severity="warning" sx={{ mb: 2 }}>
        Could not load tracks for playback: {csvError}
      </Alert>
    );
  }

  const videoSrc = `/videos/${encodeURIComponent(filename)}`;

  return (
    <Box sx={{ position: 'relative', mb: 2 }}>
      {!rows && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <CircularProgress size={14} />
          <Typography variant="caption" color="text.secondary">Loading tracks for playback…</Typography>
        </Box>
      )}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video
        ref={videoRef}
        src={videoSrc}
        controls
        style={{ display: 'block', width: '100%', maxHeight: '60vh', background: '#000' }}
        onLoadedMetadata={handleVideoMetadata}
        onTimeUpdate={handleTimeUpdate}
        onSeeked={handleSeeked}
      />
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      />
    </Box>
  );
}
