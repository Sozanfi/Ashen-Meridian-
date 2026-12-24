const { test, expect } = require('@playwright/test');

const TARGET = process.env.TARGET_URL || 'http://127.0.0.1:4173/index.html';
const CHAPTERS = ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'basin'];

async function openChapter(page, chapterKey) {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#master-hub')).toBeVisible({ timeout: 20_000 });
  await page.locator('#btn-atlas').click();
  await expect(page.locator('#modal-bg')).toHaveClass(/show/);
  await page.locator(`button[data-go="${chapterKey}"]`).click();
  await expect(page.locator('#chapter-loader')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#chapter-error')).not.toHaveClass(/show/);
  await expect(page.locator('#game-frame')).toBeVisible();
  const frame = page.frames().find((item) => item !== page.mainFrame());
  expect(frame, `Chapter ${chapterKey} should create its game frame`).toBeTruthy();
  await expect(page.frameLocator('#game-frame').locator('#top-hud')).toBeVisible({ timeout: 25_000 });
  return frame;
}

test.describe('Ashen Meridian — fast smoke checks', () => {
  test('Hub renders, primary controls are visible, and chapter atlas lists all seven destinations', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(String(error)));

    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#master-hub')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#btn-new')).toBeVisible();
    await expect(page.locator('#btn-atlas')).toBeVisible();
    await expect(page.locator('#btn-saves')).toBeVisible();

    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewport || '').not.toMatch(/user-scalable\s*=\s*no/i);
    expect(viewport || '').not.toMatch(/maximum-scale\s*=\s*1(\.0)?(\D|$)/i);

    await page.locator('#btn-atlas').click();
    await expect(page.locator('#modal-bg')).toHaveClass(/show/);
    for (const chapter of CHAPTERS) {
      await expect(page.locator(`button[data-go="${chapter}"]`)).toBeVisible();
    }
    await page.locator('#m-close').click();
    await expect(page.locator('#modal-bg')).not.toHaveClass(/show/);

    expect(pageErrors, 'Uncaught browser errors during hub navigation').toEqual([]);
  });

  test('All seven chapter modules boot and expose the in-game HUD', async ({ page }, testInfo) => {
    // This is intentionally desktop-only to avoid repeating seven expensive chapter
    // initialisations on emulated mobile projects. Mobile projects still test the hub.
    test.skip(testInfo.project.name !== 'desktop-chromium',
      'Full chapter boot sweep runs once on desktop; mobile hub layout is tested separately.');

    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(String(error)));

    const booted = [];
    for (const chapter of CHAPTERS) {
      const frame = await openChapter(page, chapter);
      const state = await frame.evaluate(() => {
        const app = window.__amApp;
        return {
          hasApp: !!app,
          hasPlayer: !!(app && app.player),
          zone: app && app.ws ? app.ws.zone : null
        };
      });
      expect(state.hasApp, `${chapter}: app should initialise`).toBe(true);
      expect(state.hasPlayer, `${chapter}: player should initialise`).toBe(true);
      expect(state.zone, `${chapter}: world zone should be defined`).toBeTruthy();
      booted.push(chapter);
    }

    expect(booted).toEqual(CHAPTERS);
    expect(pageErrors, 'Uncaught browser errors during chapter boot').toEqual([]);
  });

  test('Hub controls remain within the viewport on desktop and mobile layouts', async ({ page }) => {
    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#master-hub')).toBeVisible({ timeout: 20_000 });

    const viewport = page.viewportSize();
    for (const selector of ['#btn-new', '#btn-atlas', '#btn-saves']) {
      const locator = page.locator(selector);
      await expect(locator).toBeVisible();
      const rect = await locator.boundingBox();
      expect(rect, `${selector} should have a layout box`).toBeTruthy();
      expect(rect.x, `${selector} left edge`).toBeGreaterThanOrEqual(-1);
      expect(rect.y, `${selector} top edge`).toBeGreaterThanOrEqual(-1);
      expect(rect.x + rect.width, `${selector} right edge`).toBeLessThanOrEqual(viewport.width + 1);
      expect(rect.y + rect.height, `${selector} bottom edge`).toBeLessThanOrEqual(viewport.height + 1);
    }
  });
});
