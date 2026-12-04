// Unit tests for src/lib/export/parseTracksCsv.js

import { expect } from 'chai';
import { parseTracksCsv, trackToCsv } from '../../src/lib/export/parseTracksCsv.js';

const HEADER = 'timestamp,frame,track_id,label,confidence,x,y,box_x,box_y,box_w,box_h';

describe('parseTracksCsv', () => {
  it('parses a well-formed tracks CSV', () => {
    const csv = [HEADER, '0.00,0,1,target,1.00,412,288,360,250,104,76'].join('\n');
    const rows = parseTracksCsv(csv);
    expect(rows).to.have.lengthOf(1);
    expect(rows[0]).to.deep.equal({
      timestamp: 0,
      frame: 0,
      trackId: 1,
      label: 'target',
      confidence: 1,
      x: 412,
      y: 288,
      boxX: 360,
      boxY: 250,
      boxW: 104,
      boxH: 76,
    });
  });

  it('parses multiple rows with two tracks', () => {
    const csv = [
      HEADER,
      '0.00,0,1,car,0.91,412,288,360,250,104,76',
      '0.00,0,2,person,0.84,120,300,98,240,44,120',
      '0.10,1,1,car,0.90,418,289,366,251,104,76',
    ].join('\n');
    const rows = parseTracksCsv(csv);
    expect(rows).to.have.lengthOf(3);
    expect(rows[1].trackId).to.equal(2);
    expect(rows[1].label).to.equal('person');
  });

  it('skips blank lines', () => {
    const csv = [HEADER, '', '0.00,0,1,target,1.00,10,20,5,15,10,10', ''].join('\n');
    expect(parseTracksCsv(csv)).to.have.lengthOf(1);
  });

  it('handles CRLF line endings', () => {
    const csv = [HEADER, '0.00,0,1,target,1.00,10,20,5,15,10,10'].join('\r\n');
    expect(parseTracksCsv(csv)).to.have.lengthOf(1);
  });

  it('returns an empty array for a file with only the header', () => {
    expect(parseTracksCsv(HEADER)).to.deep.equal([]);
  });

  it('throws when the first line is not the expected header', () => {
    expect(() => parseTracksCsv('wrong,header')).to.throw(/must be the header/);
  });

  it('throws when a data row has the wrong number of columns', () => {
    const csv = [HEADER, '0.00,0,1,target,1.00,10,20'].join('\n');
    expect(() => parseTracksCsv(csv)).to.throw(/11/);
  });

  it('throws when a column is not a number', () => {
    const csv = [HEADER, 'NaN,0,1,target,1.00,10,20,5,15,10,10'].join('\n');
    expect(() => parseTracksCsv(csv)).to.throw(/non-numeric/);
  });
});

describe('trackToCsv', () => {
  it('filters to the requested track and re-serializes with the header', () => {
    const rows = [
      { timestamp: 0, frame: 0, trackId: 1, label: 'car', confidence: 0.91, x: 412, y: 288, boxX: 360, boxY: 250, boxW: 104, boxH: 76 },
      { timestamp: 0, frame: 0, trackId: 2, label: 'person', confidence: 0.84, x: 120, y: 300, boxX: 98, boxY: 240, boxW: 44, boxH: 120 },
    ];
    const csv = trackToCsv(rows, 1);
    const lines = csv.split('\n');
    expect(lines[0]).to.equal(HEADER);
    expect(lines).to.have.lengthOf(2);
    expect(lines[1]).to.include(',car,');
    expect(lines[1]).not.to.include(',person,');
  });

  it('returns just the header when the track id is not present', () => {
    const csv = trackToCsv([], 99);
    expect(csv).to.equal(HEADER);
  });
});
