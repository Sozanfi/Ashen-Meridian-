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

test.describe('Ashen Meridian — Stage 5 runtime and combat QA', () => {

  test('Built-in runtime verification passes all gameplay checks', async ({ page }) => {
    await startChapterOne(page);

    const result = await page.evaluate(() => {
      const iframe = document.querySelector('#game-frame');

      if (!iframe || !iframe.contentWindow) {
        throw new Error('Chapter iframe is unavailable');
      }

      return new Promise((resolve, reject) => {
        const reqId = 'stage5-runtime-check';

        const timeout = setTimeout(() => {
          window.removeEventListener('message', handler);
          reject(new Error('Runtime verification timed out'));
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

        iframe.contentWindow.postMessage({
          type: 'AM_VERIFY_GAMEPLAY',
          reqId,
        }, '*');
      });
    });

    expect(result, 'Runtime verification should return a result')
      .toBeTruthy();

    expect(
      result.error,
      'Runtime verification should not throw an error'
    ).toBeUndefined();

    const checkNames = result.checks.map(check => check.name);

    const requiredChecks = [
      'Spawn Inside Walkable Bounds',
      '4-Dir Movement & Boundary Collision',
      'Structural Sight Toggle & Interactables',
      'Dialogue Open & Clean Close',
      'Ledger Modal Open/Close',
      'Combat Turn/Intent/Skill/Brace/Enemy/Advance',
      'Sigil Texture Cache & VFX Pool Ready',
    ];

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
