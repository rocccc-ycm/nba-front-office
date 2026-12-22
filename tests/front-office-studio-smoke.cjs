const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto('https://rocccc-ycm.github.io/nba-front-office/front-office-studio/?e2e=1', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForSelector('#start-career', { timeout: 20000 });
    await page.locator('[data-team="BOS"]').click();
    assert.match(await page.locator('.team-tile.selected').getAttribute('data-team'), /^BOS$/);
    await page.locator('#start-career').click();
    await page.waitForSelector('.hero-team-name');
    assert.match(await page.locator('.hero-team-name').innerText(), /Boston/);

    await page.locator('.nav-button[data-page="roster"]').click();
    assert.equal(await page.locator('.roster-table tr').count(), 15, 'Roster should contain 15 players');

    await page.locator('[data-page="standings"]').click();
    assert.equal(await page.locator('.standings-layout tbody tr').count(), 30, 'Standings should contain 30 NBA teams');

    await page.locator('[data-page="market"]').click();
    await page.locator('#trade-player').selectOption({ index: 1 });
    await page.locator('#trade-team').selectOption({ index: 1 });
    await page.locator('#trade-form button[type="submit"]').click();
    assert.equal(await page.locator('.history-item').count(), 1, 'Trade should be saved to transaction log');

    await page.locator('[data-page="draft"]').click();
    await page.locator('[data-action="draft"]').first().click();
    assert.equal(await page.locator('.prospect-card').count(), 9, 'Draft board should remain available after selecting a prospect');
    await page.locator('.nav-button[data-page="roster"]').click();
    assert.equal(await page.locator('.roster-table tr').count(), 15, 'Draft should preserve a 15-player roster');
    await page.locator('[data-page="schedule"]').click();
    await page.locator('[data-page="overview"]').click();
    await page.locator('[data-action="simulate"]').click();
    await page.waitForTimeout(100);
    assert.equal((await page.locator('.metric-card .metric-value').first().innerText()).trim(), '1 / 82', 'A simulated game should advance the season');

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('front-office-studio-save-v1')));
    assert.equal(stored.teamId, 'BOS');
    assert.equal(stored.gameIndex, 1);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.hero-team-name');
    assert.match(await page.locator('.hero-team-name').innerText(), /Boston/);
    assert.deepEqual(errors, [], 'Browser should not report uncaught JavaScript errors');
    console.log('Front Office Studio browser smoke test passed: onboarding, roster, standings, trade, draft, simulation and save persistence.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});