// Unit tests for src/lib/export/: reading the results CSV and turning it into JSON, TSV, the
// plan for the path picture, and download file names. All of it is pure, so no browser is
// needed. The CSV tests cover the awkward inputs a real results file can have.

import { expect } from 'chai';
import { parseCsv } from '../../src/lib/export/parseCsv.js';
import { toJson } from '../../src/lib/export/toJson.js';
import { toTsv } from '../../src/lib/export/toTsv.js';
import { exportFileName, jobIdFromResultLink } from '../../src/lib/export/fileName.js';
import { planTrajectory, splitIntoRuns, strokeSizesForWidth } from '../../src/lib/export/trajectory.js';

const JOB_ID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

/** A row the way parseCsv produces it. */
function row(timestamp, x, y) {
  return { timestamp, x, y, found: !(x === -1 && y === -1) };
}

describe('parseCsv', () => {
  it('reads timestamp, x and y from each line', () => {
    expect(parseCsv('0.00,12,40\n0.50,15,44\n')).to.deep.equal([row(0, 12, 40), row(0.5, 15, 44)]);
  });

  it('marks a "-1,-1" row as not found and keeps its values', () => {
    const [notFound] = parseCsv('1.00,-1,-1');
    expect(notFound).to.deep.equal({ timestamp: 1, x: -1, y: -1, found: false });
  });

  it('does not treat a row with only one -1 as not found', () => {
    expect(parseCsv('1.00,-1,5')[0].found).to.equal(true);
  });

  it('gives an empty list for an empty file', () => {
    expect(parseCsv('')).to.deep.equal([]);
  });

  it('gives an empty list for a file of only blank lines', () => {
    expect(parseCsv('\n\n  \n')).to.deep.equal([]);
  });

  it('accepts a missing trailing newline', () => {
    expect(parseCsv('0.00,1,2')).to.have.length(1);
  });

  it('accepts Windows (CRLF) line endings', () => {
    expect(parseCsv('0.00,1,2\r\n0.50,3,4\r\n')).to.deep.equal([row(0, 1, 2), row(0.5, 3, 4)]);
  });

  it('skips blank lines in the middle', () => {
    expect(parseCsv('0.00,1,2\n\n0.50,3,4\n')).to.have.length(2);
  });

  it('tolerates spaces around the numbers', () => {
    expect(parseCsv(' 0.50 , 7 , 8 ')[0]).to.deep.equal(row(0.5, 7, 8));
  });

  it('throws naming the line when a row has too few columns', () => {
    expect(() => parseCsv('0.00,1,2\n0.50,3\n')).to.throw('Line 2');
  });

  it('throws when a row has too many columns', () => {
    expect(() => parseCsv('0.00,1,2,9')).to.throw('Line 1');
  });

  it('throws when a value is not a number', () => {
    expect(() => parseCsv('0.00,abc,2')).to.throw('Line 1');
  });

  it('throws when a value is empty', () => {
    expect(() => parseCsv('0.00,,2')).to.throw('Line 1');
  });

  it('reads a header-less file like the one the Java processor writes', () => {
    const text = '0.00,100,200\n0.50,-1,-1\n1.00,110,205\n';
    expect(parseCsv(text).map((r) => r.found)).to.deep.equal([true, false, true]);
  });
});

describe('toJson', () => {
  it('writes an array of timestamp, x, y and found', () => {
    const parsed = JSON.parse(toJson([row(0.5, 12, 40)]));
    expect(parsed).to.deep.equal([{ timestamp: 0.5, x: 12, y: 40, found: true }]);
  });

  it('keeps not-found rows with found: false and their -1 values', () => {
    const parsed = JSON.parse(toJson([row(1, -1, -1)]));
    expect(parsed).to.deep.equal([{ timestamp: 1, x: -1, y: -1, found: false }]);
  });

  it('writes an empty array for no rows', () => {
    expect(JSON.parse(toJson([]))).to.deep.equal([]);
  });

  it('ends with a newline', () => {
    expect(toJson([row(0, 1, 2)]).endsWith('\n')).to.equal(true);
  });
});

describe('toTsv', () => {
  it('starts with a tab-separated header row', () => {
    expect(toTsv([]).split('\n')[0]).to.equal('timestamp\tx\ty');
  });

  it('writes one tab-separated line per row, with two-decimal timestamps', () => {
    expect(toTsv([row(0, 12, 40), row(0.5, 15, 44)])).to.equal('timestamp\tx\ty\n0.00\t12\t40\n0.50\t15\t44\n');
  });

  it('keeps -1 rows as they are', () => {
    expect(toTsv([row(1, -1, -1)])).to.equal('timestamp\tx\ty\n1.00\t-1\t-1\n');
  });

  it('is just the header for no rows', () => {
    expect(toTsv([])).to.equal('timestamp\tx\ty\n');
  });
});

describe('trajectory', () => {
  describe('splitIntoRuns', () => {
    it('joins consecutive found rows into one run', () => {
      const runs = splitIntoRuns([row(0, 1, 1), row(0.5, 2, 2), row(1, 3, 3)]);
      expect(runs).to.have.length(1);
      expect(runs[0].map((p) => p.x)).to.deep.equal([1, 2, 3]);
    });

    it('ends a run at a not-found row and starts a new one after it', () => {
      const runs = splitIntoRuns([row(0, 1, 1), row(0.5, -1, -1), row(1, 3, 3), row(1.5, 4, 4)]);
      expect(runs.map((run) => run.length)).to.deep.equal([1, 2]);
    });

    it('gives no runs when nothing was found', () => {
      expect(splitIntoRuns([row(0, -1, -1), row(0.5, -1, -1)])).to.deep.equal([]);
    });

    it('gives no runs for no rows', () => {
      expect(splitIntoRuns([])).to.deep.equal([]);
    });

    it('does not start with an empty run when the file starts with a not-found row', () => {
      const runs = splitIntoRuns([row(0, -1, -1), row(0.5, 5, 5)]);
      expect(runs).to.have.length(1);
    });

    it('keeps the timestamp on each point', () => {
      expect(splitIntoRuns([row(2.5, 7, 8)])[0][0]).to.deep.equal({ x: 7, y: 8, timestamp: 2.5 });
    });
  });

  describe('strokeSizesForWidth', () => {
    it('never goes below a visible minimum on a small frame', () => {
      expect(strokeSizesForWidth(100)).to.deep.equal({ lineWidth: 2, dotRadius: 3 });
    });

    it('grows with the frame width', () => {
      const small = strokeSizesForWidth(640);
      const large = strokeSizesForWidth(3840);
      expect(large.lineWidth).to.be.greaterThan(small.lineWidth);
      expect(large.dotRadius).to.be.greaterThan(small.dotRadius);
    });
  });

  describe('planTrajectory', () => {
    it('draws lines only for runs of two or more points, and a dot for every found point', () => {
      const plan = planTrajectory([row(0, 1, 1), row(0.5, 2, 2), row(1, -1, -1), row(1.5, 9, 9)], 640);
      expect(plan.lines).to.have.length(1);
      expect(plan.lines[0]).to.have.length(2);
      expect(plan.dots.map((p) => p.x)).to.deep.equal([1, 2, 9]);
    });

    it('skips not-found rows completely (no dot, no line point)', () => {
      const plan = planTrajectory([row(0, -1, -1), row(0.5, 4, 4)], 640);
      expect(plan.dots).to.have.length(1);
      expect(plan.dots[0].x).to.equal(4);
    });

    it('reports the first and last found points', () => {
      const plan = planTrajectory([row(0, 1, 1), row(0.5, 2, 2), row(1, 3, 3)], 640);
      expect(plan.start.x).to.equal(1);
      expect(plan.end.x).to.equal(3);
    });

    it('has no start, end, lines or dots when nothing was found', () => {
      const plan = planTrajectory([row(0, -1, -1)], 640);
      expect(plan).to.include({ start: null, end: null });
      expect(plan.lines).to.deep.equal([]);
      expect(plan.dots).to.deep.equal([]);
    });

    it('includes sizes that match the frame width', () => {
      const plan = planTrajectory([row(0, 1, 1)], 3840);
      expect(plan.lineWidth).to.equal(strokeSizesForWidth(3840).lineWidth);
      expect(plan.dotRadius).to.equal(strokeSizesForWidth(3840).dotRadius);
    });
  });
});

describe('export file names', () => {
  it('jobIdFromResultLink reads the uuid from a results link', () => {
    expect(jobIdFromResultLink(`/results/${JOB_ID}.csv`)).to.equal(JOB_ID);
  });

  it('jobIdFromResultLink gives null for anything else', () => {
    expect(jobIdFromResultLink('/results/not-a-uuid.csv')).to.equal(null);
    expect(jobIdFromResultLink(`https://elsewhere.example/results/${JOB_ID}.csv`)).to.equal(null);
    expect(jobIdFromResultLink(`/results/${JOB_ID}.txt`)).to.equal(null);
    // 36 characters from [0-9a-f-] but not shaped like a uuid: the old looser pattern accepted this.
    expect(jobIdFromResultLink(`/results/${'-'.repeat(36)}.csv`)).to.equal(null);
  });

  it('exportFileName builds <video>-<jobId>.<extension> without the video extension', () => {
    expect(exportFileName('salamander1.mp4', JOB_ID, 'json')).to.equal(`salamander1-${JOB_ID}.json`);
  });

  it('exportFileName keeps dots inside the name and replaces awkward characters', () => {
    expect(exportFileName('my clip (1).final.mov', JOB_ID, 'tsv')).to.equal(`my_clip__1_.final-${JOB_ID}.tsv`);
  });

  it('exportFileName works for a video name with no extension', () => {
    expect(exportFileName('clip', JOB_ID, 'png')).to.equal(`clip-${JOB_ID}.png`);
  });
});
