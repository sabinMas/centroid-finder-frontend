// Turns parsed results rows into tab-separated text for the "TSV" export. Pure function, no
// browser APIs. See parseCsv.js for where the rows come from.

/**
 * Formats rows as TSV with a header row: `timestamp<TAB>x<TAB>y`. Unlike the original CSV
 * this file has a header, which is what spreadsheet programs expect. Rows where the color was
 * not found keep their -1 values as they are. Timestamps are written with two decimals, like
 * the CSV.
 *
 * @param {import('./parseCsv.js').TrackRow[]} rows
 * @returns {string} the TSV text, ending with a newline
 */
export function toTsv(rows) {
  const lines = ['timestamp\tx\ty'];
  rows.forEach(function addRow(row) {
    lines.push(`${row.timestamp.toFixed(2)}\t${row.x}\t${row.y}`);
  });
  return `${lines.join('\n')}\n`;
}
