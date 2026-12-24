# Ashen Meridian — Automated Playwright & Accessibility QA Setup

## 1. Deploy the Patched Game Build
1. Keep `ashen-meridian-v26-backup.html` archived as your rollback copy.
2. Copy `ashen-meridian-v27.html` into your repository root as `index.html`.
3. Extract `ashen-meridian-playwright-qa.zip` into the repository root so it creates:
   - `package.json`
   - `playwright.config.js`
   - `tests/ashen-meridian.spec.js`
   - `.github/workflows/playwright-qa.yml`
   - `QA_SETUP.md`

## 2. Run Automatically in GitHub Actions (No Laptop Required)
1. Commit and push the files above to the `main` branch of `https://github.com/sozanfi/Ashen-Meridian-`.
2. Open the **Actions** tab on GitHub -> **Ashen Meridian Automated QA & Accessibility**.
3. The workflow runs automatically on every push/PR against local `index.html`, or click **Run workflow** and pass `https://sozanfi.github.io/Ashen-Meridian-/` to test the live GitHub Pages deployment directly.
4. Download the `ashen-meridian-qa-report` artifact to view the HTML test report, axe-core accessibility results, and any failure screenshots/traces.

## 3. Run Locally (Optional)
```bash
npm install
npx playwright install --with-deps chromium
npm run test:qa          # Tests local index.html on Desktop + Android Portrait + Android Landscape
npm run test:qa:live     # Tests https://sozanfi.github.io/Ashen-Meridian-/ directly
npm run report           # Opens Playwright HTML report
```
