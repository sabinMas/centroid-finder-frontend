// Draws the "PNG of the path" export: the video's first frame with the tracked path on top.
// Browser-only (canvas and Image). All the decisions about what to draw are made by the pure
// planTrajectory() in src/lib/export/trajectory.js; this file only executes that plan.

import { planTrajectory } from '../../lib/export/trajectory.js';

const PATH_COLOR = '#ff1744';
const START_COLOR = '#00c853';
const END_COLOR = '#2979ff';

/**
 * Loads an image from a URL.
 *
 * @param {string} url
 * @returns {Promise<HTMLImageElement>}
 */
function loadImage(url) {
  return new Promise(function waitForImage(resolve, reject) {
    const image = new Image();
    image.onload = function onLoad() { resolve(image); };
    image.onerror = function onError() {
      reject(new Error("Could not load the video's first frame for the picture."));
    };
    image.src = url;
  });
}

/**
 * Makes the PNG: the first frame at its natural size, a line through each run of found points,
 * a dot on every found point, a green dot where the path starts and a blue one where it ends.
 * Rows where the color was not found are skipped.
 *
 * @param {string} frameUrl - the first-frame image (see api/thumbnail.js)
 * @param {import('../../lib/export/parseCsv.js').TrackRow[]} rows
 * @returns {Promise<Blob>} the PNG file
 * @throws {Error} if the frame cannot be loaded or the picture cannot be encoded
 */
export async function renderTrajectoryPng(frameUrl, rows) {
  const frame = await loadImage(frameUrl);
  const canvas = document.createElement('canvas');
  canvas.width = frame.naturalWidth;
  canvas.height = frame.naturalHeight;
  const context = canvas.getContext('2d');
  context.drawImage(frame, 0, 0);

  const plan = planTrajectory(rows, canvas.width);

  context.lineWidth = plan.lineWidth;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.strokeStyle = PATH_COLOR;
  plan.lines.forEach(function drawRun(run) {
    context.beginPath();
    context.moveTo(run[0].x, run[0].y);
    run.slice(1).forEach(function lineToPoint(point) {
      context.lineTo(point.x, point.y);
    });
    context.stroke();
  });

  function drawDot(point, color, radius) {
    context.beginPath();
    context.arc(point.x, point.y, radius, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  }
  plan.dots.forEach(function drawPathDot(point) { drawDot(point, PATH_COLOR, plan.dotRadius); });
  // The start and end are drawn last and a little larger, so they stay visible on top.
  const markerRadius = Math.round(plan.dotRadius * 1.6);
  if (plan.start) drawDot(plan.start, START_COLOR, markerRadius);
  if (plan.end) drawDot(plan.end, END_COLOR, markerRadius);

  return new Promise(function encode(resolve, reject) {
    canvas.toBlob(function onBlob(blob) {
      if (blob) resolve(blob);
      else reject(new Error('Could not create the PNG.'));
    }, 'image/png');
  });
}
