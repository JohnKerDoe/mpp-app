// Test : un match reçu sous d'autres noms → question « même match ? » posée une seule fois, puis retenue.
// Usage : node tests/rapprochement.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const p = await (await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris'})).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const t0 = new Date('2026-12-08T21:00:00+01:00');
  const ev = (h, a, oh, od, oa) => ({home_team:h, away_team:a, commence_time:t0.toISOString(), bookmakers:[{key:'pinnacle', markets:[{key:'h2h', outcomes:[{name:h, price:oh}, {name:'Draw', price:od}, {name:a, price:oa}]}]}]});
  let calls = 0;
  await p.route('https://**/*', r => {
    const u = r.request().url();
    if (/the-odds-api/.test(u)){ calls++; return r.fulfill({status:200, contentType:'application/json', headers:{'x-requests-remaining':'400', 'access-control-allow-origin':'*', 'access-control-expose-headers':'x-requests-remaining'},
      body:JSON.stringify([ev('Lens', 'Téfécé Occitanie', 150, 230, 200), ev('Strasbourg', 'Brest', 120, 240, 230)])}); }
    return r.fulfill({status:404, body:'{}'});
  });
  await p.clock.install({time:new Date('2026-12-08T18:00:00+01:00')});
  await p.addInitScript(([s, t]) => { if (localStorage.getItem('mpp-esperance-v2')) return; s = JSON.parse(JSON.stringify(s)); s.mode = 'l1'; delete s.assoc;
    const base = {day:'Mardi 8 décembre', time:'21h00', ts:t, pts:['80', '120', '110'], odds:['', '', ''], crowd:['', '', ''], jn:15};
    s.data.l1 = [Object.assign({home:'Lens', away:'Toulouse'}, base), Object.assign({home:'Strasbourg', away:'Brest'}, base)];
    localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); localStorage.setItem('mpp-odds-key', 'TEST'); }, [st, t0.toISOString()]);
  await p.goto(APP); await p.clock.runFor(2500); await p.waitForFunction(() => !document.getElementById('splash'));
  const run = async () => { await p.click('#fetchOdds'); await p.clock.runFor(1500); await p.waitForTimeout(300); };
  await run();
  const q1 = await p.$$eval('.assocq .aq', r => r.map(x => x.innerText.replace(/\n/g, ' ')));
  console.log(q1);
  const odds0 = await p.evaluate(() => JSON.parse(localStorage.getItem('mpp-esperance-v2')).data.l1.map(m => m.odds[0]));
  ok(q1.length === 1 && /Lens/.test(q1[0]) && /Occitanie/.test(q1[0]), 'question posée pour le seul rapprochement (Lens)');
  ok(!odds0[0] && odds0[1], 'Lens attend la réponse, Strasbourg (même nom) mis à jour');
  await p.click('.assocq .aq button[data-a="ok"]'); await p.waitForTimeout(200);
  const odds1 = await p.evaluate(() => JSON.parse(localStorage.getItem('mpp-esperance-v2')).data.l1.map(m => m.odds[0]));
  ok(odds1[0], '✓ Oui : cotes appliquées à Lens');
  await run();
  const q2 = await p.$$('.assocq .aq'), txt = await p.$eval('#impStatus', e => e.innerText);
  ok(q2.length === 0 && !/vérifie/.test(txt), 'deuxième rafraîchissement : plus de question ni d\'avertissement');
  ok(!errs.length, 'aucune erreur JS ' + errs.join(' | '));
  await b.close(); process.exit(fails ? 1 : 0);
})();
