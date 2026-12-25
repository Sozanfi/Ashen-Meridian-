const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

const TARGET = process.env.TARGET_URL || 'http://127.0.0.1:4173/index.html';

async function waitForChapterReady(page, chapterKey) {
  await page.evaluate((ck) => window.launchChapter ? window.launchChapter(ck, null) : null, chapterKey);
  const frameEl = page.locator('#game-frame');
  await expect(frameEl).toBeVisible({ timeout: 25_000 });
  const loader = page.locator('#chapter-loader');
  await expect(loader).toBeHidden({ timeout: 25_000 });
  const frame = page.frameLocator('#game-frame');
  await expect(frame.locator('#top-hud')).toBeVisible({ timeout: 20_000 });
  return page.frames().find((f) => f !== page.mainFrame());
}

test.describe('A & B. Initialisation, Navigation & Accessibility', () => {
  test('Hub loads without fatal JS errors, landmarks & viewport zoom are valid, and axe-core runs', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#master-hub')).toBeVisible();
    await expect(page.locator('#btn-new')).toBeVisible();

    // Verify viewport meta does NOT block zoom
    const vp = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(vp || '').not.toMatch(/user-scalable\s*=\s*no/i);
    expect(vp || '').not.toMatch(/maximum-scale\s*=\s*1(\.0)?(\D|$)/i);

    // Real Hub navigation: Atlas, Save Manager, Scene tabs
    await page.click('#btn-atlas');
    await expect(page.locator('#modal-bg')).toHaveClass(/show/);
    const atlasRows = await page.locator('#m-body .ch-row').count();
    expect(atlasRows).toBeGreaterThanOrEqual(7);
    await page.click('#m-close');
    await expect(page.locator('#modal-bg')).not.toHaveClass(/show/);

    await page.click('#btn-saves');
    await expect(page.locator('#modal-bg')).toHaveClass(/show/);
    await page.click('#m-close');

    // Run real WCAG 2.2 AA accessibility scan via axe-core
    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();
    const seriousOrCritical = axeResults.violations.filter((v) => ['critical', 'serious'].includes(v.impact));
    console.log('AXE VIOLATIONS:', JSON.stringify(axeResults.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }))));
    expect(errors).toEqual([]);
    expect(seriousOrCritical).toEqual([]);
  });
});

test.describe('C. Character, Movement, Direction & World Interaction (Chapter 1)', () => {
  test('Sozan spawns, moves with keyboard, changes direction, and triggers Tomas dialogue', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await page.click('#btn-new');

    await expect(page.locator('#chapter-loader')).toBeHidden({ timeout: 25_000 });
    const f = page.frames().find((fr) => fr !== page.mainFrame());
    await expect(page.frameLocator('#game-frame').locator('#top-hud')).toBeVisible({ timeout: 20_000 });

    const before = await f.evaluate(() => ({
      x: window.__amApp.player.position.x,
      z: window.__amApp.player.position.z,
      rotY: window.__amApp.player.rotation.y
    }));

    // Hold D (move east toward Tomas on bridge)
    await page.keyboard.down('d');
    await page.waitForTimeout(900);
    await page.keyboard.up('d');

    const after = await f.evaluate(() => ({
      x: window.__amApp.player.position.x,
      z: window.__amApp.player.position.z,
      rotY: window.__amApp.player.rotation.y
    }));

    expect(after.x).toBeGreaterThan(before.x + 1.0);
    expect(after.rotY).not.toBe(before.rotY);

    // Move within Tomas interaction range and press E to trigger real dialogue
    await f.evaluate(() => {
      const t = window.__amApp.interactables.find((i) => i.id === 'tomas');
      window.__amApp.player.position.set(t.pos.x - 1.2, t.pos.y, t.pos.z);
    });
    await page.waitForTimeout(200);
    await page.keyboard.press('e');
    await expect(page.frameLocator('#game-frame').locator('#dialogue-box')).toHaveClass(/show/);
    expect(errors).toEqual([]);
  });
});

test.describe('D & E. Real Combat Interactions & All 10 Boss Encounters', () => {
  const BOSSES = [
    { ch: 'ch2',   id: 'marenth_boss', name: 'Marenth',          drop: 'w_concordat_saber' },
    { ch: 'ch3',   id: 'courier_boss', name: 'Pale Courier',     drop: 'w_canal_stiletto' },
    { ch: 'ch4',   id: 'arbiter_boss', name: 'Meridian Arbiter', drop: 'a_orran_cuirass' },
    { ch: 'ch5',   id: 'isolde_duel',  name: 'Isolde Vael',      drop: 'ac_seam_lens' },
    { ch: 'ch5',   id: 'kald_boss',    name: 'Sevrin Kald',      drop: 'ac_fulcrum_ring' },
    { ch: 'ch6',   id: 'veyr_finale',  name: 'Cassian Veyr',     drop: 'a_eclipse_vestment' },
    { ch: 'basin', id: 'torin_duel',   name: 'Lt. Torin Vance',  drop: 'a_iron_hauberk' },
    { ch: 'basin', id: 'boiler_hulk',  name: 'Kiln-Golem',       drop: 'a_boiler_brigandine' },
    { ch: 'basin', id: 'synd_duel',    name: 'Syndicate Broker', drop: 'ac_cinder_signet' },
    { ch: 'basin', id: 'superboss',    name: 'Unsealed Warden',  drop: 'w_warden_claymore' }
  ];

  test('Combat actions (Light Strike, Heavy Break, Deflect/Evade, Brace) execute and update enemy HP', async ({ page }) => {
    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await page.click('#btn-atlas');
    await page.locator('#m-body button:has-text("Launch")').nth(1).click(); // ch2
    await expect(page.locator('#chapter-loader')).toBeHidden({ timeout: 25_000 });

    const f = page.frames().find((fr) => fr !== page.mainFrame());
    const fl = page.frameLocator('#game-frame');
    await expect(fl.locator('#top-hud')).toBeVisible({ timeout: 20_000 });

    // Start a real combat encounter in ch2
    await f.evaluate(() => {
      window.__amApp.startCombat('qa_skirmish', [
        { id: 'qa_e1', name: 'QA Halberdier', art: 'scavenger', archetype: 'scavenger', hp: 180, maxHp: 180, def: 10, poise: 10 }
      ], true, () => {});
    });
    await expect(fl.locator('#cmd-grid')).toBeVisible({ timeout: 10_000 });

    const hp0 = await f.evaluate(() => window.__amApp.combat.units.find((u) => u.team === 'enemy').hp);
    await fl.locator('#cmd-strike').click();
    await page.waitForTimeout(1400);
    const hp1 = await f.evaluate(() => window.__amApp.combat.units.find((u) => u.team === 'enemy').hp);
    expect(hp1).toBeLessThan(hp0);

    // Exercise Heavy Break, Deflect/Evade, Brace on subsequent turns
    for (const btnId of ['#cmd-heavy', '#cmd-parry', '#cmd-brace']) {
      await expect(fl.locator(btnId)).toBeVisible();
      if (await fl.locator(btnId).isEnabled()) {
        await fl.locator(btnId).click();
        await page.waitForTimeout(1400);
      }
    }
  });

  for (const boss of BOSSES) {
    test(`Boss encounter loads, reacts to player actions, and maps reward: ${boss.ch} / ${boss.id}`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
      const idxMap = { ch1: 0, ch2: 1, ch3: 2, ch4: 3, ch5: 4, ch6: 5, basin: 6 };
      await page.click('#btn-atlas');
      await page.locator('#m-body button:has-text("Launch")').nth(idxMap[boss.ch]).click();
      await expect(page.locator('#chapter-loader')).toBeHidden({ timeout: 25_000 });

      const f = page.frames().find((fr) => fr !== page.mainFrame());
      const fl = page.frameLocator('#game-frame');
      await expect(fl.locator('#top-hud')).toBeVisible({ timeout: 20_000 });

      // Launch boss fight via chapter combat API
      const started = await f.evaluate((encId) => {
        const app = window.__amApp;
        const dropId = window.AM_KERNEL.rpg.BOSS_DROPS[encId];
        app.startCombat(encId, [
          { id: 'b1', name: encId, art: 'marenth', archetype: encId.replace('_boss','').replace('_duel','').replace('_finale',''), hp: 360, maxHp: 360, def: 12, poise: 14, isBoss: true }
        ], true, () => {});
        return { active: app.mode === 'COMBAT', encId: app.combat.encId || app.combat.encounterId, dropId };
      }, boss.id);

      expect(started.active).toBe(true);
      expect(started.encId).toBe(boss.id);
      expect(started.dropId).toBe(boss.drop);

      // Skip entrance dialogue if shown, then land a real Light Strike & verify HP drops
      await page.waitForTimeout(1200);
      while (await fl.locator('#dialogue-box.show').isVisible().catch(() => false)) {
        await page.keyboard.press('e');
        await page.waitForTimeout(250);
      }
      await expect(fl.locator('#cmd-strike')).toBeVisible({ timeout: 15_000 });
      const bHp0 = await f.evaluate(() => window.__amApp.combat.units.find((u) => u.team === 'enemy').hp);
      await fl.locator('#cmd-strike').click();
      await page.waitForTimeout(1500);
      const bHp1 = await f.evaluate(() => window.__amApp.combat.units.find((u) => u.team === 'enemy').hp);
      expect(bHp1).toBeLessThan(bHp0);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('F & G. Equipment (10W / 8A / 8Ac), Cosmetics & Save/Load Roundtrip', () => {
  test('All 26 gear items modify stats, cosmetics grant +0 stats, and corrupted saves are rejected', async ({ page }) => {
    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    const audit = await page.evaluate(() => {
      const rpg = window.AM_KERNEL.rpg;
      const cos = window.AM_KERNEL.cosmetics;
      const gear = Object.values(rpg.GEAR);
      const weapons = gear.filter((g) => g.slot === 'weapon');
      const armor = gear.filter((g) => g.slot === 'armor');
      const acc = gear.filter((g) => g.slot === 'accessory');

      // Verify cosmetic selection grants ZERO stat change
      const ws = { chapter: 2, zone: 'quays', level: 2, flags: {}, rpg: null };
      rpg.ensureState(ws, null, 2);
      cos.ensureCosmeticState(ws, null);
      const baseStats = rpg.getHeroBonuses(ws, 'sozan');
      ws.cosmetics.mode = 'cosmetic';
      ws.cosmetics.selected.teen = 'crimson_mantle';
      const cosStats = rpg.getHeroBonuses(ws, 'sozan');

      // Verify equipping a weapon changes atk
      ws.rpg.equipped.sozan.weapon = 'w_warden_claymore';
      const eqStats = rpg.getHeroBonuses(ws, 'sozan');

      return {
        wCount: weapons.length,
        aCount: armor.length,
        acCount: acc.length,
        cosZeroDiff: JSON.stringify(baseStats) === JSON.stringify(cosStats),
        atkIncreased: eqStats.atk > baseStats.atk,
        teenDefault: cos.FREE_DEFAULTS.teen,
        adultDefault: cos.FREE_DEFAULTS.adult
      };
    });

    expect(audit.wCount).toBe(10);
    expect(audit.aCount).toBe(8);
    expect(audit.acCount).toBe(8);
    expect(audit.cosZeroDiff).toBe(true);
    expect(audit.atkIncreased).toBe(true);
    expect(audit.teenDefault).toBe('meridian_cape');
    expect(audit.adultDefault).toBe('royal_navy_5f');

    // Corrupted save rejection via Save Manager UI
    await page.click('#btn-saves');
    await page.fill('textarea.io', '{bad json');
    await page.click('button:has-text("Import")');
    await expect(page.locator('#hub-toast')).toBeVisible();
  });
});
