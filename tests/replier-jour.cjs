// Test : replier / déplier un jour dans la liste des pronos (mémorisé sur l'appareil) + bouton 📷 Points masqué.
// Usage : node tests/replier-jour.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris'});
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await ctx.route('https://**/*', r => r.fulfill({status:404, body:'{}'}));
  await p.addInitScript(s => { if (localStorage.getItem('mpp-esperance-v2')) return; localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); }, st);
  await p.goto(APP); await p.waitForTimeout(2000);
  ok(!(await p.isVisible('#qShot')) && await p.isVisible('#qPaste'), 'bouton 📷 Points masqué, 📋 MPP visible');
  // onglet avec le plus de jours
  const md = await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('mpp-esperance-v2')); let best = 'l1', n = -1; ['l1','l2','ldc'].forEach(m => { const d = new Set((S.data[m] || []).map(x => x.day)).size; if (d > n){ n = d; best = m; } }); return best; });
  await p.click('#tabs button[data-mode="' + md + '"]'); await p.waitForTimeout(300);
  const seps = await p.$$eval('#recapList li.rsep', l => l.length);
  if (!seps){ console.log('(pas de match dans la sauvegarde : test sauté)'); await b.close(); process.exit(0); }
  const all = await p.$$eval('#recapList li[data-k]', l => l.length);
  const day = await p.$eval('#recapList li.rsep', e => e.dataset.fold);
  await p.click('#recapList li.rsep'); await p.waitForTimeout(200);
  const hid = await p.$$eval('#recapList li.fold', l => l.filter(x => getComputedStyle(x).display === 'none').length);
  const lab = await p.$eval('#recapList li.rsep', e => e.textContent);
  ok(hid > 0 && hid <= all && /masqué/.test(lab), 'jour replié : ' + lab + ' (' + hid + '/' + all + ' cachés)');
  await p.waitForTimeout(500); await p.reload(); await p.waitForFunction(() => document.querySelectorAll('#recapList li.rsep').length > 0, null, {timeout:10000}); await p.waitForTimeout(500);
  ok(await p.$$eval('#recapList li.fold', l => l.length) === hid, 'le pli est gardé après rechargement');
  await p.click('#recapList li.rsep[data-fold="' + day + '"]'); await p.waitForTimeout(200);
  ok(await p.$$eval('#recapList li.fold', l => l.length) === 0, 'jour déplié');
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
