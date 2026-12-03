// Feature flags for work that is not demoable yet. A flag is on only when its name appears in
// the comma-separated VITE_FEATURES build variable, for example VITE_FEATURES=modes,webgpu.
// Unfinished routes, pages and modes ask isEnabled() before they show up anywhere. The server
// reads the same flag names from FEATURES, so one name turns on both halves of a feature.
// Flag names in use are listed in docs/planning/nextBacklog.md.

/**
 * Splits a raw VITE_FEATURES value into a set of flag names. Names are trimmed and
 * lower-cased, and empty entries (a trailing comma, a blank value) are dropped.
 *
 * @param {unknown} raw - the comma-separated string, or anything else when it is not set
 * @returns {Set<string>} the enabled flag names
 */
export function parseFeatureFlags(raw) {
  if (typeof raw !== 'string') return new Set();
  const names = raw
    .split(',')
    .map(function normalizeName(name) {
      return name.trim().toLowerCase();
    })
    .filter(function isNotEmpty(name) {
      return name !== '';
    });
  return new Set(names);
}

// Vite replaces `import.meta.env` when it builds the app. Mocha runs these files in plain
// Node, where `import.meta.env` does not exist, hence the `?.`: tests just see "no flags".
const enabledFlags = parseFeatureFlags(import.meta.env?.VITE_FEATURES);

/**
 * Says whether a feature flag is switched on for this build.
 *
 * @param {string} name - the flag name, for example "modes"
 * @param {Set<string>} [flags] - the flag set to check; tests pass their own, the app uses the build's
 * @returns {boolean} true when the flag is listed in VITE_FEATURES
 */
export function isEnabled(name, flags = enabledFlags) {
  return flags.has(String(name).trim().toLowerCase());
}
