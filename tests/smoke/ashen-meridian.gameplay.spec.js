const { test, expect } = require('@playwright/test');
const TARGET = process.env.TARGET_URL || 'http://127.0.0.1:4173/index.html';

async function startChapterOne(page) {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#master-hub')).toBeVisible({ timeout: 20_000 });
  await page.locator('#btn-atlas').click();
  await expect(page.locator('#modal-bg')).toHaveClass(/show/);
  await page.locator('button[data-go="ch1"]').click();
  await expect(page.locator('#chapter-loader')).toBeHidden({ timeout: 35_000 });
  await expect(page.locator('#chapter-error')).not.toHaveClass(/show/);
  await expect(page.locator('#game-frame')).toBeVisible();
  const game = page.frameLocator('#game-frame');
  await expect(game.locator('#top-hud')).toHaveClass(/show/, { timeout: 25_000 });
  await expect(game.locator('#title-screen')).toHaveClass(/hidden/);
  await expect(game.locator('#canvas-wrap canvas').first()).toBeAttached();
  return game;
}

test.describe('Ashen Meridian — Stage 2 gameplay interactions', () => {
  test('Chapter 1 enters the playable exploration state', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    const game = await startChapterOne(page);
    await expect(game.locator('#loc-title')).toContainText(/Bramhollow/i);
    const state = await game.evaluate(() => ({
      appReady: !!window.__amApp, mode: window.__amApp && window.__amApp.mode,
      hasPlayer: !!(window.__amApp && window.__amApp.player),
      hasWorldState: !!(window.__amApp && window.__amApp.ws)
    }));
    expect(state.appReady).toBe(true);
    expect(state.mode).toBe('EXPLORE');
    expect(state.hasPlayer).toBe(true);
    expect(state.hasWorldState).toBe(true);
    expect(errors, 'Uncaught errors during Chapter 1 start').toEqual([]);
  });

  test('Keyboard movement changes the live player position', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Desktop keyboard movement check.');
    const game = await startChapterOne(page);
    const before = await game.evaluate(() => ({ x: window.__amApp.player.position.x, z: window.__amApp.player.position.z }));
    await game.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })));
    await page.waitForTimeout(900);
    await game.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp', bubbles: true })));
    const after = await game.evaluate(() => ({ x: window.__amApp.player.position.x, z: window.__amApp.player.position.z }));
    expect(Math.hypot(after.x - before.x, after.z - before.z), 'Player position should change after movement input').toBeGreaterThan(0.08);
  });

  test('Structural Sight toggles on and off using Q', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Desktop keyboard shortcut check.');
    const game = await startChapterOne(page);
    await expect(game.locator('body')).not.toHaveClass(/sight-active/);
    await game.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true })));
    await expect(game.locator('body')).toHaveClass(/sight-active/);
    await game.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true })));
    await expect(game.locator('body')).not.toHaveClass(/sight-active/);
  });

  test('Manual save slot persists a parseable record', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Run once in a clean desktop context.');
    const game = await startChapterOne(page);
    await game.locator('#btn-hud-more').click();
    await game.locator('#btn-save').click();
    await expect(game.locator('#modal-overlay')).toHaveClass(/show/);
    await expect(game.locator('[data-save="slot1"]')).toBeVisible();
    await game.locator('[data-save="slot1"]').click();
    await expect.poll(() => game.evaluate(() => {
      try { const r = JSON.parse(localStorage.getItem('am_save_slot1') || 'null'); return r && r.slotId === 'slot1' && r.zone ? r.zone : null; }
      catch (_) { return null; }
    })).not.toBeNull();
    const record = await game.evaluate(() => JSON.parse(localStorage.getItem('am_save_slot1')));
    expect(record.playerPos).toBeTruthy();
    expect(Number.isFinite(record.playerPos.x)).toBe(true);
    expect(Number.isFinite(record.playerPos.z)).toBe(true);
  });

  test('Mobile touch controls activate and toggle Structural Sight', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'desktop-chromium', 'Android viewport projects only.');
    const game = await startChapterOne(page);
    await expect(game.locator('#touch-controls')).toHaveClass(/active/);
    await game.locator('#touch-sight').click();
    await expect(game.locator('body')).toHaveClass(/sight-active/);
    await game.locator('#touch-sight').click();
    await expect(game.locator('body')).not.toHaveClass(/sight-active/);
  });
});
