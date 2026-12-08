// Unit tests for src/lib/featureFlags.js. VITE_FEATURES does not exist in plain Node, so
// the tests hand parseFeatureFlags a raw string and pass the resulting set to isEnabled.

import { expect } from 'chai';
import { isEnabled, parseFeatureFlags } from '../../src/lib/featureFlags.js';

describe('parseFeatureFlags', function () {
  it('splits a comma-separated list into flag names', function () {
    expect([...parseFeatureFlags('modes,webgpu')]).to.have.members(['modes', 'webgpu']);
  });

  it('trims spaces and lower-cases the names', function () {
    expect([...parseFeatureFlags(' Modes , WEBGPU ')]).to.have.members(['modes', 'webgpu']);
  });

  it('drops empty entries', function () {
    expect([...parseFeatureFlags('modes,,live,')]).to.have.members(['modes', 'live']);
  });

  it('gives an empty set for a blank or missing value', function () {
    expect(parseFeatureFlags('').size).to.equal(0);
    expect(parseFeatureFlags(undefined).size).to.equal(0);
    expect(parseFeatureFlags(null).size).to.equal(0);
  });

  it('ignores a value that is not a string', function () {
    expect(parseFeatureFlags(true).size).to.equal(0);
    expect(parseFeatureFlags(['modes']).size).to.equal(0);
  });
});

describe('isEnabled', function () {
  const flags = parseFeatureFlags('modes,depth3d');

  it('is true for a listed flag', function () {
    expect(isEnabled('modes', flags)).to.equal(true);
    expect(isEnabled('depth3d', flags)).to.equal(true);
  });

  it('is false for a flag that is not listed', function () {
    expect(isEnabled('live', flags)).to.equal(false);
  });

  it('ignores case and surrounding spaces in the name asked for', function () {
    expect(isEnabled(' MODES ', flags)).to.equal(true);
  });

  it('is false for everything when no flags are set', function () {
    expect(isEnabled('modes', parseFeatureFlags(undefined))).to.equal(false);
  });

  it('is false for every flag when the build sets none (plain Node)', function () {
    expect(isEnabled('modes')).to.equal(false);
  });
});
