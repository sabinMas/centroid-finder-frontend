// Names for the files the export menu downloads, and the job id taken from a results link.
// Pure functions, unit tested in plain Node.

const RESULT_LINK_ID_PATTERN = /^\/results\/([0-9a-f-]{36})\.csv$/i;

/**
 * Pulls the job id out of a results link such as "/results/<uuid>.csv".
 *
 * @param {string} resultLink
 * @returns {string | null} the uuid, or null when the link is not in that form
 */
export function jobIdFromResultLink(resultLink) {
  const match = RESULT_LINK_ID_PATTERN.exec(resultLink);
  return match ? match[1] : null;
}

/**
 * Builds the download name: `<video>-<jobId>.<extension>`. The video's own extension is dropped
 * ("salamander1.mp4" becomes "salamander1"), and any character that is awkward in a file name
 * is replaced with "_".
 *
 * @param {string} videoFilename - for example "salamander1.mp4"
 * @param {string} jobId
 * @param {string} extension - without the dot, for example "json"
 * @returns {string} for example "salamander1-3f2b8c1e-....json"
 */
export function exportFileName(videoFilename, jobId, extension) {
  const lastDot = videoFilename.lastIndexOf('.');
  const baseName = lastDot > 0 ? videoFilename.slice(0, lastDot) : videoFilename;
  const safeBaseName = baseName.replace(/[^A-Za-z0-9._-]/g, '_') || 'video';
  return `${safeBaseName}-${jobId}.${extension}`;
}
