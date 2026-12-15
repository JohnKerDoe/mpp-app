// Test : 🔄 Cotes met à jour les cotes de chaque compétition qui joue bientôt (L1 et L2),
// puis les scores exacts des deux en UNE requête OddsPapi groupée.
// Usage : node tests/tout-mettre-a-jour.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
const base = (st.data.ldc && st.data.ldc[0]) || st.data.l1[0];
const T1 = new Date(Date.now() + 3 * 36e5).toISOString(), T2 = new Date(Date.now() + 5 * 36e5).toISOString();
const mk = (home, away, ts) => { const m = JSON.parse(JSON.stringify(base)); ['qr', 'score', 'cs', 'snap', 'prev', 'hist', 'scChg'].forEach(k => delete m[k]); return Object.assign(m, {home, away, ts, day:'', time:'', pts:['80', '120', '110'], odds:['', '', ''], crowd:['', '', '']}); };
const CS = {'m500':'Correct Score'}; const SC = ['0:0','1:0','0:1','1:1','2:0','0:2','2:1','1:2','2:2','3:0','0:3','3:1','1:3'];
SC.forEach((x, i) => CS['50' + (i + 10)] = x);
const csOdds = () => { const o = {}; SC.forEach((x, i) => o['50' + (i + 10)] = {players:{'0':{price:[9, 7, 11, 6.5, 9.5, 17, 8, 12, 13, 15, 34, 13, 21][i], active:true}}}); return {'500':{outcomes:o}}; };
const h2h = (h, a, t) => ({home_team:h, away_team:a, commence_time:t, bookmakers:[{key:'pinnacle', markets:[{key:'h2h', outcomes:[{name:h, price:-120}, {name:'Draw', price:260}, {name:a, price:300}]}, {key:'totals', outcomes:[{name:'Over', point:2.5, price:105}, {name:'Under', point:2.5, price:-115}]}]}]});
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris'});
  const calls = [];
  await ctx.route('https://**/*', r => {
    const u = r.request().url(), J = (x, h) => r.fulfill({status:200, contentType:'application/json', headers:h || {}, body:JSON.stringify(x)});
    if (/the-odds-api\.com/.test(u)){ calls.push('TOA ' + u.match(/sports\/([^/]+)/)[1]);
      if (/ligue_one/.test(u)) return J([h2h('Lens', 'Nice', T1)], {'x-requests-remaining':'350'});
      if (/ligue_two/.test(u)) return J([h2h('Pau', 'Laval', T2)], {'x-requests-remaining':'349'});
      return J([], {'x-requests-remaining':'349'}); }
    if (/oddspapi\.io/.test(u)){ const pth = u.replace(/^https:\/\/api\.oddspapi\.io\/v4/, '').replace(/[?&]apiKey=[^&]*/, ''); calls.push('OP ' + pth);
      if (/^\/account/.test(pth)) return J({subscription:{request_limit:250, request_count:12}});
      if (/^\/fixtures\?tournamentId=34/.test(pth)) return J([{fixtureId:'f1', participant1Name:'Lens', participant2Name:'Nice', startTime:T1}]);
      if (/^\/fixtures\?tournamentId=182/.test(pth)) return J([{fixtureId:'f2', participant1Name:'Pau', participant2Name:'Laval', startTime:T2}]);
      if (/^\/odds-by-tournaments/.test(pth)) return J([{fixtureId:'f1', startTime:T1, bookmakerOdds:{pinnacle:{markets:csOdds()}}}, {fixtureId:'f2', startTime:T2, bookmakerOdds:{pinnacle:{markets:csOdds()}}}]);
      return J([]); }
    r.fulfill({status:404, body:'{}'});
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(([s, a, c, CS]) => { if (localStorage.getItem('mpp-esperance-v2')) return; s = JSON.parse(JSON.stringify(s));
    s.data.l1 = [a]; s.data.l2 = [c]; s.data.ldc = []; s.mode = 'l1';
    localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); localStorage.setItem('mpp-odds-key', 'TESTKEY'); localStorage.setItem('mpp-oddspapi-key', 'OPTEST');
    localStorage.setItem('mpp-oddspapi-cache', JSON.stringify({tour:{l1:34, l2:182, ldc:7, cdf:null}, cs:CS, ou:{}}));
  }, [st, mk('Lens', 'Nice', T1), mk('Pau', 'Laval', T2), CS]);
  await p.goto(APP); await p.waitForTimeout(1500); calls.length = 0;
  await p.click('#fetchOdds');
  await p.waitForFunction(() => /Scores exacts/.test(document.getElementById('impStatus').textContent), null, {timeout:30000}).catch(() => {});
  await p.waitForTimeout(500);
  const msg = await p.$eval('#impStatus', e => e.textContent);
  console.log(msg); console.log(calls.join('\n'));
  const S = await p.evaluate(() => JSON.parse(localStorage.getItem('mpp-esperance-v2')));
  ok(calls.filter(c => /^TOA/.test(c)).length === 1 && /ligue_one/.test(calls.filter(c => /^TOA/.test(c))[0]), 'The Odds API : 1 requête, pour l\'onglet ouvert (L1)');
  ok(calls.filter(c => /odds-by-tournaments/.test(c)).length === 1 && calls.some(c => /tournamentIds=34,182/.test(c)), 'OddsPapi : 1 seule requête de scores exacts pour L1 + L2');
  ok(S.data.l1[0].cs && S.data.l2[0].cs && S.data.l1[0].odds, 'cotes L1 + scores exacts L1 et L2 enregistrés');
  ok(/🔄 Ligue 1/.test(msg) && /🎯 Scores exacts : L1 1\/1 · L2 1\/1/.test(msg), 'résumé unique');
  ok(S.mode === 'l1' && await p.isHidden('#fetchCS') && /Cotes \+ 🎯 Scores/.test(await p.$eval('#fetchOdds', e => e.textContent)), 'un seul bouton « 🔄 Cotes + 🎯 Scores », onglet gardé');
  await p.screenshot({path:'/tmp/tout-maj.png'});
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
