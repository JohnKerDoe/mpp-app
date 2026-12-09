// Test : un vieil onglet JKD+ (ancienne version) réécrit les données sans les bonus importés.
// Au rechargement, les bonus doivent être toujours là (rangés aussi à part).
// Usage : node tests/bonus-ecrase.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
const BON = 'JKDBONUS1\n2685461;ldc;J.6;Viking;Feyenoord;3-2;102/122/85;70\n2685462;ldc;J.6;AEK Athens;Galatasaray;3-3;94/119/94;70';
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({timezoneId:'Europe/Paris'}); await ctx.route('https://**/*', r => r.fulfill({status:404, body:'{}'}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(s => { if (localStorage.getItem('mpp-esperance-v2')) return; s = JSON.parse(JSON.stringify(s)); delete s.bonusExtra; localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); }, st);
  await p.goto(APP + '#jkd=' + encodeURIComponent(BON)); await p.waitForTimeout(1500);
  const n1 = await p.$eval('#bxState', e => parseInt(e.textContent));
  // Le vieil onglet écrase les données (sans bonusExtra), puis on rouvre l'appli
  await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('mpp-esperance-v2')); delete o.bonusExtra; localStorage.setItem('mpp-esperance-v2', JSON.stringify(o)); });
  await p.goto('about:blank'); await p.goto(APP); await p.waitForTimeout(1500);
  const n2 = await p.$eval('#bxState', e => parseInt(e.textContent));
  await p.click('#tabs button[data-mode="l2"]'); await p.waitForTimeout(300);   // une action qui enregistre
  const ex = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('mpp-esperance-v2')).bonusExtra || {}).length);
  ok(n1 === 276 && n2 === 276 && ex === 2, 'bonus gardés malgré l\'écrasement (' + n1 + ' → ' + n2 + ', ' + ex + ' dans les données)');
  ok(!errs.filter(e => !/localStorage/.test(e)).length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
