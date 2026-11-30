// Reads the results file the Java processor writes. Everything else in src/lib/export/ turns
// the rows produced here into another format, so this is where the file format is understood.
//
// THE FORMAT (the backend contract, see the "JAR contract" in CLAUDE.md): one row per sampled
// frame, "timestamp,x,y", no header row. The timestamp is in seconds with two decimals. When
// nothing in the frame matched the color the row is "timestamp,-1,-1".
//
// WHERE THIS FITS: src/components/export/ExportMenu.jsx downloads the CSV from the backend,
// calls parseCsv on the text, and hands the rows to toJson, toTsv or trajectory.

/**
 * @typedef {{ timestamp: number, x: number, y: number, found: boolean }} TrackRow
 *   `found` is false for a "-1,-1" row (the color was not in that frame). x and y keep the
 *   file's own values, so a not-found row still has -1 and -1.
 */

/**
 * Parses the text of a results CSV into rows.
 *
 * Handles a trailing newline, Windows line endings (CRLF) and blank lines. An empty file gives
 * an empty list. A row that is not three numbers throws an Error naming the line, because a
 * silently dropped row would make an export quietly wrong.
 *
 * @param {string} text - the contents of the CSV
 * @returns {TrackRow[]}
 * @throws {Error} when a row does not have the form "timestamp,x,y" with three numbers
 */
export function parseCsv(text) {
  const rows = [];
  const lines = String(text).split(/\r?\n/);

  lines.forEach(function readLine(line, index) {
    if (line.trim() === '') return;

    const parts = line.split(',');
    const numbers = parts.map(function toNumber(part) {
      return part.trim() === '' ? NaN : Number(part);
    });
    if (parts.length !== 3 || !numbers.every(Number.isFinite)) {
      throw new Error(`Line ${index + 1} of the results file is not in the form "timestamp,x,y".`);
    }

    const [timestamp, x, y] = numbers;
    rows.push({ timestamp, x, y, found: !(x === -1 && y === -1) });
  });

  return rows;
}
