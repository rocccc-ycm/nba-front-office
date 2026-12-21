const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('https://rocccc-ycm.github.io/nba-front-office/?e2e=' + Date.now(), { waitUntil: 'networkidle', timeout: 90000 });

    await page.locator('#welcomeNewBtn').click();
    await page.locator('#teamStep:not(.hidden)').waitFor();
    const teams = await page.locator('#teamPicker .pick-team').count();
    if (teams !== 30) throw new Error('Expected 30 team cards, found ' + teams);

    await page.locator('#teamPicker [data-team="BOS"]').click();
    await page.locator('#toSetupBtn').click();
    await page.locator('#settingsStep:not(.hidden)').waitFor({ timeout: 5000 });

    await page.locator('#startCareer').click();
    await page.locator('#onboard.hidden').waitFor({ timeout: 30000 });
    await page.locator('#foConsole').waitFor();
    await page.waitForFunction(() => {
      const node = document.querySelector('#foRailTeam');
      return node && node.textContent.trim() !== '' && node.textContent.trim() !== 'NOT SELECTED';
    }, null, { timeout: 15000 });

    await page.locator('[data-fo-nav="roster"]').click();
    await page.waitForFunction(() => document.querySelector('#section-roster')?.classList.contains('active'));

    const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    if (desktopOverflow) throw new Error('Desktop layout has horizontal overflow.');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    if (mobileOverflow) throw new Error('Mobile layout has horizontal overflow.');

    if (errors.length) throw new Error('Browser runtime errors: ' + errors.join(' | '));
    console.log('PASS: 30 teams render; selection → setup → career start; dashboard navigation; desktop/mobile overflow checks.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
