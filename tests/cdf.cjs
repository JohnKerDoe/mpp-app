// Test : onglet CdF présent (4e), plus d'onglet Auj., ancienne sauvegarde sans CdF chargée sans erreur, 🔄 Cotes sur CdF.
// Usage : node tests/cdf.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris'});
  const calls = [];
  await ctx.route('https://**/*', r => { const u = r.request().url();
    if (/the-odds-api/.test(u)){ calls.push(u.replace(/apiKey=[^&]*/, '')); return r.fulfill({status:200, contentType:'application/json', headers:{'x-requests-remaining':'300'}, body:'[]'}); }
    r.fulfill({status:404, body:'{}'}); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(s => { if (localStorage.getItem('mpp-esperance-v2')) return; s = JSON.parse(JSON.stringify(s)); delete s.data.cdf; localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); localStorage.setItem('mpp-odds-key', 'K'); }, st);
  await p.goto(APP); await p.waitForTimeout(1500);
  const tabs = await p.$$eval('#tabs button', l => l.map(x => x.textContent.trim()));
  ok(tabs.join(',') === 'L1,L2,LdC,CdF', 'onglets : ' + tabs.join(' · '));
  await p.click('#tabs button[data-mode="cdf"]'); await p.waitForTimeout(300);
  const acc = await p.evaluate(() => getComputedStyle(document.body).getPropertyValue('--acc').trim());
  ok(/^#c8102e$/i.test(acc) || /^#d4213d$/i.test(acc), 'couleur CdF (' + acc + ')');
  await p.screenshot({path:'/tmp/cdf.png'});
  for (const v of ['bilans', 'ligue', 'pronos']){ const bt = await p.$('[data-view="' + v + '"]'); if (bt){ await bt.click(); await p.waitForTimeout(300); } }
  await p.click('#fetchOdds'); await p.waitForTimeout(1500);
  ok(calls.some(u => /soccer_france_coupe_de_france/.test(u)) || /CdF|Coupe/.test(await p.$eval('#impStatus', e => e.textContent)), '🔄 sur CdF : ' + (calls[0] || '').slice(0, 90) + ' — ' + (await p.$eval('#impStatus', e => e.textContent)).slice(0, 80));
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
