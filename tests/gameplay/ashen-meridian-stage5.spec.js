const { test, expect } = require('@playwright/test');

const TARGET = process.env.TARGET_URL || 'http://127.0.0.1:4173/index.html';

async function openInChapterSaveModal(page, frameLocator) {
  // On mobile (V20+), #btn-save lives inside #hud-drawer behind #btn-hud-more ("Tools")
  const saveBtn = frameLocator.locator('#btn-save');
  if (!(await saveBtn.isVisible())) {
    const moreBtn = frameLocator.locator('#btn-hud-more');
    if (await moreBtn.isVisible()) {
      await moreBtn.click();
    }
  }
  await expect(saveBtn).toBeVisible({ timeout: 10_000 });
  await saveBtn.click();
  await expect(frameLocator.locator('#modal-overlay')).toHaveClass(/show/, { timeout: 10_000 });
}

async function waitForChapterExplore(page, frameLocator) {
  await expect(page.locator('#chapter-loader')).toBeHidden({ timeout: 25_000 });
  await expect(frameLocator.locator('#top-hud')).toBeVisible({ timeout: 20_000 });
  await expect(frameLocator.locator('#curtain')).not.toHaveClass(/show/, { timeout: 15_000 });
}

test('Stage 3: Manual save persists across reload and restores full state via real Load/Resume UI', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  // 1. Launch Chapter 1 cleanly
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#master-hub')).toBeVisible();
  await page.click('#btn-new');

  const fl = page.frameLocator('#game-frame');
  await waitForChapterExplore(page, fl);
  const frame = page.frames().find((f) => f !== page.mainFrame());
  expect(frame).toBeTruthy();

  // Move Sozan so saved position & progression differ from fresh spawn (-7.0, 2.2)
  await page.keyboard.down('d');
  await page.waitForTimeout(750);
  await page.keyboard.up('d');

  // Record exact pre-save state
  const beforeSave = await frame.evaluate(() => {
    const app = window.__amApp;
    app.ws.flags.seamWest = true;
    app.addItem('qa_test_chalk', 'QA Survey Chalk', 'Stage 3 persistence probe');
    return {
      chapter: app.ws.chapter,
      zone: app.ws.zone,
      x: Number(app.player.position.x.toFixed(2)),
      z: Number(app.player.position.z.toFixed(2)),
      seamWest: !!app.ws.flags.seamWest,
      hasItem: app.ws.inventory.some((i) => i.id === 'qa_test_chalk'),
      invCount: app.ws.inventory.length
    };
  });

  // 2 & 3. Open real in-chapter Save modal and create Manual Slot 1 save
  await openInChapterSaveModal(page, fl);
  const slot1SaveBtn = fl.locator('#modal-body button[data-save="slot1"]');
  await expect(slot1SaveBtn).toBeVisible({ timeout: 10_000 });
  await slot1SaveBtn.click();

  // Wait for async save roundtrip + modal re-render showing slot1 Load button
  await expect(fl.locator('#modal-body button[data-load="slot1"]')).toBeVisible({ timeout: 10_000 });

  // 4. Verify save is genuinely persisted in browser storage (LocalStorage key am_complete_slot1)
  const rawStored = await page.evaluate(() => localStorage.getItem('am_complete_slot1'));
  expect(rawStored).toBeTruthy();
  const parsedStored = JSON.parse(rawStored);
  expect(parsedStored.chapter).toBe(beforeSave.chapter);
  expect(parsedStored.zone).toBe(beforeSave.zone);
  expect(parsedStored.flags.seamWest).toBe(true);

  // 5. Full page reload
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#master-hub')).toBeVisible({ timeout: 15_000 });

  // Wait for MasterStore.init() + refreshContinueBtn() so IDB/LS are ready
  await expect(page.locator('#btn-continue')).toBeVisible({ timeout: 15_000 });

  // 6 & 7. Open real Master Hub Save Manager and click the real slot1 Resume button (data-ld="slot1")
  await page.click('#btn-saves');
  await expect(page.locator('#modal-bg')).toHaveClass(/show/, { timeout: 10_000 });
  const hubResumeSlot1 = page.locator('#m-body button[data-ld="slot1"]');
  await expect(hubResumeSlot1).toBeVisible({ timeout: 10_000 });
  await hubResumeSlot1.click();

  // Wait for chapter iframe load + restore curtain to complete
  await waitForChapterExplore(page, fl);
  const restoredFrame = page.frames().find((f) => f !== page.mainFrame());
  expect(restoredFrame).toBeTruthy();

  // 8. Verify restored state matches saved state
  const afterLoad = await restoredFrame.evaluate(() => {
    const app = window.__amApp;
    return {
      chapter: app.ws.chapter,
      zone: app.ws.zone,
      x: Number(app.player.position.x.toFixed(2)),
      z: Number(app.player.position.z.toFixed(2)),
      seamWest: !!app.ws.flags.seamWest,
      hasItem: app.ws.inventory.some((i) => i.id === 'qa_test_chalk'),
      invCount: app.ws.inventory.length
    };
  });

  expect(afterLoad.chapter).toBe(beforeSave.chapter);
  expect(afterLoad.zone).toBe(beforeSave.zone);
  expect(Math.abs(afterLoad.x - beforeSave.x)).toBeLessThan(0.5);
  expect(Math.abs(afterLoad.z - beforeSave.z)).toBeLessThan(0.5);
  expect(afterLoad.seamWest).toBe(true);
  expect(afterLoad.hasItem).toBe(true);
  expect(afterLoad.invCount).toBe(beforeSave.invCount);

  // Also verify in-chapter Load button exists after reload inside Chapter 1's own Save modal
  await openInChapterSaveModal(page, fl);
  await expect(fl.locator('#modal-body button[data-load="slot1"]')).toBeVisible({ timeout: 10_000 });
  expect(errors).toEqual([]);
});
