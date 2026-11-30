// Light, dark or "follow the system": decides which theme the whole app uses, and applies it.
//
// WHERE THIS FITS
//   src/theme.js                    createAppTheme('light' | 'dark') builds the look of each mode
//   src/lib/settings.js             stores the chosen mode (`themeMode`: "system" | "light" | "dark")
//   src/context/ThemeModeContext.jsx  (this file) turns the choice into a theme and provides it
//   src/main.jsx                    wraps the app in <ThemeModeProvider>
//   src/components/settings/SettingsForm.jsx  the toggle that changes the mode
//
// "System" follows the operating system's light/dark setting live: if the OS switches at sunset,
// the app switches with it. The saved setting is read once when the app starts; the Settings page
// changes the mode immediately (a live preview) and the Save button stores it.
import { createContext, useContext, useMemo, useState } from 'react';
import { CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import { loadSettings } from '../lib/settings.js';
import { createAppTheme } from '../theme.js';

const ThemeModeContext = createContext(null);

/**
 * Provides the theme to the app, plus `useThemeMode()` to read or change the mode.
 *
 * @param {{ children: import('react').ReactNode }} props
 * @returns {JSX.Element}
 */
export function ThemeModeProvider({ children }) {
  // The mode the person chose: "system", "light" or "dark". Starts from what was saved.
  const [mode, setMode] = useState(function readSavedMode() {
    return loadSettings().themeMode;
  });
  // Whether the operating system is currently in dark mode (used only when mode is "system").
  const systemPrefersDark = useMediaQuery('(prefers-color-scheme: dark)');

  const resolvedMode = mode === 'system' ? (systemPrefersDark ? 'dark' : 'light') : mode;

  const theme = useMemo(
    function buildTheme() {
      return createAppTheme(resolvedMode);
    },
    [resolvedMode],
  );

  const value = useMemo(
    function buildValue() {
      return { mode, setMode, resolvedMode };
    },
    [mode, resolvedMode],
  );

  return (
    <ThemeModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        {/* enableColorScheme also switches the browser's own controls (scrollbars, form fields). */}
        <CssBaseline enableColorScheme />
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
}

/**
 * Reads the chosen mode and changes it.
 *
 * @returns {{
 *   mode: 'system' | 'light' | 'dark',
 *   setMode: (mode: 'system' | 'light' | 'dark') => void,
 *   resolvedMode: 'light' | 'dark',
 * }} `mode` is the choice; `resolvedMode` is what is actually showing right now
 * @throws {Error} when used outside <ThemeModeProvider>
 */
// The hook lives next to its provider on purpose (they share one context object). The rule only
// matters for Vite's hot reload while developing, so it is switched off for this one line.
// oxlint-disable-next-line react/only-export-components
export function useThemeMode() {
  const value = useContext(ThemeModeContext);
  if (!value) throw new Error('useThemeMode must be used inside <ThemeModeProvider>.');
  return value;
}
