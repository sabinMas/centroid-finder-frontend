import { fetchJson } from './client.js';

/**
 * Submits a video for backend processing.
 *
 * Without `mode` (or with `mode: 'color'`): color-tracking job, requires `targetColorHex`
 * and `threshold`.  With `mode: 'click'`: CSRT tracking job, requires `box` ("x,y,w,h").
 * Future modes from the catalog may pass other params via `extra`.
 *
 * @param {string} filename - the video's filename
 * @param {string} targetColorHex - 6-digit hex color without "#" (color mode)
 * @param {number} threshold - binarization threshold (color mode)
 * @param {{ mode?: string, box?: string, classes?: string[], confidence?: number, line?: string }} [opts]
 * @returns {Promise<{jobId: string}>} the created job's id
 */
export function startProcessingJob(filename, targetColorHex, threshold, opts = {}) {
  const { mode, box, classes, confidence, line } = opts;
  const params = new URLSearchParams();
  if (mode) {
    params.set('mode', mode);
    if (mode === 'click' && box) {
      params.set('box', box);
    } else if (mode === 'objects') {
      if (classes && classes.length > 0) params.set('classes', classes.join(','));
      if (confidence !== undefined) params.set('confidence', String(confidence));
    } else if (mode === 'animals') {
      if (confidence !== undefined) params.set('confidence', String(confidence));
    } else if (mode === 'cars') {
      if (confidence !== undefined) params.set('confidence', String(confidence));
      if (line) params.set('line', line);
    } else {
      params.set('targetColor', targetColorHex);
      params.set('threshold', String(threshold));
    }
  } else {
    params.set('targetColor', targetColorHex);
    params.set('threshold', String(threshold));
  }
  return fetchJson(`/process/${encodeURIComponent(filename)}?${params}`, { method: 'POST' });
}

/**
 * Fetches the current status of a processing job.
 *
 * @param {string} jobId - the job id returned by startProcessingJob
 * @returns {Promise<{status: 'processing'} | {status: 'done', result: string} | {status: 'error', error: string}>}
 */
export function getJobStatus(jobId) {
  return fetchJson(`/process/${encodeURIComponent(jobId)}/status`);
}
