// Turns parsed results rows into JSON text for the "JSON" export. Pure function, no browser
// APIs, so it is unit tested in plain Node. See parseCsv.js for where the rows come from.

/**
 * Formats rows as a JSON array: `[{ "timestamp": 0.5, "x": 12, "y": 40, "found": true }, ...]`.
 * A not-found row keeps its -1 coordinates and has `"found": false`.
 *
 * @param {import('./parseCsv.js').TrackRow[]} rows
 * @returns {string} pretty-printed JSON (two-space indent), ending with a newline
 */
export function toJson(rows) {
  const objects = rows.map(function toObject(row) {
    return { timestamp: row.timestamp, x: row.x, y: row.y, found: row.found };
  });
  return `${JSON.stringify(objects, null, 2)}\n`;
}
