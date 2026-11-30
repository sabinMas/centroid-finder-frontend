// The geometry of the "PNG of the path" export: which points to join with lines, where the dots
// go, and how thick to draw them. Pure functions with no canvas or DOM, so the shapes are unit
// tested in plain Node.
//
// WHERE THIS FITS: src/components/export/trajectoryPng.js draws these shapes on a canvas over
// the video's first frame. It only executes the plan made here.

/**
 * @typedef {{ x: number, y: number, timestamp: number }} PathPoint
 * @typedef {{
 *   lines: PathPoint[][],
 *   dots: PathPoint[],
 *   start: PathPoint | null,
 *   end: PathPoint | null,
 *   lineWidth: number,
 *   dotRadius: number,
 * }} TrajectoryPlan
 */

/**
 * Splits the rows into runs of consecutive found points. A not-found row ends a run, so the
 * drawn line breaks where the object was lost instead of suggesting it moved in a straight
 * line across the gap.
 *
 * @param {import('./parseCsv.js').TrackRow[]} rows
 * @returns {PathPoint[][]} each run in time order; a single found point is a run of one
 */
export function splitIntoRuns(rows) {
  const runs = [];
  let currentRun = [];
  rows.forEach(function addRow(row) {
    if (row.found) {
      currentRun.push({ x: row.x, y: row.y, timestamp: row.timestamp });
    } else if (currentRun.length > 0) {
      runs.push(currentRun);
      currentRun = [];
    }
  });
  if (currentRun.length > 0) runs.push(currentRun);
  return runs;
}

/**
 * Picks line and dot sizes that scale with the frame, so the path is visible on a small
 * video and not enormous on a 4K one.
 *
 * @param {number} frameWidth - the frame's width in pixels
 * @returns {{ lineWidth: number, dotRadius: number }}
 */
export function strokeSizesForWidth(frameWidth) {
  return {
    lineWidth: Math.max(2, Math.round(frameWidth / 400)),
    dotRadius: Math.max(3, Math.round(frameWidth / 250)),
  };
}

/**
 * Works out everything to draw. Rows where the color was not found are skipped entirely.
 *
 * @param {import('./parseCsv.js').TrackRow[]} rows
 * @param {number} frameWidth - the frame's width in pixels (sets the sizes)
 * @returns {TrajectoryPlan} `lines` are runs of two or more points to join; `dots` is every
 *   found point; `start` and `end` are the first and last found points (null when none)
 */
export function planTrajectory(rows, frameWidth) {
  const runs = splitIntoRuns(rows);
  const dots = runs.flat();
  return {
    // A run of one point has nothing to join, it only gets a dot.
    lines: runs.filter(function hasSegment(run) { return run.length >= 2; }),
    dots,
    start: dots.length > 0 ? dots[0] : null,
    end: dots.length > 0 ? dots[dots.length - 1] : null,
    ...strokeSizesForWidth(frameWidth),
  };
}
