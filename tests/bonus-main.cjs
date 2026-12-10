// Test : un match terminé sans bonus connu apparaît dans Réglages → Bonus ; on tape les points du joueur (x2) → bonus enregistré.
// Usage : node tests/bonus-main.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
(async () => {
  const base = (st.data.ldc && st.data.ldc[0]) || st.data.l1[0];
  const m = JSON.parse(JSON.stringify(base)); delete m.qr;
  Object.assign(m, {home:'Lens', away:'Bodø/Glimt', ts:new Date(Date.now() - 20 * 36e5).toISOString(), day:'', time:'', pts:['94', '119', '94'], score:{h:3, a:3, src:'espn', at:new Date().toISOString()}});
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris'}); await ctx.route('https://**/*', r => r.fulfill({status:404, body:'{}'}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(([s, m]) => { if (localStorage.getItem('mpp-esperance-v2')) return; s = JSON.parse(JSON.stringify(s)); delete s.bonusExtra; s.data.ldc = (s.data.ldc || []).concat([m, Object.assign(JSON.parse(JSON.stringify(m)), {home:'Club A', away:'Club B', score:{h:5, a:4, src:'espn', at:m.score.at}, pts:['100', '120', '90']})]); localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); }, [st, m]);
  await p.goto(APP); await p.waitForTimeout(1500);
  await p.click('#setBtn'); await p.waitForTimeout(300);
  const h = await p.$eval('#bxMiss', e => e.closest('section.grp').previousElementSibling.textContent);
  ok(/à compléter/.test(h), 'titre de la rubrique : ' + h);
  await p.click('#settings h3.fold >> text=Bonus de score exact'); await p.waitForTimeout(200);
  const rows = await p.$$eval('#bxMiss .bxm span', l => l.map(x => x.textContent));
  ok(rows.some(r => /Lens 3-3 Bodø/.test(r)) && rows.some(r => /Club A 5-4/.test(r)), 'matchs listés : ' + rows.join(' / '));
  await p.screenshot({path:'/tmp/bonus-main.png'});
  const i = rows.findIndex(r => /Lens 3-3/.test(r));
  await p.fill('#bxMiss input[data-i="' + i + '"]', '378'); await p.click('#bxMiss button[data-i="' + i + '"]'); await p.waitForTimeout(400);
  const msg = await p.$eval('#impStatus', e => e.textContent);
  const ex = await p.evaluate(() => JSON.parse(localStorage.getItem('mpp-esperance-v2')).bonusExtra || {});
  const v = Object.keys(ex).filter(k => /^m:/.test(k)).map(k => ex[k]);
  ok(/bonus 70 enregistré/.test(msg) && v.indexOf('3-3:119:70') >= 0, '378 pts (x2) → bonus 70 : ' + msg);
  ok(!(await p.$$eval('#bxMiss .bxm span', l => l.map(x => x.textContent))).some(r => /Lens 3-3/.test(r)), 'le match disparaît de la liste');
  // « Personne » : le 2e match est retiré de la liste sans ajouter de bonus à la base
  const before = await p.$eval('#bxState', e => parseInt(e.textContent));
  const rows2 = await p.$$eval('#bxMiss .bxm span', l => l.map(x => x.textContent)), j = rows2.findIndex(r => /Club A 5-4/.test(r));
  await p.click('#bxMiss button[data-none="' + j + '"]'); await p.waitForTimeout(300);
  const after = await p.$eval('#bxState', e => parseInt(e.textContent)), rows3 = await p.$$eval('#bxMiss .bxm span', l => l.map(x => x.textContent));
  ok(j >= 0 && !rows3.some(r => /Club A/.test(r)) && after === before, '« Personne » : match retiré, base inchangée (' + before + ' → ' + after + ')');
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
