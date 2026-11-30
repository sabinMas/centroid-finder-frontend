// The user's saved preferences, kept in this browser's localStorage.
//
// WHERE THIS FITS
//   src/lib/settings.js                   (this file) loads, validates and saves the settings
//   src/pages/SettingsPage.jsx            the screen where they are edited
//   src/components/settings/SettingsForm.jsx  the form fields that page shows
//   Later tasks read them: Drew's F-B2 uses `loadSettings()` for the preview page's starting
//   color and threshold, and F-TH1 uses `themeMode` to pick light, dark or the system setting.
//
// THE SETTINGS (all optional, each has a default):
//   defaultColorHex   the target color a preview starts with: six hex digits, no "#"
//   defaultThreshold  the color-distance threshold a preview starts with: a whole number, 0 to 441
//   themeMode         "system" (follow the operating system), "light" or "dark"
//
// SAFETY: localStorage can hold anything (an older version, another script, a hand edit) or be
// switched off entirely (private browsing). So `loadSettings()` ALWAYS returns a complete, valid
// object, checking each field on its own: one bad field falls back to its default and the good
// ones are kept. Every storage call is wrapped in try/catch, like src/lib/recentJobs.js.

const STORAGE_KEY = 'centroidFinder.settings';

/** The largest possible RGB color distance (about 441.67), so the largest useful threshold. */
export const MAX_THRESHOLD = 441;

/** The theme modes the Settings page offers. */
export const THEME_MODES = ['system', 'light', 'dark'];

/**
 * @typedef {{ defaultColorHex: string, defaultThreshold: number, themeMode: 'system' | 'light' | 'dark' }} Settings
 */

/**
 * The values used for any setting that has not been saved or is not valid. The color and
 * threshold are the ones tuned for the Ensatina video (see pages/VideoPreview.jsx).
 *
 * @type {Readonly<Settings>}
 */
export const DEFAULT_SETTINGS = Object.freeze({
  defaultColorHex: '4F080B',
  defaultThreshold: 60,
  themeMode: 'system',
});

const HEX_COLOR_PATTERN = /^[0-9a-fA-F]{6}$/;

/**
 * Says whether `value` is a color the app accepts: six hex digits, no "#".
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidColorHex(value) {
  return typeof value === 'string' && HEX_COLOR_PATTERN.test(value);
}

/**
 * Says whether `value` is a threshold the app accepts: a whole number from 0 to 441.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidThreshold(value) {
  return Number.isInteger(value) && value >= 0 && value <= MAX_THRESHOLD;
}

/**
 * Turns anything into a complete, valid Settings object. Each field is checked on its own:
 * a bad one becomes its default, a good one is kept (a color is upper-cased).
 *
 * @param {unknown} candidate - for example the parsed contents of localStorage
 * @returns {Settings}
 */
export function sanitizeSettings(candidate) {
  const source = candidate !== null && typeof candidate === 'object' && !Array.isArray(candidate)
    ? candidate
    : {};
  return {
    defaultColorHex: isValidColorHex(source.defaultColorHex)
      ? source.defaultColorHex.toUpperCase()
      : DEFAULT_SETTINGS.defaultColorHex,
    defaultThreshold: isValidThreshold(source.defaultThreshold)
      ? source.defaultThreshold
      : DEFAULT_SETTINGS.defaultThreshold,
    themeMode: THEME_MODES.includes(source.themeMode)
      ? source.themeMode
      : DEFAULT_SETTINGS.themeMode,
  };
}

/**
 * Reads the saved settings. Never throws and never returns a partial object: with nothing
 * saved, unreadable storage or corrupt data you get the defaults.
 *
 * @returns {Settings}
 */
export function loadSettings() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return { ...DEFAULT_SETTINGS };
    return sanitizeSettings(JSON.parse(stored));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/**
 * Saves the settings. Invalid fields are replaced by their defaults before saving, so what is
 * stored is always valid. Never throws.
 *
 * @param {Partial<Settings>} settings
 * @returns {{ settings: Settings, persisted: boolean }} the settings that were saved, and
 *   whether the browser accepted them (false in private browsing or when storage is full)
 */
export function saveSettings(settings) {
  const cleaned = sanitizeSettings(settings);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    return { settings: cleaned, persisted: true };
  } catch {
    return { settings: cleaned, persisted: false };
  }
}

/**
 * Forgets every saved setting, so the defaults apply again. Never throws.
 *
 * @returns {Settings} the defaults
 */
export function resetSettings() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage unavailable: nothing was saved, so there is nothing to forget
  }
  return { ...DEFAULT_SETTINGS };
}
