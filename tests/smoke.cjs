const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  const consoleErrors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    await page.goto('https://rocccc-ycm.github.io/nba-front-office/?e2e=' + Date.now(), { waitUntil: 'networkidle', timeout: 90000 });

    const coverDebug = await page.evaluate(() => ({
      version: document.querySelector('#welcomeStep')?.getAttribute('data-fo-cover-version'),
      headline: document.querySelector('#welcomeStep')?.innerText.slice(0, 180)
    }));
    if (coverDebug.version !== '3' || !coverDebug.headline.includes('OWN THE')) {
      throw new Error('New arena cover did not render. Diagnostics: ' + JSON.stringify(coverDebug) +
        ' | Page errors: ' + errors.join(' | ') + ' | Console: ' + consoleErrors.join(' | '));
    }

    await page.locator('#welcomeNewBtn').click();
    await page.locator('#teamStep:not(.hidden)').waitFor();
    await page.waitForTimeout(500);
    const teamScreenDebug = await page.evaluate(() => ({
      hasSearch: !!document.querySelector('#fo8TeamSearch'),
      teamStageClass: document.querySelector('#teamStep')?.className,
      teamStageText: document.querySelector('#teamStep')?.innerText.slice(0, 900),
      shellParent: document.querySelector('#foConsole')?.parentElement?.id || document.querySelector('#foConsole')?.parentElement?.tagName,
      onboardingClass: document.querySelector('#onboard')?.className,
      errorBox: document.querySelector('#fo8Error')?.textContent || ''
    }));
    if (!teamScreenDebug.hasSearch) {
      throw new Error('New team picker did not render. Diagnostics: ' + JSON.stringify(teamScreenDebug) +
        ' | Page errors: ' + errors.join(' | ') + ' | Console: ' + consoleErrors.join(' | '));
    }
    const teams = await page.locator('#teamPicker .pick-team').count();
    if (teams !== 30) throw new Error('Expected 30 team cards, found ' + teams);

    const celticsCard = page.locator('#teamPicker [data-team="BOS"]');
    if (!(await celticsCard.locator('.fo8-card-star').innerText()).includes('Jayson Tatum')) {
      throw new Error('The selected team card does not show its franchise star.');
    }
    await page.locator('#fo8TeamSearch').fill('Miami');
    if (await page.locator('#teamPicker [data-team="MIA"]:visible').count() !== 1) {
      throw new Error('Team search does not filter the directory.');
    }
    await page.locator('#fo8TeamSearch').fill('');
    await celticsCard.click();
    if (!(await page.locator('#teamPickPreview').innerText()).includes('Jayson Tatum')) {
      throw new Error('The live franchise scouting preview does not show the selected team star.');
    }

    await page.locator('#toSetupBtn').click();
    await page.locator('#settingsStep:not(.hidden)').waitFor({ timeout: 5000 });
    await page.locator('#startCareer').click();

    await page.locator('#onboard.hidden').waitFor({ state: 'hidden', timeout: 30000 });
    await page.locator('#foConsole:not(.fo8-hidden)').waitFor({ timeout: 10000 });
    await page.waitForFunction(() => {
      const node = document.querySelector('#foRailTeam');
      return node && node.textContent.trim() === 'BOSTON CELTICS';
    }, null, { timeout: 15000 });
    const navDebug = await page.evaluate(() => ({
      topbar: !!document.querySelector('#foConsole .fo-global-header'),
      topNavCount: document.querySelectorAll('#foConsole .fo-top-nav [data-fo-nav]').length,
      rail: !!document.querySelector('#foConsole .fo8-sidebar'),
      main: !!document.querySelector('#foConsole .fo8-main')
    }));
    if (!navDebug.topbar || navDebug.topNavCount !== 11 || navDebug.rail || !navDebug.main) {
      throw new Error('Top navigation redesign did not render. Diagnostics: ' + JSON.stringify(navDebug));
    }
    await page.waitForFunction(() => {
      const stylesheet = document.querySelector('#fo-design-system-2027');
      return !!(stylesheet && stylesheet.sheet);
    }, null, { timeout: 10000 });
    const designDebug = await page.evaluate(() => {
      const root = document.querySelector('#foConsole');
      const rail = document.querySelector('.fo-global-header');
      const main = document.querySelector('.fo8-main');
      return {
        version: document.querySelector('#fo-design-system-2027')?.getAttribute('href'),
        rootDisplay: getComputedStyle(root).display,
        columns: getComputedStyle(root).gridTemplateColumns,
        railDisplay: getComputedStyle(rail).display,
        railBackground: getComputedStyle(rail).backgroundColor,
        mainBackground: getComputedStyle(main).backgroundColor,
        navDisplay: getComputedStyle(document.querySelector('.fo-top-nav')).display
      };
    });
    if (!designDebug.version || designDebug.rootDisplay !== 'grid' ||
        !designDebug.columns.startsWith('254px') ||
        designDebug.railDisplay !== 'flex' ||
        designDebug.railBackground !== 'rgb(32, 45, 39)' ||
        designDebug.mainBackground !== 'rgb(242, 239, 230)' ||
        designDebug.navDisplay !== 'grid') {
      throw new Error('Courtside 2027 design system is not active. Diagnostics: ' + JSON.stringify(designDebug));
    }
    if (await page.locator('#foTeamCode').innerText() !== 'BOS') {
      throw new Error('The franchise shell opened with the wrong selected team.');
    }
    if (await page.locator('#fo8Error:visible').count()) {
      throw new Error('The game displayed an onboarding error: ' + await page.locator('#fo8Error').innerText());
    }

    await page.locator('[data-fo-nav="roster"]').first().click();
    await page.waitForFunction(() => document.querySelector('#section-roster')?.classList.contains('active'));
    await page.locator('[data-fo-nav="dashboard"]').first().click();
    await page.waitForFunction(() => document.querySelector('#section-dashboard')?.classList.contains('active'));

    const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    if (desktopOverflow) throw new Error('Desktop layout has horizontal overflow.');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    if (mobileOverflow) throw new Error('Mobile layout has horizontal overflow.');

    if (errors.length) throw new Error('Browser runtime errors: ' + errors.join(' | '));
    if (consoleErrors.length) throw new Error('Browser console errors: ' + consoleErrors.join(' | '));
    console.log('PASS: new welcome → 30-team directory → star preview → settings → career start; team identity; dashboard/roster navigation; desktop/mobile overflow checks.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
