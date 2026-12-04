// Parses the tracks CSV that TrackingApp writes (M1-B2 format, see docs/planning/tracksFormat.md).
// Unlike the legacy parseCsv, this file HAS a header row and 11 columns.

/**
 * @typedef {{
 *   timestamp: number,
 *   frame: number,
 *   trackId: number,
 *   label: string,
 *   confidence: number,
 *   x: number,
 *   y: number,
 *   boxX: number,
 *   boxY: number,
 *   boxW: number,
 *   boxH: number,
 * }} TrackDetection
 */

const EXPECTED_HEADER = 'timestamp,frame,track_id,label,confidence,x,y,box_x,box_y,box_w,box_h';

/**
 * Parses the text of a tracks CSV into an array of detections.
 *
 * The first line must be the standard header; any other header value throws. Blank lines are
 * skipped. A row that cannot be parsed throws an Error naming the line.
 *
 * @param {string} text - the full CSV text including the header line
 * @returns {TrackDetection[]}
 * @throws {Error} when the header is missing or a row cannot be parsed
 */
export function parseTracksCsv(text) {
  const lines = String(text).split(/\r?\n/);
  const rows = [];
  let seenHeader = false;

  lines.forEach(function readLine(line, index) {
    if (line.trim() === '') return;

    if (!seenHeader) {
      if (line.trim() !== EXPECTED_HEADER) {
        throw new Error(
          `Line 1 must be the header "${EXPECTED_HEADER}" but got "${line.trim()}".`
        );
      }
      seenHeader = true;
      return;
    }

    const parts = line.split(',');
    if (parts.length !== 11) {
      throw new Error(
        `Line ${index + 1} has ${parts.length} columns (expected 11): "${line}".`
      );
    }

    const [timestamp, frame, trackId, label, confidence, x, y, boxX, boxY, boxW, boxH] = parts;
    const nums = [timestamp, frame, trackId, confidence, x, y, boxX, boxY, boxW, boxH].map(Number);
    if (nums.some(Number.isNaN)) {
      throw new Error(`Line ${index + 1} contains a non-numeric value: "${line}".`);
    }

    rows.push({
      timestamp: nums[0],
      frame: nums[1],
      trackId: nums[2],
      label: label.trim(),
      confidence: nums[3],
      x: nums[4],
      y: nums[5],
      boxX: nums[6],
      boxY: nums[7],
      boxW: nums[8],
      boxH: nums[9],
    });
  });

  return rows;
}

/**
 * Filters detections to those belonging to one track and re-serializes them as a CSV
 * (with the standard header), ready to trigger a file download.
 *
 * @param {TrackDetection[]} detections - all rows from the full tracks CSV
 * @param {number} trackId - the track to keep
 * @returns {string} a CSV string with one header row and one row per kept detection
 */
export function trackToCsv(detections, trackId) {
  const rows = detections.filter(function matchTrack(d) { return d.trackId === trackId; });
  const lines = [EXPECTED_HEADER];
  rows.forEach(function appendRow(d) {
    lines.push(
      `${d.timestamp.toFixed(2)},${d.frame},${d.trackId},${d.label},${d.confidence.toFixed(2)},${d.x},${d.y},${d.boxX},${d.boxY},${d.boxW},${d.boxH}`
    );
  });
  return lines.join('\n');
}
