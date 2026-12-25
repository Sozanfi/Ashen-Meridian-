# Ashen Meridian — Stage 2 Gameplay QA

This suite is additive. It does not replace the existing smoke config, smoke suite, workflow, package.json, original Playwright config, original tests, or game HTML.

## Covered
- Launch Chapter 1 through the real chapter atlas and verify the embedded game reaches EXPLORE.
- Verify keyboard movement changes the live player object's position.
- Verify Structural Sight toggles with the Q shortcut.
- Use the real Save / Waypoint menu and verify a manual save record is persisted and parseable.
- On emulated Android portrait and landscape, verify touch controls activate and the Sight button toggles state.

## Not yet covered
Dialogue and quest progression; combat turn resolution and enemy AI; boss phases, defeat and rewards; equipment stat effects; reload/restore in a fresh browser context; complete chapter loops; physical Android hardware.

These need deterministic in-game setup before they can be tested reliably. Element presence alone is not proof of functionality.

## Run
`npx playwright test --config=playwright.gameplay.config.js`
