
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

  const game = page.frames().find(
    frame => frame !== page.mainFrame()
  );

  expect(game, 'Chapter 1 iframe should exist').toBeTruthy();

  await expect(game.locator('#top-hud')).toHaveClass(/show/, {
    timeout: 30000,
  });

  return game;
}

async function startVillageSquare(page) {
  const game = await startChapterOne(page);

  // Enter the correct Chapter 1 zone for the NPC quest tests.
  await game.evaluate(() => {
    window.__amApp.transitionTo(
      'square',
      { x: 0, z: 0 },
      '',
      ''
    );
  });

  await expect.poll(async () => {
    return game.evaluate(() => ({
      zone: window.__amApp.ws.zone,
      mode: window.__amApp.mode,
    }));
  }, { timeout: 15000 }).toEqual({
    zone: 'square',
    mode: 'EXPLORE',
  });

  return game;
}

test.describe('Ashen Meridian — Stage 4 NPC and quest QA', () => {

  test('Old Bess does not give the sage before Maren assigns the task', async ({ page }) => {
    const game = await startVillageSquare(page);

    const result = await game.evaluate(() => {
      const app = window.__amApp;

      app.onSpeakBess();

      return {
        mode: app.mode,
        gotSage: app.ws.flags.gotSage,
        hasSage: app.ws.inventory.some(item => item.id === 'sage'),
        speaker: app.dlg.lines[0].name,
        dialogue: app.dlg.lines[0].text,
      };
    });

    expect(result.mode).toBe('DIALOGUE');
    expect(result.gotSage).toBe(false);
    expect(result.hasSage).toBe(false);
    expect(result.speaker).toBe('Old Bess');
    expect(result.dialogue).toContain('mother');
  });

  test('Maren assigns the sage quest and delivery updates progression', async ({ page }) => {
    const game = await startVillageSquare(page);

    const result = await game.evaluate(() => {
      const app = window.__amApp;

      // Maren assigns the quest.
      app.onSpeakMarenSquare();

      const assigned = app.ws.flags.spokeMarenSquare;

      // Old Bess provides the quest item.
      app.onSpeakBess();

      const collected = {
        gotSage: app.ws.flags.gotSage,
        count: app.ws.inventory.filter(
          item => item.id === 'sage'
        ).length,
      };

      // Speak to Bess again to check duplicate protection.
      app.onSpeakBess();

      const duplicateCount = app.ws.inventory.filter(
        item => item.id === 'sage'
      ).length;

      // Return to Maren and deliver the item.
      app.onSpeakMarenSquare();

      app.updateHUDText();

      return {
        assigned,
        gotSage: collected.gotSage,
        initialItemCount: collected.count,
        duplicateCount,
        delivered: app.ws.flags.deliveredSage,
        objective: document.getElementById('obj-line').textContent,
      };
    });

    expect(result.assigned).toBe(true);
    expect(result.gotSage).toBe(true);
    expect(result.initialItemCount).toBe(1);
    expect(result.duplicateCount).toBe(1);
    expect(result.delivered).toBe(true);
    expect(result.objective).toContain('Homestead');
  });

  test('Doran records the Ridge Surveyors information in the journal data', async ({ page }) => {
    const game = await startVillageSquare(page);

    const result = await game.evaluate(() => {
      const app = window.__amApp;

      app.onSpeakDriver();

      const firstCount = app.ws.documents.filter(
        doc => doc.id === 'doc_ridge'
      ).length;

      const firstFlag = app.ws.flags.heardDrivers;

      // Repeat interaction to verify the document is not duplicated.
      app.onSpeakDriver();

      const secondCount = app.ws.documents.filter(
        doc => doc.id === 'doc_ridge'
      ).length;

      const document = app.ws.documents.find(
        doc => doc.id === 'doc_ridge'
      );

      return {
        firstFlag,
        firstCount,
        secondCount,
        title: document?.title ?? null,
        hasEvidence: document?.body?.includes('iron rods') ?? false,
      };
    });

    expect(result.firstFlag).toBe(true);
    expect(result.firstCount).toBe(1);
    expect(result.secondCount).toBe(1);
    expect(result.title).toBe('Overheard: Ridge Surveyors');
    expect(result.hasEvidence).toBe(true);
  });

});
