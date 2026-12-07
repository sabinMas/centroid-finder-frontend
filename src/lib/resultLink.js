// Checks result values the server returns for finished jobs before they go into hrefs or fetches.
// Two shapes exist:
//   - Legacy / no-mode: a plain string "/results/<uuid>.csv"
//   - Mode jobs: an object { tracks: "/results/<uuid>.tracks.csv", summary: "/results/<uuid>.summary.json", annotated: "/results/<uuid>.annotated.mp4" | null }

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

/** Matches "/results/<uuid>.annotated.mp4". */
export const ANNOTATED_LINK_PATTERN =
  /^\/results\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.annotated\.mp4$/i;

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
 * Valid shape: `{ tracks: "/results/<uuid>.tracks.csv", summary: "/results/<uuid>.summary.json", annotated: string | null }`
 * `annotated` is optional for backward compat with older jobs that predate the annotated field.
 *
 * @param {unknown} result
 * @returns {result is { tracks: string, summary: string, annotated: string | null }}
 */
export function isTrackResult(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return false;
  const { tracks, summary, annotated } = /** @type {any} */ (result);
  if (typeof tracks !== 'string' || !TRACKS_LINK_PATTERN.test(tracks)) return false;
  if (typeof summary !== 'string' || !SUMMARY_LINK_PATTERN.test(summary)) return false;
  // annotated is present on new jobs: either a valid path or null; absent on old jobs
  if (annotated !== undefined && annotated !== null) {
    if (typeof annotated !== 'string' || !ANNOTATED_LINK_PATTERN.test(annotated)) return false;
  }
  return true;
}
