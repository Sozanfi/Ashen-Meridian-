
const { test, expect } = require('@playwright/test');

const TARGET =
  process.env.TARGET_URL || 'http://127.0.0.1:4173/index.html';

async function startChapterOne(page) {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });

  await expect(page.locator('#master-hub')).toBeVisible({ timeout: 20000 });
  await page.locator('#btn-atlas').click();
  await expect(page.locator('#modal-bg')).toBeVisible();
  await page.locator('button[data-go="ch1"]').click();

  await expect(page.locator('#chapter-loader')).toBeHidden({
    timeout: 45000,
  });
  await expect(page.locator('#chapter-error')).toBeHidden({
    timeout: 5000,
  });
  await expect(page.locator('#game-frame')).toBeVisible();

  const gameFrame = page.frames().find(
    frame => frame !== page.mainFrame()
  );

  expect(gameFrame, 'Chapter 1 iframe should be available').toBeTruthy();

  await expect(gameFrame.locator('#top-hud')).toHaveClass(/show/, {
    timeout: 30000,
  });

  await expect(
    gameFrame.locator('#canvas-wrap canvas').first()
  ).toBeAttached();

  return gameFrame;
}

test.describe('Ashen Meridian — Stage 2 gameplay QA', () => {
  test('Chapter 1 reaches the exploration state', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    const game = await startChapterOne(page);

    const state = await game.evaluate(() => ({
      appReady: !!window.__amApp,
      mode: window.__amApp?.mode ?? null,
      hasPlayer: !!window.__amApp?.player,
      hasWorldState: !!window.__amApp?.ws,
      zone: window.__amApp?.ws?.zone ?? null,
    }));

    expect(state.appReady).toBe(true);
    expect(state.mode).toBe('EXPLORE');
    expect(state.hasPlayer).toBe(true);
    expect(state.hasWorldState).toBe(true);
    expect(state.zone).toBeTruthy();
    expect(pageErrors).toEqual([]);
  });
  
  test('WASD input changes the live player position', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop-chromium',
      'Desktop keyboard movement check.'
    );

    const game = await startChapterOne(page);

    const before = await game.evaluate(() => ({
      x: window.__amApp.player.position.x,
      z: window.__amApp.player.position.z,
    }));

    await game.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'w', bubbles: true, cancelable: true,
      }));
    });

    await page.waitForTimeout(1000);

    await game.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', {
        key: 'w', bubbles: true, cancelable: true,
      }));
    });

    const after = await game.evaluate(() => ({
      x: window.__amApp.player.position.x,
      z: window.__amApp.player.position.z,
    }));

    expect(
      Math.hypot(after.x - before.x, after.z - before.z)
    ).toBeGreaterThan(0.03);
  });

  test('Q toggles Structural Sight on and off', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop-chromium',
      'Desktop keyboard shortcut check.'
    );

    const game = await startChapterOne(page);

    await expect(game.locator('body')).not.toHaveClass(/sight-active/);

    await game.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'q', bubbles: true, cancelable: true,
      }));
    });

    await expect(game.locator('body')).toHaveClass(/sight-active/);

    await game.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', {
        key: 'q', bubbles: true, cancelable: true,
      }));
      window.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'q', bubbles: true, cancelable: true,
      }));
    });

    await expect(game.locator('body')).not.toHaveClass(/sight-active/);
  });

  test('Mobile SIGHT button toggles Structural Sight', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name === 'desktop-chromium',
      'Android touch interaction check.'
    );

    const game = await startChapterOne(page);

    await expect(game.locator('#touch-controls')).toHaveClass(/active/);
    await expect(game.locator('#touch-sight')).toBeVisible();

    await game.locator('#touch-sight').click();
    await expect(game.locator('body')).toHaveClass(/sight-active/);

    await game.locator('#touch-sight').click();
    await expect(game.locator('body')).not.toHaveClass(/sight-active/);
  });
});
