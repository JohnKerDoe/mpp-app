// Test : JKD+ ouvert en appli (A) pendant qu'un favori ouvre un 2e onglet JKD+ (B) avec des données.
// A doit afficher le même écran de vérification, puis récupérer les matchs validés dans B, et les bonus.
// Usage : node tests/deux-fenetres.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
const PTS = 'JKDPTS1\n14;Vendredi 11 décembre;20h45;AJ Auxerre;Toulouse FC;119/119/73;20/25/54\n14;Samedi 12 décembre;17h15;Paris SG;Paris FC;49/136/150;80/15/5';
const BON = 'JKDBONUS1\n2685461;ldc;J.6;Viking;Feyenoord;3-2;102/122/85;70';
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris'});
  const errs = []; await ctx.route('https://**/*', r => r.fulfill({status:404, body:'{}'}));
  await ctx.addInitScript(s => { if (localStorage.getItem('mpp-esperance-v2')) return; s = JSON.parse(JSON.stringify(s)); delete s.bonusExtra; localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); }, st);
  const A = await ctx.newPage(); A.on('pageerror', e => errs.push('A : ' + e.message));
  await A.goto(APP); await A.waitForFunction(() => /bonus dans la base/.test(document.getElementById('bxState').textContent), null, {timeout:10000}); await A.waitForTimeout(4000);   // laisse A finir son démarrage (scores, bilans)
  const n0 = await A.$eval('#bxState', e => parseInt(e.textContent));
  // Bonus envoyés dans B
  const B = await ctx.newPage(); B.on('pageerror', e => errs.push('B : ' + e.message));
  await B.goto(APP + '#jkd=' + encodeURIComponent(BON));
  await A.waitForFunction(n => parseInt(document.getElementById('bxState').textContent) > n, n0, {timeout:20000}).catch(() => {});
  const n1 = await A.$eval('#bxState', e => parseInt(e.textContent));
  ok(n1 === n0 + 1, 'bonus importés dans B → visibles dans A (' + n0 + ' → ' + n1 + ')');
  // Points envoyés dans B
  await B.goto(APP + '#jkd=' + encodeURIComponent(PTS));
  await A.waitForFunction(() => document.querySelectorAll('#rList .qrow').length === 2, null, {timeout:20000}).catch(() => {});
  const rA = await A.$$eval('#rList .qrow', rs => rs.map(r => r.querySelector('[data-n="home"]').value));
  ok(!(await A.isHidden('#review')) && rA.length === 2 && rA[0] === 'AJ Auxerre', 'A affiche aussi l\'écran de vérification (' + rA.join(', ') + ')');
  await B.waitForSelector('#rSave', {state:'visible'}); await B.click('#rSave');
  await A.waitForFunction(() => document.getElementById('review').hidden && /Auxerre/.test(document.getElementById('recapList').textContent), null, {timeout:20000}).catch(() => {});
  ok(await A.isHidden('#review'), 'validé dans B → écran fermé dans A');
  const inA = await A.evaluate(() => (S => ['l1','l2','ldc'].some(m => (S.data[m] || []).some(x => /Auxerre/.test(x.home))))(JSON.parse(localStorage.getItem('mpp-esperance-v2'))));
  const shown = await A.$$eval('#recapList li[data-k]', l => l.map(x => x.textContent).join(' | '));
  ok(inA && /Auxerre/.test(shown), 'les matchs validés dans B s\'affichent dans A');
  // L'appli A qui enregistre ensuite ne doit pas écraser les matchs
  await A.evaluate(() => document.getElementById('tabs').querySelector('[data-mode="l2"]').click()); await A.waitForTimeout(300);
  const still = await B.evaluate(() => (S => ['l1','l2','ldc'].some(m => (S.data[m] || []).some(x => /Auxerre/.test(x.home))))(JSON.parse(localStorage.getItem('mpp-esperance-v2'))));
  ok(still, 'après une action dans A, les matchs sont toujours là');
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
