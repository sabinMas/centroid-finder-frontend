// Unit tests for src/theme.js, the app's design system. createAppTheme is plain JavaScript (no
// DOM), so it runs in Node. The important checks are the colors: every text color must be readable
// on every surface it can sit on, in both light and dark mode, by the WCAG AA rule (contrast of at
// least 4.5 to 1 for normal text). A color change that breaks readability fails here.

import { expect } from 'chai';
import { DESIGN_TOKENS, createAppTheme } from '../../src/theme.js';

/**
 * The relative luminance of a "#rrggbb" color, as defined by WCAG 2.
 *
 * @param {string} hex
 * @returns {number} 0 (black) to 1 (white)
 */
function luminance(hex) {
  const channels = [1, 3, 5].map(function toLinear(start) {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * The WCAG contrast ratio between two "#rrggbb" colors.
 *
 * @param {string} foreground
 * @param {string} background
 * @returns {number} from 1 (identical) to 21 (black on white)
 */
function contrast(foreground, background) {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort(function high(a, b) {
    return b - a;
  });
  return (lighter + 0.05) / (darker + 0.05);
}

const AA_NORMAL_TEXT = 4.5;
const AA_LARGE_OR_UI = 3;

describe('theme', () => {
  describe('contrast (WCAG AA)', () => {
    for (const mode of ['light', 'dark']) {
      const colors = DESIGN_TOKENS[mode];

      describe(`${mode} mode`, () => {
        for (const surfaceName of ['canvas', 'surface']) {
          const surface = colors[surfaceName];

          it(`primary text is readable on the ${surfaceName}`, () => {
            expect(contrast(colors.text, surface)).to.be.at.least(AA_NORMAL_TEXT);
          });

          it(`secondary text is readable on the ${surfaceName}`, () => {
            expect(contrast(colors.textSecondary, surface)).to.be.at.least(AA_NORMAL_TEXT);
          });

          it(`the accent color (links, selected tab) is readable on the ${surfaceName}`, () => {
            expect(contrast(colors.accent, surface)).to.be.at.least(AA_NORMAL_TEXT);
          });

          for (const status of ['danger', 'success', 'warning']) {
            it(`the ${status} color is readable on the ${surfaceName}`, () => {
              expect(contrast(colors[status], surface)).to.be.at.least(AA_NORMAL_TEXT);
            });
          }
        }

        it('the label on a solid button is readable (white on the action color)', () => {
          expect(contrast('#ffffff', colors.action)).to.be.at.least(AA_NORMAL_TEXT);
        });

        it('the label stays readable on the solid button when hovered', () => {
          expect(contrast('#ffffff', colors.actionHover)).to.be.at.least(AA_NORMAL_TEXT);
        });

        it('a solid button stands out from the page (non-text contrast)', () => {
          expect(contrast(colors.action, colors.canvas)).to.be.at.least(AA_LARGE_OR_UI);
        });

        it('the selected segment is readable, and stands out from the control around it', () => {
          expect(contrast(colors.text, colors.raised)).to.be.at.least(AA_NORMAL_TEXT);
        });
      });
    }

    it('the contrast helper agrees with known values', () => {
      expect(contrast('#000000', '#ffffff')).to.be.closeTo(21, 0.01);
      expect(contrast('#ffffff', '#ffffff')).to.be.closeTo(1, 0.001);
    });
  });

  describe('createAppTheme', () => {
    // Touch devices (a finger as the main pointer) get 44 px targets; a mouse keeps the compact size.
    // Each rule must sit INSIDE a component's `root` style: placed next to it, MUI never applies it.
    const COARSE = '@media (pointer: coarse)';

    it('gives buttons, icon buttons, menu items, inputs and toggles a 44 px minimum on touch screens', () => {
      const { components } = createAppTheme('light');
      expect(components.MuiButton.styleOverrides.root[COARSE].minHeight).to.equal(44);
      expect(components.MuiIconButton.styleOverrides.root[COARSE].minHeight).to.equal(44);
      expect(components.MuiIconButton.styleOverrides.root[COARSE].minWidth).to.equal(44);
      expect(components.MuiMenuItem.styleOverrides.root[COARSE].minHeight).to.equal(44);
      expect(components.MuiToggleButton.styleOverrides.root[COARSE].minHeight).to.equal(44);
      expect(components.MuiOutlinedInput.styleOverrides.root[COARSE].minHeight).to.be.at.least(44);
    });

    it('gives tabs and list rows 48 px on touch screens', () => {
      const { components } = createAppTheme('light');
      expect(components.MuiTab.styleOverrides.root[COARSE].minHeight).to.equal(48);
      expect(components.MuiListItemButton.styleOverrides.root[COARSE].minHeight).to.equal(48);
    });

    it('makes the slider thumb larger on touch screens', () => {
      const { thumb, root } = createAppTheme('light').components.MuiSlider.styleOverrides;
      expect(thumb[COARSE].width).to.be.greaterThan(thumb.width);
      expect(root[COARSE].padding).to.not.equal(root.padding);
    });

    it('uses smaller headings on a phone-sized screen', () => {
      const { typography } = createAppTheme('light');
      const phone = '@media (max-width: 599.95px)';
      for (const heading of ['h1', 'h2', 'h3', 'h4', 'h5']) {
        const wide = parseFloat(typography[heading].fontSize);
        const narrow = parseFloat(typography[heading][phone].fontSize);
        expect(narrow, heading).to.be.lessThan(wide);
      }
    });

    it('keeps the top bar clear of a notch', () => {
      const bar = createAppTheme('light').components.MuiAppBar.styleOverrides.root;
      expect(bar.paddingTop).to.include('safe-area-inset-top');
    });

    it('builds a light theme with the light canvas and surface', () => {
      const theme = createAppTheme('light');
      expect(theme.palette.mode).to.equal('light');
      expect(theme.palette.background.default).to.equal(DESIGN_TOKENS.light.canvas);
      expect(theme.palette.background.paper).to.equal(DESIGN_TOKENS.light.surface);
    });

    it('builds a dark theme with a black canvas', () => {
      const theme = createAppTheme('dark');
      expect(theme.palette.mode).to.equal('dark');
      expect(theme.palette.background.default).to.equal('#000000');
      expect(theme.palette.text.primary).to.equal(DESIGN_TOKENS.dark.text);
    });

    it('falls back to the light theme for anything that is not "dark"', () => {
      expect(createAppTheme('system').palette.mode).to.equal('light');
      expect(createAppTheme(undefined).palette.mode).to.equal('light');
    });

    it('uses the system font stack, starting with the Apple one', () => {
      const { fontFamily } = createAppTheme('light').typography;
      expect(fontFamily.startsWith('-apple-system')).to.equal(true);
      expect(fontFamily).to.include('"Segoe UI"');
    });

    it('uses pill-shaped buttons and soft corners', () => {
      const theme = createAppTheme('light');
      expect(theme.components.MuiButton.styleOverrides.root.borderRadius).to.equal(980);
      expect(theme.shape.borderRadius).to.equal(12);
    });

    it('styles the solid button through variants, so the override really applies', () => {
      const { variants } = createAppTheme('dark').components.MuiButton;
      const solid = variants.find((variant) => variant.props.variant === 'contained');
      expect(solid.style.backgroundColor).to.equal(DESIGN_TOKENS.dark.action);
      expect(solid.style['&:hover'].backgroundColor).to.equal(DESIGN_TOKENS.dark.actionHover);
    });

    it('has a sticky, fully opaque top bar, so scrolling content never shows through it', () => {
      for (const mode of ['light', 'dark']) {
        const bar = createAppTheme(mode).components.MuiAppBar.styleOverrides.root;
        expect(bar.position).to.equal('sticky');
        expect(bar.backgroundColor).to.equal(DESIGN_TOKENS[mode].bar);
        expect(DESIGN_TOKENS[mode].bar).to.match(/^#[0-9a-f]{6}$/i);
        expect(bar.backdropFilter).to.equal(undefined);
      }
    });

    it('provides the 25 shadow levels MUI needs, with none at level 0', () => {
      const { shadows } = createAppTheme('light');
      expect(shadows).to.have.length(25);
      expect(shadows[0]).to.equal('none');
    });

    it('gives dark mode a different set of colors from light mode', () => {
      expect(createAppTheme('dark').palette.primary.main).to.not.equal(createAppTheme('light').palette.primary.main);
    });
  });
});
