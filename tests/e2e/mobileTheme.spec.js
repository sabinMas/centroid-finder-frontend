// F-TH2: the app on a phone-sized screen (360 x 740, touch). The page must not scroll sideways, the
// navigation must collapse into a usable menu, and everything you tap must be at least 44 px.
// On a wide screen the original tabs-and-links bar must be unchanged. The backend is mocked
// (only the video list is needed).
import { test, expect } from '@playwright/test';

const MIN_TOUCH_TARGET = 44;
// Pages owned by this task (Settings, Help) plus the ones the navigation sits on.
const PAGES = ['/settings', '/help', '/videos', '/metadata', '/jobs'];

test.beforeEach(async ({ page }) => {
  await page.route('**/api/videos', function respondWithVideoList(route) {
    route.fulfill({ json: ['salamander1.mp4'] });
  });
});

/**
 * How far the page is wider than the screen. A phone browser can also quietly zoom a page out to
 * fit wide content, which would hide the overflow, so the real layout width is checked as well.
 *
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<{ overflow: number, layoutWidth: number, scale: number }>}
 */
async function measurePage(page) {
  return page.evaluate(function measure() {
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      layoutWidth: window.innerWidth,
      scale: window.visualViewport.scale,
    };
  });
}

test.describe('on a phone (360 x 740, touch)', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  for (const path of PAGES) {
    test(`${path} does not scroll sideways, in light and dark`, async ({ page }) => {
      for (const colorScheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme });
        await page.goto(path);
        await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
        const { overflow, layoutWidth, scale } = await measurePage(page);
        // The page is really laid out at the phone's width and not zoomed out to hide overflow.
        expect(layoutWidth, `${path} (${colorScheme})`).toBe(360);
        expect(scale).toBe(1);
        expect(overflow, `${path} (${colorScheme}) is wider than the screen`).toBeLessThanOrEqual(0);
      }
    });
  }

  test('the tabs and links collapse into one menu button', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
    // The desktop tabs and links are not shown at all, so there is only one way in.
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Help and settings' })).toHaveCount(0);
  });

  test('the menu opens, marks the current page, navigates, and closes', async ({ page }) => {
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Open menu' }).click();

    const menu = page.getByRole('navigation', { name: 'Menu' });
    await expect(menu).toBeVisible();
    for (const name of ['Videos', 'Metadata', 'Jobs', 'Help', 'Settings']) {
      await expect(menu.getByRole('link', { name })).toBeVisible();
    }
    await expect(menu.getByRole('link', { name: 'Settings' })).toHaveClass(/Mui-selected/);

    await menu.getByRole('link', { name: 'Help' }).click();
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByRole('heading', { name: 'Help', exact: true })).toBeVisible();
    // Choosing an item closes the menu.
    await expect(page.getByRole('navigation', { name: 'Menu' })).toHaveCount(0);
  });

  test('the menu has a Close button', async ({ page }) => {
    await page.goto('/videos');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
    await page.getByRole('button', { name: 'Close menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Menu' })).toHaveCount(0);
  });

  test('every control on the Settings page is at least 44 px tall', async ({ page }) => {
    await page.goto('/settings');
    const tooSmall = await page.evaluate(function findSmallTargets(minimum) {
      const found = [];
      // Buttons, the toggle buttons, and text fields. Links inside a sentence are not included:
      // they are text, and the rule does not apply to them.
      // A slider's own input is an invisible overlay on its thumb; the slider as a whole (its root)
      // is what a finger hits, so that is measured instead.
      document.querySelectorAll('button, input:not([type="hidden"]):not([type="range"]), .MuiSlider-root').forEach(function check(element) {
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) return;
        if (box.height < minimum - 0.5) {
          found.push(`${element.tagName.toLowerCase()} "${(element.textContent || element.getAttribute('aria-label') || element.id || element.className || '').trim().slice(0, 30)}" is ${Math.round(box.height)} px`);
        }
      });
      return found;
    }, MIN_TOUCH_TARGET);
    expect(tooSmall).toEqual([]);
  });

  test('text is a readable size and the text fields do not make the phone zoom in', async ({ page }) => {
    await page.goto('/settings');
    const sizes = await page.evaluate(() => ({
      body: parseFloat(getComputedStyle(document.body).fontSize),
      // iOS zooms the page when you tap a field whose text is smaller than 16 px.
      field: parseFloat(getComputedStyle(document.querySelector('input[type="text"], input:not([type])')).fontSize),
    }));
    expect(sizes.body).toBeGreaterThanOrEqual(16);
    expect(sizes.field).toBeGreaterThanOrEqual(16);
  });

  test('headings are a smaller size on a phone', async ({ page }) => {
    await page.goto('/settings');
    const h1 = await page.getByRole('heading', { name: 'Settings', level: 1 }).evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(h1).toBeLessThan(32); // the h4 style is 32 px on a wide screen
  });

  test('the page asks for the whole screen on a phone with a notch', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
  });

  test('the Help page text column is a readable width', async ({ page }) => {
    await page.goto('/help');
    const paragraph = page.getByText('Centroid Finder follows something through a video').first();
    const width = await paragraph.evaluate((element) => element.getBoundingClientRect().width);
    expect(width).toBeLessThanOrEqual(360);
  });
});

test.describe('on a wide screen (1280 x 800)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the original tabs and links are shown and there is no menu button', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByRole('tab', { name: 'Videos' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Help and settings' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeHidden();
  });

  test('the Help text column is capped at a comfortable reading width', async ({ page }) => {
    await page.goto('/help');
    const paragraph = page.getByText('Centroid Finder follows something through a video').first();
    const width = await paragraph.evaluate((element) => element.getBoundingClientRect().width);
    // About 68 characters of 16 px text is roughly 650 px; the old layout was 850 px or more.
    expect(width).toBeLessThanOrEqual(720);
    expect(width).toBeGreaterThan(400);
  });
});
