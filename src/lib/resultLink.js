// Checks result values the server returns for finished jobs before they go into hrefs or fetches.
// Two shapes exist:
//   - Legacy / no-mode: a plain string "/results/<uuid>.csv"
//   - Mode jobs: an object { tracks: "/results/<uuid>.tracks.csv", summary: "/results/<uuid>.summary.json" }

/**
 * Matches "/results/<job uuid>.csv" exactly. Capture group 1 is the job uuid. The export code
 * reuses this so the two places that read a result link cannot disagree.
 */
export const RESULT_LINK_PATTERN =
  /^\/results\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.csv$/i;

/** Matches "/results/<uuid>.tracks.csv". Capture group 1 is the uuid. */
export const TRACKS_LINK_PATTERN =
  /^\/results\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.tracks\.csv$/i;

/** Matches "/results/<uuid>.summary.json". */
const SUMMARY_LINK_PATTERN =
  /^\/results\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.summary\.json$/i;

/**
 * Says whether a result link is safe to use as a download href. A value such as
 * "javascript:..." or "https://elsewhere.example/x.csv" is rejected, so a wrong or
 * tampered response cannot send the user anywhere else.
 *
 * @param {unknown} result - the `result` field of a finished job's status
 * @returns {boolean} true only for "/results/<uuid>.csv"
 */
export function isSafeResultLink(result) {
  return typeof result === 'string' && RESULT_LINK_PATTERN.test(result);
}

/**
 * Says whether a result is a valid mode-job track result object.
 * Valid shape: `{ tracks: "/results/<uuid>.tracks.csv", summary: "/results/<uuid>.summary.json" }`
 *
 * @param {unknown} result
 * @returns {result is { tracks: string, summary: string }}
 */
export function isTrackResult(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return false;
  const { tracks, summary } = /** @type {any} */ (result);
  return (
    typeof tracks === 'string' && TRACKS_LINK_PATTERN.test(tracks) &&
    typeof summary === 'string' && SUMMARY_LINK_PATTERN.test(summary)
  );
}
