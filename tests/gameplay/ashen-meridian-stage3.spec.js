
const { test, expect } = require('@playwright/test');

const TARGET =
  process.env.TARGET_URL || 'http://127.0.0.1:4173/index.html';

async function startChapterOne(page) {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });

  await expect(page.locator('#master-hub')).toBeVisible({
    timeout: 20000,
  });

  await page.locator('#btn-atlas').click();
  await expect(page.locator('#modal-bg')).toBeVisible();
  await page.locator('button[data-go="ch1"]').click();

  await expect(page.locator('#chapter-loader')).toBeHidden({
    timeout: 45000,
  });

  await expect(page.locator('#chapter-error')).toBeHidden({
    timeout: 5000,
  });

  const frame = page.frames().find(
    item => item !== page.mainFrame()
  );

  expect(frame, 'Chapter iframe should exist').toBeTruthy();

  await expect(frame.locator('#top-hud')).toHaveClass(/show/, {
    timeout: 30000,
  });

  await expect(frame.locator('#canvas-wrap canvas').first())
    .toBeAttached();

  return frame;
}

test.describe('Ashen Meridian — Stage 3 progression QA', () => {

  test('Quest ledger displays Chapter 1 progression', async ({ page }) => {
    const game = await startChapterOne(page);

    await game.evaluate(() => {
      window.__amApp.openLedger('quests');
    });

    await expect(game.locator('#modal-overlay')).toHaveClass(/show/);

    const ledger = game.locator('#modal-body');

    await expect(ledger).toContainText('Milestones');
    await expect(ledger).toContainText('Active Lead');

    const milestoneItems = ledger.locator('.list-item');

    expect(await milestoneItems.count()).toBeGreaterThan(1);

    await game.locator('#btn-modal-close').click();

    await expect(game.locator('#modal-overlay'))
      .not.toHaveClass(/show/);
  });

  test('Manual save survives reload and restores Chapter 1 state', async ({ page }) => {
    let game = await startChapterOne(page);

    const before = await game.evaluate(() => {
      const state = window.__amApp.serializeState();

      return {
        zone: state.zone,
        playerPos: state.playerPos,
        inventory: state.inventory,
        flags: state.flags,
      };
    });

    expect(before.zone).toBeTruthy();
    expect(before.playerPos).toBeTruthy();

    // Open the real in-game Save & Load interface.
    await game.evaluate(() => {
      window.__amApp.openSaveModal();
    });

    await expect(game.locator('#modal-overlay')).toHaveClass(/show/);

    // Save using the actual Manual Slot 1 button.
    await game.locator('[data-save="slot1"]').click();

    // The save modal refreshes after a successful save.
    await expect(game.locator('[data-load="slot1"]'))
      .toBeVisible({ timeout: 15000 });

    // Reload the complete launcher page.
    await page.reload({ waitUntil: 'domcontentloaded' });

    // Start Chapter 1 again with the same browser storage.
    game = await startChapterOne(page);

    await game.evaluate(() => {
      window.__amApp.openSaveModal();
    });

    await expect(game.locator('[data-load="slot1"]'))
      .toBeVisible({ timeout: 15000 });

    // Load the saved record using the actual Load button.
    await game.locator('[data-load="slot1"]').click();

    await expect.poll(async () => {
      return game.evaluate(() => window.__amApp.mode);
    }, { timeout: 30000 }).toBe('EXPLORE');

    const after = await game.evaluate(() => {
      const state = window.__amApp.serializeState();

      return {
        zone: state.zone,
        playerPos: state.playerPos,
        inventory: state.inventory,
        flags: state.flags,
      };
    });

    expect(after.zone).toBe(before.zone);

    expect(after.inventory).toEqual(before.inventory);
    expect(after.flags).toEqual(before.flags);

    expect(
      Math.hypot(
        after.playerPos.x - before.playerPos.x,
        after.playerPos.z - before.playerPos.z
      )
    ).toBeLessThan(0.15);
  });

});
