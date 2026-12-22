const { chromium } = require('playwright');

function assert(condition, message, details) {
  if (!condition) throw new Error(message + (details ? ' ' + JSON.stringify(details) : ''));
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  const consoleErrors = [];
  let auditStage = 'initial load';
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.addInitScript(() => {
      window.__foAuditWindowErrors = [];
      window.__foAuditLastClick = null;
      document.addEventListener('click', event => {
        const node = event.target?.closest?.('button,a,[onclick]') || event.target;
        window.__foAuditLastClick = node ? { tag: node.tagName, id: node.id, className: String(node.className || ''), text: (node.innerText || '').slice(0,100), onclick: node.getAttribute?.('onclick') } : null;
      }, true);
      window.addEventListener('error', event => window.__foAuditWindowErrors.push({
        message: event.message, filename: event.filename, line: event.lineno, column: event.colno,
        target: event.target?.tagName, targetId: event.target?.id,
        targetClass: typeof event.target?.className === 'string' ? event.target.className : '',
        activeElement: document.activeElement ? document.activeElement.outerHTML.slice(0,700) : '',
        lastClick: window.__foAuditLastClick,
        stack: event.error?.stack || ''
      }));
    });
    page.on('pageerror', error => errors.push({ message: error.message, stack: error.stack, stage: auditStage, url: page.url() }));
    page.on('console', message => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    await page.goto('https://rocccc-ycm.github.io/nba-front-office/?audit=' + Date.now(), {
      waitUntil: 'networkidle', timeout: 90000
    });

    await page.waitForFunction(() => window.__FO_AUDIT_FIXES_2027__ === true, null, { timeout: 15000 });
    const assetCheck = await page.evaluate(async () => {
      const css = document.querySelector('#fo-design-system-2027');
      const script = document.querySelector('#fo-audit-fixes-2027');
      const reg = await navigator.serviceWorker.getRegistration();
      const workerInfo = () => ({
        installing: reg?.installing ? {state:reg.installing.state,url:reg.installing.scriptURL} : null,
        waiting: reg?.waiting ? {state:reg.waiting.state,url:reg.waiting.scriptURL} : null,
        active: reg?.active ? {state:reg.active.state,url:reg.active.scriptURL} : null,
        controller: navigator.serviceWorker.controller?.scriptURL || null
      });
      const assetPaths = ['./sw.js','./manifest.webmanifest','./icons/icon.svg','./nba_schedule_2026_27.js','./courtside-2027.css?v=3','./audit-fixes-2027.js?v=3'];
      const responses = await Promise.all(assetPaths.map(async path => {
        try {
          const response = await fetch(path,{cache:'no-store'});
          return {path,status:response.status,ok:response.ok,type:response.headers.get('content-type')};
        } catch(error) { return {path,error:String(error)}; }
      }));
      let cachedCss=false,cachedAudit=false,cacheName=null;
      let cacheKeys=await caches.keys();
      if(reg){
        await Promise.race([navigator.serviceWorker.ready,new Promise(resolve=>setTimeout(resolve,15000))]);
        for(let attempt=0;attempt<20;attempt++){
          cacheKeys=await caches.keys();
          cacheName=cacheKeys.find(k=>k.includes('v17-audit-courtside'))||null;
          if(cacheName)break;
          await new Promise(resolve=>setTimeout(resolve,400));
        }
        if(cacheName){
          const cache=await caches.open(cacheName);
          cachedCss=!!(await cache.match(new URL('courtside-2027.css?v=3',location.href).href));
          cachedAudit=!!(await cache.match(new URL('audit-fixes-2027.js?v=3',location.href).href));
        }
      }
      return {
        cssInHead:!!css&&css.parentElement===document.head&&!!css.sheet,
        auditLoaded:!!script&&script.src.includes('audit-fixes-2027.js'),
        registered:!!reg,cacheName,cacheKeys, cachedCss,cachedAudit,
        worker:workerInfo(),responses
      };
    });
    assert(assetCheck.cssInHead && assetCheck.auditLoaded, 'The final design/audit assets are not loaded correctly.', assetCheck);
    assert(assetCheck.registered && assetCheck.cacheName && assetCheck.cachedCss && assetCheck.cachedAudit,
      'The installed app cache is missing the new CSS or audit JavaScript.', assetCheck);

    auditStage = 'onboarding';
    // Normal onboarding.
    await page.locator('#welcomeNewBtn').click();
    await page.locator('#teamStep:not(.hidden)').waitFor();
    await page.locator('#teamPicker [data-team="BOS"]').click();
    await page.locator('#toSetupBtn').click();
    await page.locator('#settingsStep:not(.hidden)').waitFor();
    await page.locator('#startCareer').click();
    await page.locator('#onboard.hidden').waitFor({ state: 'hidden', timeout: 30000 });
    await page.locator('#foConsole:not(.fo8-hidden)').waitFor({ timeout: 10000 });
    await page.waitForFunction(() => document.querySelector('#foRailTeam')?.textContent.trim() === 'BOSTON CELTICS');

    auditStage = 'section navigation';
    // Every primary section must render, not merely respond to a click.
    const sections = ['dashboard','roster','coaching','schedule','standings','trades','freeagency','draft','picks','statistics','awards'];
    for (const section of sections) {
      await page.locator('.fo-top-nav [data-fo-nav="' + section + '"]').click();
      await page.waitForFunction(key => document.querySelector('#section-' + key)?.classList.contains('active'), section);
      const text = await page.locator('#section-' + section).innerText();
      assert(text.trim().length > 15, 'Section rendered empty: ' + section);
    }

    auditStage = 'rotation save';
    // Rotation: a stale player key must not poison the visible 240-minute total.
    await page.locator('.fo-top-nav [data-fo-nav="roster"]').click();
    await page.locator('.roster-subnav button').nth(1).click();
    await page.locator('#rotationTotal').waitFor();
    const rotation = await page.evaluate(() => {
      state.rotationMinutes['removed-player-from-old-roster'] = 120;
      saveRotation();
      const ids = new Set(me().players.map(p => p.id));
      const map = state.rotationMinutes || {};
      return {
        total: Object.values(map).reduce((a,b) => a + Number(b || 0), 0),
        active: Object.values(map).filter(v => Number(v) > 0).length,
        stale: Object.keys(map).filter(id => !ids.has(id)),
        maximum: Math.max(...Object.values(map).map(Number))
      };
    });
    assert(rotation.total === 240 && rotation.active >= 5 && rotation.stale.length === 0 && rotation.maximum <= 48,
      'Rotation save left orphaned minutes or violated 240:00.', rotation);

    auditStage = 'release and re-sign';
    // Release and re-sign a player; lineup and minutes must stay roster-safe.
    const rosterMutation = await page.evaluate(() => {
      const team = me();
      state.customSettings.salaryCap = false;
      const cut = team.players.filter(p => !(state.lineup || []).includes(p.id)).sort((a,b) => a.ovr-b.ovr)[0];
      if (!cut) throw new Error('No bench player available for release test.');
      const oldId = cut.id;
      releasePlayer(oldId);
      const free = state.freeAgents.find(p => p.id === oldId);
      if (!free) throw new Error('Released player did not enter free agency.');
      signPlayer(free.id, 2, free.salary);
      const signed = team.players.find(p => p.id !== oldId && p.name === free.name);
      const rosterIds = new Set(team.players.map(p => p.id));
      return {
        count: team.players.length,
        signed: !!signed,
        lineupValid: (state.lineup || []).length === 5 && state.lineup.every(id => rosterIds.has(id)),
        rotationTotal: Object.values(state.rotationMinutes || {}).reduce((a,b) => a + Number(b || 0), 0),
        rotationStale: Object.keys(state.rotationMinutes || {}).filter(id => !rosterIds.has(id))
      };
    });
    assert(rosterMutation.count === 15 && rosterMutation.signed && rosterMutation.lineupValid &&
      rosterMutation.rotationTotal === 240 && rosterMutation.rotationStale.length === 0,
      'Release/sign broke roster or rotation integrity.', rosterMutation);

    auditStage = 'trade offer generation';
    // Stress the trade generator with a roster that has no eligible user asset.
    const tradeGuard = await page.evaluate(() => {
      const players = me().players, originals = players.map(p => [p.id, p.ovr]);
      players.forEach(p => { p.ovr = 99; });
      let thrown = null;
      try { generateTradeOffers(); } catch (e) { thrown = e.message; }
      originals.forEach(([id,ovr]) => { const p = me().players.find(x => x.id === id); if (p) p.ovr = ovr; });
      saveState();
      return { thrown, offers: (state.tradeOffers || []).length };
    });
    assert(!tradeGuard.thrown, 'Trade offer generation crashed on an empty eligible-player pool.', tradeGuard);

    auditStage = 'game room';
    // Simulate a user game and exercise pause, timeout, resume and final-box-score controls.
    await page.locator('.fo-top-nav [data-fo-nav="dashboard"]').click();
    await page.locator('#foAdvance').click();
    await page.locator('.fo7-room').waitFor({ timeout: 15000 });
    const boxScore = await page.evaluate(() => {
      const g = state.games.find(x => x.id === state.currentGameId) || state.lastResult;
      if (!g?.box) throw new Error('Current game is missing its box score.');
      const sum = side => (g.box[side] || []).reduce((n,p) => n + Number(p.pts || 0), 0);
      const minSum = side => (g.box[side] || []).reduce((n,p) => n + Number(p.minSec || 0), 0);
      return {
        homePoints: sum('home'), awayPoints: sum('away'),
        expectedHome: g.homeScore, expectedAway: g.awayScore,
        homeMinutes: minSum('home'), awayMinutes: minSum('away'),
        negativePoints: [...g.box.home,...g.box.away].some(p => p.pts < 0)
      };
    });
    assert(boxScore.homePoints === boxScore.expectedHome && boxScore.awayPoints === boxScore.expectedAway &&
      boxScore.homeMinutes === 14400 && boxScore.awayMinutes === 14400 && !boxScore.negativePoints,
      'Simulated box score does not reconcile to the match score / 240 minutes.', boxScore);

    await page.locator('#fo7PauseBtn').click();
    assert((await page.locator('#fo7PauseBtn').innerText()).includes('RESUME'), 'Pause button did not pause the game.');
    await page.locator('#fo7TimeoutBtn').click();
    assert((await page.locator('#fo7TimeoutCount').innerText()) === '6', 'Timeout counter did not decrement.');
    await page.locator('#fo7PauseBtn').click();
    await page.evaluate(() => skipLiveToEnd());
    await page.locator('.fo7-final-exit').waitFor();
    await page.locator('.fo7-exit').click();
    await page.locator('#section-dashboard.active').waitFor();

    auditStage = 'full regular season';
    // Complete the official 2026/27 fixture list, including dynamically-added Cup rounds.
    const seasonAudit = await page.evaluate(() => {
      fo5ProcessUntilDate('2027-05-01');
      if (!nextUserGame()) finishRegularSeason();
      const regular = state.games.filter(g => g.regularSeason !== false);
      const appearances = Object.fromEntries(state.teams.map(t => [t.id, 0]));
      regular.forEach(g => { appearances[g.home]++; appearances[g.away]++; });
      const cupFinal = state.games.find(g => g.type === 'cup-final');
      saveState();
      return {
        phase: state.phase,
        games: regular.length,
        minAppearances: Math.min(...Object.values(appearances)),
        maxAppearances: Math.max(...Object.values(appearances)),
        recordsValid: state.teams.every(t => t.wins + t.losses === 82),
        cupFinalPlayed: !!cupFinal?.played,
        cupFinalExcluded: cupFinal?.regularSeason === false,
        cupStage: state.cup?.stage,
        cupChampion: state.cup?.champion,
        savedChars: localStorage.getItem('nbaFrontOfficeSaveV1')?.length || 0
      };
    });
    assert(seasonAudit.phase === 'playoffs' && seasonAudit.games === 1230 &&
      seasonAudit.minAppearances === 82 && seasonAudit.maxAppearances === 82 &&
      seasonAudit.recordsValid && seasonAudit.cupFinalPlayed && seasonAudit.cupFinalExcluded &&
      seasonAudit.cupStage === 'complete' && seasonAudit.cupChampion,
      'Full-season schedule or NBA Cup integrity failed.', seasonAudit);
    assert(seasonAudit.savedChars > 0 && seasonAudit.savedChars < 2500000,
      'Career save is missing or still too large after compaction.', seasonAudit);

    auditStage = 'play-in and playoffs';
    // Play-In: verify three one-game fixtures per conference and correct participants.
    const playoffAudit = await page.evaluate(() => {
      runPlayoffs();
      const series = state.playoffs.series;
      const result = {};
      for (const conf of ['East','West']) {
        const ids = new Set(standings(conf).slice(0,10).map(t => t.id));
        const first = series.find(s => s.round === 'Play-In: 7/8' && ids.has(s.a) && ids.has(s.b));
        const ninth = series.find(s => s.round === 'Play-In: 9/10' && ids.has(s.a) && ids.has(s.b));
        const eighth = series.find(s => s.round === 'Play-In: 8th seed' && ids.has(s.a) && ids.has(s.b));
        result[conf] = {
          found: !!first && !!ninth && !!eighth,
          oneGame: [first,ninth,eighth].every(s => s?.oneGame && s.winsA + s.winsB === 1),
          correctEighth: !!eighth && eighth.a === first?.loser && eighth.b === ninth?.winner
        };
      }
      return { phase: state.phase, seriesCount: series.length, conferences: result };
    });
    assert(playoffAudit.phase === 'offseason' && playoffAudit.conferences.East.found &&
      playoffAudit.conferences.West.found && playoffAudit.conferences.East.oneGame &&
      playoffAudit.conferences.West.oneGame && playoffAudit.conferences.East.correctEighth &&
      playoffAudit.conferences.West.correctEighth,
      'Play-In bracket is not the correct three-game format.', playoffAudit);

    auditStage = 'draft pick trade';
    // Transfer a 2027 second-round pick in a real trade and ensure the draft order follows it.
    const pickTrade = await page.evaluate(() => {
      state.difficulty = 'Easy';
      state.customSettings.salaryCap = false;
      const user = me();
      const pick = user.picks.find(p => p.year === state.season + 1 && p.round === 2 && p.owner === user.id);
      if (!pick) throw new Error('User has no 2027 second-round pick to trade.');
      let completed = null;
      for (const other of state.teams.filter(t => t.id !== user.id)) {
        for (const send of user.players) {
          for (const receive of other.players) {
            const r = evaluateTradeForAI(other,[send],[receive]);
            const ratio = (r.aiReceives + 6) / Math.max(1,r.aiSends);
            if (r.salaryOK && r.rosterOK && ratio >= tradeThreshold()) {
              if (doTrade(user.id,other.id,[send.id],[receive.id],false,true)) {
                completed = { other: other.id, original: user.id };
                break;
              }
            }
          }
          if (completed) break;
        }
        if (completed) break;
      }
      if (!completed) return { completed:false };
      const slot = FO_AUDIT_2027.buildDraftPickAssets(state.season + 1)
        .find(p => p.originalOwner === completed.original && p.round === 2);
      return { completed:true, expectedOwner:completed.other, actualOwner:slot?.owner };
    });
    assert(pickTrade.completed && pickTrade.actualOwner === pickTrade.expectedOwner,
      'A traded draft pick did not change its draft owner.', pickTrade);

    auditStage = '60-pick draft';
    // Run all 60 picks. Each pick asset must be consumed exactly once.
    const draftAudit = await page.evaluate(() => {
      state.draftMode = 'normal';
      startDraft();
      let turns = 0;
      while (draftState && draftState.index < 60 && turns++ < 35) {
        runAIPicks();
        if (draftState.index >= 60) break;
        if (draftState.order[draftState.index] !== state.userTeam) {
          throw new Error('Draft stalled at a non-user pick: ' + draftState.order[draftState.index]);
        }
        const prospect = state.draftProspects.slice().sort((a,b) =>
          (b.ovr+(b.pot-b.ovr)*.35)-(a.ovr+(a.pot-a.ovr)*.35))[0];
        if (!prospect) throw new Error('No prospects remain for the user pick.');
        draftUserPick(prospect.id);
      }
      const remaining = state.teams.flatMap(t=>t.picks).filter(p=>p.year===state.season+1);
      return {
        index: draftState?.index,
        picks: draftState?.pickAssets?.length,
        consumed: draftState?.pickAssets?.filter(p=>p.used).length,
        remaining: remaining.length,
        userRoster: me().players.length
      };
    });
    assert(draftAudit.index === 60 && draftAudit.picks === 60 && draftAudit.consumed === 60 &&
      draftAudit.remaining === 0 && draftAudit.userRoster >= 10 && draftAudit.userRoster <= 15,
      'Draft did not consume the 60 traded/owned pick assets correctly.', draftAudit);

    auditStage = 'season rollover';
    // Start the following season; its calendar must use 2027/28 dates, 82 games per club,
    // a valid rotation and no retired/departed player IDs.
    const nextSeasonAudit = await page.evaluate(() => {
      startNextSeason();
      const team = me(), rosterIds = new Set(team.players.map(p=>p.id));
      const appearances = Object.fromEntries(state.teams.map(t=>[t.id,0]));
      state.games.forEach(g=>{appearances[g.home]++;appearances[g.away]++;});
      const minutes = Object.values(state.rotationMinutes||{}).reduce((a,b)=>a+Number(b||0),0);
      const dates = state.games.map(g=>g.date).sort();
      return {
        season: state.season, phase: state.phase, gameCount: state.games.length,
        minAppearances: Math.min(...Object.values(appearances)), maxAppearances: Math.max(...Object.values(appearances)),
        firstDate: dates[0], lastDate: dates.at(-1), minutes,
        lineupValid: state.lineup.length===5 && state.lineup.every(id=>rosterIds.has(id)),
        staleRotation: Object.keys(state.rotationMinutes||{}).filter(id=>!rosterIds.has(id)).length,
        futurePickAssets: FO_AUDIT_2027.buildDraftPickAssets(state.season+1).length
      };
    });
    assert(nextSeasonAudit.season === 2027 && nextSeasonAudit.phase === 'regular' &&
      nextSeasonAudit.gameCount === 1230 && nextSeasonAudit.minAppearances === 82 &&
      nextSeasonAudit.maxAppearances === 82 && nextSeasonAudit.firstDate.startsWith('2027-') &&
      nextSeasonAudit.lastDate.startsWith('2028-') && nextSeasonAudit.minutes === 240 &&
      nextSeasonAudit.lineupValid && nextSeasonAudit.staleRotation === 0 &&
      nextSeasonAudit.futurePickAssets === 60,
      'Second-season transition or generated calendar is corrupt.', nextSeasonAudit);

    await page.evaluate(() => saveState());
    const saveLength = await page.evaluate(() => localStorage.getItem('nbaFrontOfficeSaveV1')?.length || 0);
    assert(saveLength > 0 && saveLength < 2500000, 'Save did not persist within storage limits.', {saveLength});

    auditStage = 'reload and resume saved career';
    // Reload and resume verifies that the repaired state survives an actual browser restart.
    await page.reload({ waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForFunction(() => !!document.querySelector('#welcomeContinueBtn'), null, {timeout:15000});

    const handlersAfterReload = await page.evaluate(() => {
      const bad = [];
      document.querySelectorAll('[onclick],[onchange],[oninput],[onerror]').forEach((node,index) => {
        for (const attr of ['onclick','onchange','oninput','onerror']) {
          const source=node.getAttribute(attr); if(!source)continue;
          try { new Function('event',source); }
          catch(error){bad.push({index,attr,id:node.id,className:String(node.className||''),text:(node.innerText||'').slice(0,80),source:source.slice(0,600),error:error.message});}
        }
      });
      return {bad,lastClick:window.__foAuditLastClick,windowErrors:window.__foAuditWindowErrors||[]};
    });

    await page.locator('#welcomeContinueBtn').click();
    await page.locator('#foConsole:not(.fo8-hidden)').waitFor({timeout:15000});
    const restored = await page.evaluate(() => ({
      season: state.season, team: me().id, roster: me().players.length,
      schedule: state.games.length, dateStart: state.games[0]?.date,
      auditLoaded: window.__FO_AUDIT_FIXES_2027__ === true
    }));
    assert(restored.season === 2027 && restored.team === 'BOS' && restored.roster >= 10 &&
      restored.schedule === 1230 && restored.dateStart.startsWith('2027-') && restored.auditLoaded,
      'Career state did not survive reload/resume.', restored);

    // Final responsive check at a narrow phone size.
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
    assert(!overflow, 'Mobile layout overflows horizontally after the full career flow.');

    const runtimeDiagnostics = await page.evaluate(() => {
      const badHandlers = [];
      document.querySelectorAll('[onclick],[onchange],[oninput],[onerror]').forEach((node, index) => {
        for (const attr of ['onclick','onchange','oninput','onerror']) {
          const source = node.getAttribute(attr); if (!source) continue;
          try { new Function('event', source); }
          catch (error) { badHandlers.push({ index, attr, tag: node.tagName, id: node.id, className: String(node.className || ''), text: (node.innerText || '').slice(0,90), source: source.slice(0,500), error: error.message }); }
        }
      });
      return { windowErrors: window.__foAuditWindowErrors || [], badHandlers, lastClick: window.__foAuditLastClick } ;
    });
    if (errors.length || runtimeDiagnostics.windowErrors.length || runtimeDiagnostics.badHandlers.length)
      throw new Error('Browser runtime diagnostics at ' + auditStage + ': ' +
        JSON.stringify({ errors: errors.slice(0,30), windowErrors: runtimeDiagnostics.windowErrors.slice(0,30),
          badHandlers: runtimeDiagnostics.badHandlers.slice(0,30), lastClick: runtimeDiagnostics.lastClick }));

    if (consoleErrors.some(x => !/favicon|net::ERR_ABORTED/i.test(x)))
      throw new Error('Browser console errors: ' + consoleErrors.join(' | '));
    console.log('PASS: PWA cache; all sections; 240-minute rotation; release/sign; trade guard; game controls/box score; 82-game season; Cup; Play-In; traded draft picks; 2027/28 schedule; save/reload; mobile layout.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
