# Ashen Meridian — Playwright QA revision

## Why this revision exists

The previous GitHub Actions run executed 51 tests (17 authored tests × 3 projects) with one worker and one retry. It reached the 30-minute job limit and was cancelled.

The logs show:
- The seven-chapter boot test passed on desktop (54 seconds).
- The hub/accessibility test failed twice.
- The movement/dialogue test failed twice.
- The combat test failed twice.
- Boss tests repeatedly failed after approximately 2.1 minutes each. The first six boss cases consumed most of the job before the remaining tests could run.

The previous 742 MB artifact was largely avoidable browser trace/video output. The artifact upload succeeded, but the test job did not complete.

## What this revision changes

- Adds a separate fast smoke configuration; the original full suite and config are retained for reference.
- Runs the seven-chapter boot sweep once on desktop rather than repeating it on all three projects.
- Runs hub and viewport-bound checks on desktop, Android portrait and Android landscape emulation.
- Disables automatic retries in the smoke suite so failures remain visible and do not silently double runtime.
- Turns off video and tracing for routine smoke runs; retains failure screenshots.
- Sets a 15-minute job limit and a compact artifact upload.
- Keeps the game HTML untouched.

## What this smoke suite does NOT prove

A green smoke run is not a complete game certification. It does not yet prove:
- successful movement, NPC dialogue, or touch movement;
- combat action resolution, enemy turns, boss defeat, phases, or boss rewards;
- every weapon/armour/accessory effect;
- save/load persistence and corrupted-save recovery;
- all quests, story choices, endings, or Meridian Basin rewards;
- performance on a physical Android device.

These remain separate diagnostic tasks. Do not mark them PASS based on element existence or synthetic test setup.

## Install and run

```bash
npm install
npx playwright install chromium
npm run test:qa
```

The original suite remains available as `npm run test:qa:legacy`, but it should not be used as the default CI job until its long-running boss setup and failing assumptions are repaired.

## Safe rollout

Upload these files to a separate branch named `qa-revision`, not directly over `main`. Preserve `index.html` and the original `playwright.config.js` / `tests/ashen-meridian.spec.js`. Review the diff and smoke results before considering any merge.
