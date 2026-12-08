// The app's visual design system: colors, type, shape, depth and the look of every MUI component.
// Together with CssBaseline (applied in src/context/ThemeModeContext.jsx) it is the app's only
// global styling, so the look is changed here and not in page files or CSS files.
//
// DESIGN DIRECTION (chosen for D10: "refined minimal", Apple-inspired and professional):
//   - the system font (SF Pro on Apple devices), tight headings, generous whitespace
//   - quiet neutral grays with ONE accent color (a clear blue), used only for actions and focus
//   - hairline borders instead of heavy shadows; soft 12px corners; pill-shaped buttons
//   - a solid sticky top bar (page content never shows through it while you scroll), and a true
//     dark mode (black canvas, raised dark surfaces)
//
// WHERE THIS FITS: src/context/ThemeModeContext.jsx calls createAppTheme('light' | 'dark') and
// gives the result to MUI's ThemeProvider. Pages and components never hard-code a color: they
// use theme values (`text.secondary`, `divider`, `primary.main`, `background.paper`) so both
// modes work. The raw color values are exported as DESIGN_TOKENS so they can be tested and
// reused (the unit test checks their contrast).
import { alpha, createTheme } from '@mui/material/styles';

/**
 * The system font stack: Apple's SF Pro through `-apple-system` on macOS and iOS, then Segoe UI
 * on Windows and Roboto on Android. No web font is downloaded, so text appears instantly and
 * always looks native.
 */
const FONT_FAMILY = [
  '-apple-system',
  'BlinkMacSystemFont',
  '"SF Pro Text"',
  '"SF Pro Display"',
  '"Helvetica Neue"',
  '"Segoe UI"',
  'Roboto',
  'Arial',
  'sans-serif',
].join(',');

/**
 * Every color the design uses, per mode. Text colors were picked to pass WCAG AA contrast (4.5:1)
 * on the surfaces they sit on; tests/unit/theme.test.js checks it.
 *
 * `raised` is a surface that sits above the others (the selected segment of a segmented control).
 *
 * `accent` is the one brand color, used for links, focus and selected states. In light mode it is
 * the deeper link blue (#0066cc) because the brighter #0071e3 is just under the 4.5:1 minimum on
 * the gray canvas; in dark mode it is a lighter blue that reads well on black. `action` is the
 * fill of solid buttons. Its hover color is darker, not lighter, so the white label keeps its
 * contrast while hovered.
 */
export const DESIGN_TOKENS = {
  light: {
    canvas: '#f5f5f7',
    surface: '#ffffff',
    raised: '#ffffff',
    text: '#1d1d1f',
    textSecondary: '#6e6e73',
    hairline: 'rgba(0, 0, 0, 0.1)',
    accent: '#0066cc',
    action: '#0071e3',
    actionHover: '#0066cc',
    danger: '#d70015',
    success: '#1f7a35',
    warning: '#a85a00',
    bar: '#ffffff',
  },
  dark: {
    canvas: '#000000',
    surface: '#1c1c1e',
    raised: '#3a3a3c',
    text: '#f5f5f7',
    textSecondary: '#a1a1a6',
    hairline: 'rgba(255, 255, 255, 0.16)',
    accent: '#2997ff',
    action: '#0071e3',
    actionHover: '#0066cc',
    danger: '#ff6961',
    success: '#32d74b',
    warning: '#ffb340',
    bar: '#161617',
  },
};

const CORNER_RADIUS = 12;

/**
 * Media queries used for the phone layout.
 *   TOUCH   true on a device whose main pointer is a finger: controls get bigger touch targets
 *           there (at least 44 px, Apple's and WCAG's minimum) and stay compact for a mouse.
 *   PHONE   a screen narrower than MUI's `sm` breakpoint (600 px): headings get a smaller size.
 */
const TOUCH = '@media (pointer: coarse)';
const PHONE = '@media (max-width: 599.95px)';

/** The minimum size of anything you tap, in pixels. */
const TOUCH_TARGET = 44;

/**
 * Soft, layered shadows in place of MUI's default heavy ones. Index 0 is "none"; the app uses
 * hairline borders for most separation, so shadows only appear on floating things (menus,
 * dialogs, the slider thumb).
 *
 * @param {'light' | 'dark'} mode
 * @returns {string[]} the 25 shadow levels MUI expects
 */
function buildShadows(mode) {
  const shade = mode === 'dark' ? 0.5 : 0.12;
  return Array.from({ length: 25 }, function shadowForLevel(_unused, level) {
    if (level === 0) return 'none';
    const lift = Math.min(level, 12);
    return `0 ${lift}px ${lift * 3}px ${alpha('#000000', shade)}, 0 1px 2px ${alpha('#000000', shade / 2)}`;
  });
}

/**
 * Builds the MUI theme for one color mode.
 *
 * @param {'light' | 'dark'} mode - already resolved: "system" is turned into one of these by
 *   ThemeModeContext before this is called
 * @returns {import('@mui/material/styles').Theme}
 */
export function createAppTheme(mode) {
  const colors = DESIGN_TOKENS[mode === 'dark' ? 'dark' : 'light'];
  const resolvedMode = mode === 'dark' ? 'dark' : 'light';

  return createTheme({
    palette: {
      mode: resolvedMode,
      primary: { main: colors.accent, contrastText: '#ffffff' },
      secondary: { main: colors.textSecondary },
      error: { main: colors.danger },
      success: { main: colors.success },
      warning: { main: colors.warning },
      background: { default: colors.canvas, paper: colors.surface },
      text: { primary: colors.text, secondary: colors.textSecondary },
      divider: colors.hairline,
    },

    typography: {
      fontFamily: FONT_FAMILY,
      fontSize: 15,
      h1: { fontSize: '3rem', fontWeight: 600, letterSpacing: '-0.03em', lineHeight: 1.08, [PHONE]: { fontSize: '2.25rem' } },
      h2: { fontSize: '2.25rem', fontWeight: 600, letterSpacing: '-0.025em', lineHeight: 1.12, [PHONE]: { fontSize: '1.875rem' } },
      h3: { fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.15, [PHONE]: { fontSize: '1.5rem' } },
      h4: { fontSize: '2rem', fontWeight: 600, letterSpacing: '-0.025em', lineHeight: 1.15, [PHONE]: { fontSize: '1.75rem' } },
      h5: { fontSize: '1.5rem', fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.2, [PHONE]: { fontSize: '1.375rem' } },
      h6: { fontSize: '1.125rem', fontWeight: 600, letterSpacing: '-0.015em', lineHeight: 1.3 },
      subtitle1: { fontSize: '1.0625rem', letterSpacing: '-0.01em', lineHeight: 1.4 },
      body1: { fontSize: '1rem', letterSpacing: '-0.01em', lineHeight: 1.5 },
      body2: { fontSize: '0.875rem', letterSpacing: '-0.005em', lineHeight: 1.45 },
      caption: { fontSize: '0.75rem', letterSpacing: '0', lineHeight: 1.4 },
      button: { fontSize: '0.9375rem', fontWeight: 500, letterSpacing: '-0.01em', textTransform: 'none' },
    },

    shape: { borderRadius: CORNER_RADIUS },
    shadows: buildShadows(resolvedMode),

    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            WebkitFontSmoothing: 'antialiased',
            MozOsxFontSmoothing: 'grayscale',
            textRendering: 'optimizeLegibility',
            // On a phone with a notch, in landscape, keep content out from under it
            // (needs viewport-fit=cover in index.html).
            paddingLeft: 'env(safe-area-inset-left)',
            paddingRight: 'env(safe-area-inset-right)',
            // Stop mobile browsers from enlarging text on their own when the phone is rotated.
            WebkitTextSizeAdjust: '100%',
          },
          // One consistent keyboard-focus ring, in the accent color, for everything.
          '*:focus-visible': {
            outline: `3px solid ${alpha(colors.accent, 0.55)}`,
            outlineOffset: 2,
          },
          '::selection': { backgroundColor: alpha(colors.accent, 0.28) },
        },
      },

      // The top bar: sticky so the navigation is always in reach, and fully opaque so scrolling
      // content never shows through it (a translucent bar made text and images ghost behind the
      // tabs). The hairline under it comes from AppNav.
      MuiAppBar: {
        styleOverrides: {
          root: {
            position: 'sticky',
            top: 0,
            backgroundColor: colors.bar,
            color: colors.text,
            backgroundImage: 'none',
            boxShadow: 'none',
            paddingTop: 'env(safe-area-inset-top)',
          },
        },
      },

      MuiToolbar: { styleOverrides: { root: { minHeight: 56 } } },

      MuiPaper: {
        styleOverrides: {
          // MUI tints dark surfaces with a white overlay as they rise; a flat surface looks cleaner.
          root: { backgroundImage: 'none' },
          outlined: { borderColor: colors.hairline, borderRadius: CORNER_RADIUS + 4 },
        },
      },

      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: 980,
            padding: '7px 20px',
            fontWeight: 500,
            textTransform: 'none',
            transition: 'background-color 150ms ease, border-color 150ms ease, color 150ms ease',
            // Fingers need bigger targets than a mouse pointer does.
            [TOUCH]: { minHeight: TOUCH_TARGET },
          },
          sizeSmall: { padding: '4px 14px', fontSize: '0.875rem' },
          sizeLarge: { padding: '11px 28px', fontSize: '1rem' },
        },
        // The solid, outlined and text buttons in the accent color. These are `variants` because
        // newer MUI ignores the older per-color keys (containedPrimary and so on), which would
        // leave the default colors (and a hover color MUI computes on its own) in place.
        variants: [
          {
            props: { variant: 'contained', color: 'primary' },
            style: {
              backgroundColor: colors.action,
              color: '#ffffff',
              '&:hover': { backgroundColor: colors.actionHover },
              '&.Mui-disabled': { backgroundColor: alpha(colors.text, 0.12), color: alpha(colors.text, 0.4) },
            },
          },
          {
            props: { variant: 'outlined', color: 'primary' },
            style: {
              borderColor: alpha(colors.accent, 0.5),
              '&:hover': { borderColor: colors.accent, backgroundColor: alpha(colors.accent, 0.06) },
            },
          },
          {
            props: { variant: 'text', color: 'primary' },
            style: { '&:hover': { backgroundColor: alpha(colors.accent, 0.08) } },
          },
        ],
      },

      MuiTabs: {
        styleOverrides: {
          root: { minHeight: 44 },
          indicator: { height: 2, borderRadius: 2 },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            minHeight: 44,
            minWidth: 0, // MUI's default of 90px makes short labels like "Jobs" look unevenly spaced
            padding: '8px 16px',
            [TOUCH]: { minHeight: 48 },
            textTransform: 'none',
            fontWeight: 500,
            color: colors.textSecondary,
            '&.Mui-selected': { color: colors.text },
          },
        },
      },

      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            backgroundColor: colors.surface,
            [TOUCH]: { minHeight: TOUCH_TARGET + 4 },
            '& .MuiOutlinedInput-notchedOutline': { borderColor: colors.hairline },
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: alpha(colors.text, 0.3) },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: colors.accent, borderWidth: 2 },
          },
        },
      },

      MuiAlert: {
        styleOverrides: {
          root: { borderRadius: CORNER_RADIUS, alignItems: 'center' },
        },
      },

      MuiCard: { styleOverrides: { root: { borderRadius: CORNER_RADIUS + 4 } } },
      MuiListItemButton: { styleOverrides: { root: { borderRadius: 10, [TOUCH]: { minHeight: 48 } } } },

      MuiIconButton: {
        styleOverrides: {
          root: { [TOUCH]: { minWidth: TOUCH_TARGET, minHeight: TOUCH_TARGET } },
        },
      },

      // A slider like iOS: a thin track and a white round thumb with a soft shadow.
      MuiSlider: {
        styleOverrides: {
          root: { height: 4, padding: '15px 0', [TOUCH]: { padding: '20px 0' } },
          rail: { opacity: 1, backgroundColor: alpha(colors.text, 0.16) },
          track: { border: 'none' },
          thumb: {
            width: 24,
            height: 24,
            [TOUCH]: { width: 28, height: 28 },
            backgroundColor: '#ffffff',
            border: `0.5px solid ${alpha('#000000', 0.04)}`,
            boxShadow: `0 3px 8px ${alpha('#000000', 0.15)}, 0 1px 1px ${alpha('#000000', 0.16)}`,
            '&:hover, &.Mui-focusVisible': { boxShadow: `0 3px 10px ${alpha('#000000', 0.22)}, 0 0 0 6px ${alpha(colors.accent, 0.16)}` },
            '&::before': { display: 'none' },
          },
        },
      },

      // A segmented control, like the ones in macOS and iOS settings.
      MuiToggleButtonGroup: {
        styleOverrides: {
          root: { backgroundColor: alpha(colors.text, 0.06), borderRadius: 10, padding: 2, gap: 2 },
          grouped: {
            border: 'none',
            borderRadius: '8px !important',
            margin: 0,
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 500,
            padding: '5px 16px',
            [TOUCH]: { minHeight: TOUCH_TARGET },
            color: colors.textSecondary,
            '&.Mui-selected': {
              color: colors.text,
              backgroundColor: colors.raised,
              boxShadow: `0 1px 3px ${alpha('#000000', 0.18)}`,
              '&:hover': { backgroundColor: colors.raised },
            },
          },
        },
      },

      MuiMenu: {
        styleOverrides: {
          paper: {
            borderRadius: CORNER_RADIUS,
            border: `1px solid ${colors.hairline}`,
            backdropFilter: 'saturate(180%) blur(20px)',
            backgroundColor: alpha(colors.surface, 0.9),
          },
        },
      },
      MuiMenuItem: { styleOverrides: { root: { borderRadius: 8, margin: '0 6px', minHeight: 36, [TOUCH]: { minHeight: TOUCH_TARGET } } } },

      MuiLinearProgress: { styleOverrides: { root: { height: 4, borderRadius: 4 } } },
      MuiDivider: { styleOverrides: { root: { borderColor: colors.hairline } } },
      MuiLink: { defaultProps: { underline: 'hover' } },
    },
  });
}

/** The light theme. Kept as a named export for code that wants a theme without the mode switch. */
export const theme = createAppTheme('light');
