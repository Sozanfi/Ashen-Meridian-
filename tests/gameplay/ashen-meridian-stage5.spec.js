
const { test, expect } = require('@playwright/test');

const TARGET =
  process.env.TARGET_URL || 'http://127.0.0.1:4173/index.html';

async function startChapterTwo(page) {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });

  await expect(page.locator('#master-hub')).toBeVisible({
    timeout: 20000,
  });

  await page.locator('#btn-atlas').click();
  await expect(page.locator('#modal-bg')).toBeVisible();

  await page.locator('button[data-go="ch2"]').click();

  await expect(page.locator('#chapter-loader')).toBeHidden({
    timeout: 45000,
  });

  await expect(page.locator('#chapter-error')).toBeHidden({
    timeout: 5000,
  });

  const game = page.frames().find(
    frame => frame !== page.mainFrame()
  );

  expect(game, 'Chapter 2 iframe should exist').toBeTruthy();

  await expect(game.locator('#top-hud')).toHaveClass(/show/, {
    timeout: 30000,
  });

  return game;
}

test.describe('Ashen Meridian — Stage 5 Chapter 2 combat QA', () => {

  test('Chapter 2 runtime and combat verification', async ({ page }) => {
    const game = await startChapterTwo(page);

    const result = await game.evaluate(() => {
      return new Promise((resolve, reject) => {
        const reqId = 'stage5-ch2-combat';

        const timeout = setTimeout(() => {
          window.removeEventListener('message', handler);
          reject(new Error('Chapter 2 combat verification timed out'));
        }, 30000);

        function handler(event) {
          const data = event.data;

          if (
            !data ||
            data.type !== 'AM_VERIFY_GAMEPLAY_RES' ||
            data.reqId !== reqId
          ) {
            return;
          }

          clearTimeout(timeout);
          window.removeEventListener('message', handler);
          resolve(data.result);
        }

        window.addEventListener('message', handler);

        window.postMessage({
          type: 'AM_VERIFY_GAMEPLAY',
          reqId,
        }, '*');
      });
    });

    expect(result).toBeTruthy();
    expect(result.chapter).toBe('ch2');

    expect(
      result.error,
      'Runtime verification should not throw an error'
    ).toBeUndefined();

    const requiredChecks = [
      'Spawn Inside Walkable Bounds',
      '4-Dir Movement & Boundary Collision',
      'Structural Sight Toggle & Interactables',
      'Dialogue Open & Clean Close',
      'Ledger Modal Open/Close',
      'Combat Turn/Intent/Skill/Brace/Enemy/Advance',
      'Sigil Texture Cache & VFX Pool Ready',
    ];

    const checkNames = result.checks.map(check => check.name);

    expect(checkNames).toEqual(
      expect.arrayContaining(requiredChecks)
    );

    expect(
      result.ok,
      JSON.stringify(result.checks, null, 2)
    ).toBe(true);

    for (const check of result.checks) {
      expect(
        check.ok,
        `${check.name}: ${check.detail}`
      ).toBe(true);
    }
  });

});
