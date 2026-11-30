// Unit tests for src/lib/settings.js, the saved preferences. The point of the module is that
// loadSettings() ALWAYS returns a complete, valid object, whatever is in (or wrong with)
// localStorage, so most tests feed it bad data. Each test gets a fresh FakeStorage.

import { expect } from 'chai';
import {
  DEFAULT_SETTINGS,
  MAX_THRESHOLD,
  isValidColorHex,
  isValidThreshold,
  loadSettings,
  resetSettings,
  sanitizeSettings,
  saveSettings,
} from '../../src/lib/settings.js';
import { FakeStorage, installFakeLocalStorage } from './testDoubles.js';

// Must match STORAGE_KEY in settings.js (not exported). Seeding this key lets us test what
// happens when the stored value was written by another version of the app or edited by hand.
const STORAGE_KEY = 'centroidFinder.settings';

describe('settings', () => {
  let storage;
  let restoreWindow;

  beforeEach(() => {
    storage = new FakeStorage();
    restoreWindow = installFakeLocalStorage(storage);
  });

  afterEach(() => {
    restoreWindow();
  });

  describe('loadSettings', () => {
    it('returns the defaults when nothing has been saved', () => {
      expect(loadSettings()).to.deep.equal({
        defaultColorHex: '4F080B',
        defaultThreshold: 60,
        themeMode: 'system',
      });
    });

    it('returns what was saved', () => {
      saveSettings({ defaultColorHex: 'FF0000', defaultThreshold: 120, themeMode: 'dark' });
      expect(loadSettings()).to.deep.equal({ defaultColorHex: 'FF0000', defaultThreshold: 120, themeMode: 'dark' });
    });

    it('returns a new object each time, so callers cannot change the defaults', () => {
      const first = loadSettings();
      first.defaultThreshold = 999;
      expect(loadSettings().defaultThreshold).to.equal(60);
      expect(DEFAULT_SETTINGS.defaultThreshold).to.equal(60);
    });

    it('returns the defaults when the stored text is not valid JSON', () => {
      storage.setItem(STORAGE_KEY, '{not json');
      expect(loadSettings()).to.deep.equal(DEFAULT_SETTINGS);
    });

    for (const [label, stored] of [
      ['an array', '[1,2,3]'],
      ['a string', '"dark"'],
      ['a number', '42'],
      ['null', 'null'],
    ]) {
      it(`returns the defaults when the stored value is ${label}`, () => {
        storage.setItem(STORAGE_KEY, stored);
        expect(loadSettings()).to.deep.equal(DEFAULT_SETTINGS);
      });
    }

    it('keeps the good fields and defaults only the bad one', () => {
      storage.setItem(
        STORAGE_KEY,
        JSON.stringify({ defaultColorHex: 'not-a-color', defaultThreshold: 200, themeMode: 'light' }),
      );
      expect(loadSettings()).to.deep.equal({ defaultColorHex: '4F080B', defaultThreshold: 200, themeMode: 'light' });
    });

    it('fills in fields that are missing', () => {
      storage.setItem(STORAGE_KEY, JSON.stringify({ themeMode: 'dark' }));
      expect(loadSettings()).to.deep.equal({ defaultColorHex: '4F080B', defaultThreshold: 60, themeMode: 'dark' });
    });

    it('ignores fields it does not know about', () => {
      storage.setItem(STORAGE_KEY, JSON.stringify({ themeMode: 'dark', somethingElse: 'x' }));
      expect(loadSettings()).to.not.have.property('somethingElse');
    });

    it('upper-cases a stored color', () => {
      storage.setItem(STORAGE_KEY, JSON.stringify({ defaultColorHex: 'abcdef' }));
      expect(loadSettings().defaultColorHex).to.equal('ABCDEF');
    });

    it('returns the defaults, without throwing, when reading localStorage throws', () => {
      restoreWindow();
      restoreWindow = installFakeLocalStorage(new FakeStorage({ failOn: ['getItem'] }));
      expect(loadSettings()).to.deep.equal(DEFAULT_SETTINGS);
    });

    it('returns the defaults, without throwing, when there is no window at all', () => {
      restoreWindow();
      const hadWindow = 'window' in globalThis;
      const previousWindow = globalThis.window;
      delete globalThis.window;
      try {
        expect(loadSettings()).to.deep.equal(DEFAULT_SETTINGS);
      } finally {
        if (hadWindow) globalThis.window = previousWindow;
        restoreWindow = installFakeLocalStorage(storage);
      }
    });
  });

  describe('out-of-range and wrong-type values', () => {
    const cases = [
      ['a threshold below 0', { defaultThreshold: -1 }],
      ['a threshold above 441', { defaultThreshold: MAX_THRESHOLD + 1 }],
      ['a threshold that is not whole', { defaultThreshold: 60.5 }],
      ['a threshold that is a string', { defaultThreshold: '60' }],
      ['a threshold that is NaN-like', { defaultThreshold: null }],
      ['a color with a leading #', { defaultColorHex: '#FF0000' }],
      ['a color that is too short', { defaultColorHex: 'FF00' }],
      ['a color that is too long', { defaultColorHex: 'FF00000' }],
      ['a color with non-hex letters', { defaultColorHex: 'GG0000' }],
      ['a color that is a number', { defaultColorHex: 123456 }],
      ['an unknown theme mode', { themeMode: 'purple' }],
      ['a theme mode that is not a string', { themeMode: 1 }],
    ];
    for (const [label, bad] of cases) {
      it(`falls back to the default for ${label}`, () => {
        storage.setItem(STORAGE_KEY, JSON.stringify(bad));
        expect(loadSettings()).to.deep.equal(DEFAULT_SETTINGS);
      });
    }

    it('accepts the edges of the allowed threshold range', () => {
      storage.setItem(STORAGE_KEY, JSON.stringify({ defaultThreshold: 0 }));
      expect(loadSettings().defaultThreshold).to.equal(0);
      storage.setItem(STORAGE_KEY, JSON.stringify({ defaultThreshold: MAX_THRESHOLD }));
      expect(loadSettings().defaultThreshold).to.equal(MAX_THRESHOLD);
    });
  });

  describe('saveSettings', () => {
    it('reports that it was persisted', () => {
      const result = saveSettings({ defaultColorHex: '00FF00', defaultThreshold: 10, themeMode: 'light' });
      expect(result.persisted).to.equal(true);
      expect(result.settings).to.deep.equal({ defaultColorHex: '00FF00', defaultThreshold: 10, themeMode: 'light' });
    });

    it('never stores an invalid value: it saves the default instead', () => {
      const result = saveSettings({ defaultColorHex: 'nope', defaultThreshold: 9999, themeMode: 'dark' });
      expect(result.settings).to.deep.equal({ defaultColorHex: '4F080B', defaultThreshold: 60, themeMode: 'dark' });
      expect(JSON.parse(storage.getItem(STORAGE_KEY))).to.deep.equal(result.settings);
    });

    it('fills in settings that were left out', () => {
      expect(saveSettings({ themeMode: 'dark' }).settings).to.deep.equal({
        defaultColorHex: '4F080B',
        defaultThreshold: 60,
        themeMode: 'dark',
      });
    });

    it('reports persisted: false, and does not throw, when localStorage refuses the write', () => {
      restoreWindow();
      restoreWindow = installFakeLocalStorage(new FakeStorage({ failOn: ['setItem'] }));
      const result = saveSettings({ themeMode: 'dark' });
      expect(result.persisted).to.equal(false);
      expect(result.settings.themeMode).to.equal('dark');
    });
  });

  describe('resetSettings', () => {
    it('forgets saved settings and returns the defaults', () => {
      saveSettings({ defaultColorHex: 'FF0000', defaultThreshold: 120, themeMode: 'dark' });
      expect(resetSettings()).to.deep.equal(DEFAULT_SETTINGS);
      expect(storage.getItem(STORAGE_KEY)).to.equal(null);
      expect(loadSettings()).to.deep.equal(DEFAULT_SETTINGS);
    });

    it('does not throw when localStorage refuses the removal', () => {
      restoreWindow();
      restoreWindow = installFakeLocalStorage(new FakeStorage({ failOn: ['removeItem'] }));
      expect(resetSettings()).to.deep.equal(DEFAULT_SETTINGS);
    });
  });

  describe('validators', () => {
    it('isValidColorHex accepts six hex digits only', () => {
      expect(isValidColorHex('4F080B')).to.equal(true);
      expect(isValidColorHex('abcdef')).to.equal(true);
      expect(isValidColorHex('#4F080B')).to.equal(false);
      expect(isValidColorHex('4F080')).to.equal(false);
      expect(isValidColorHex(undefined)).to.equal(false);
    });

    it('isValidThreshold accepts whole numbers from 0 to 441 only', () => {
      expect(isValidThreshold(0)).to.equal(true);
      expect(isValidThreshold(441)).to.equal(true);
      expect(isValidThreshold(442)).to.equal(false);
      expect(isValidThreshold(-1)).to.equal(false);
      expect(isValidThreshold(1.5)).to.equal(false);
      expect(isValidThreshold('60')).to.equal(false);
    });

    it('sanitizeSettings gives the defaults for non-objects', () => {
      for (const input of [undefined, null, 5, 'x', [], true]) {
        expect(sanitizeSettings(input)).to.deep.equal(DEFAULT_SETTINGS);
      }
    });
  });
});
