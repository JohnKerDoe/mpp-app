// Test : capture « Mes pronos » avec le nouvel affichage MPP (déc. 2026 : majuscules, police condensée).
// Le texte lu par la reconnaissance (Tesseract, fixé dans fixtures/) doit donner les 9 matchs, bien datés.
// Usage : node tests/ocr-nouvel-affichage.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html'), FX = path.join(__dirname, 'fixtures');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
const T = [fs.readFileSync(path.join(FX, 'ocr-mpp-2027.txt'), 'utf8'), fs.readFileSync(path.join(FX, 'ocr-mpp-2027-b.txt'), 'utf8')];
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris'}); await ctx.route('https://**/*', r => r.fulfill({status:404, body:'{}'}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(([s, T]) => { window.Tesseract = {createWorker: async () => { let i = 0; return {setParameters: async () => {}, recognize: async () => ({data:{text:T[Math.min(i++, T.length - 1)]}}), terminate: async () => {}}; }};
    if (localStorage.getItem('mpp-esperance-v2')) return; s = JSON.parse(JSON.stringify(s)); s.mode = 'l2'; localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); }, [st, T]);
  await p.goto(APP); await p.waitForTimeout(1500);
  await p.click('#tabs button[data-mode="l2"]');
  await p.setInputFiles('#qFile', path.join(FX, 'ocr-mpp-2027.jpg')); await p.waitForTimeout(3000);
  const msg = await p.$eval('#impStatus', e => e.textContent);
  const rows = await p.$$eval('#rList .qrow', rs => rs.map(r => [...r.querySelectorAll('input')].map(i => i.value).join('|') + ' @ ' + (r.querySelector('.qmeta') || {}).textContent));
  ok(rows.length === 9 && /9 matchs lus sur 9/.test(msg), msg);
  ok(rows[0] === 'Clermont|Pau FC|101|107|91 @ Samedi 2 janvier · 19h00', 'Clermont lu malgré « 4107 » : ' + rows[0]);
  ok(rows.some(r => /^Dunkerque\|Boulogne\|81\|109\|112/.test(r)) && rows.some(r => /^Grenoble\|FCSM\|94\|104\|97/.test(r)), 'noms remis en minuscules, sigles gardés');
  ok(rows.filter(r => /Lundi 4 janvier/.test(r)).length === 3, 'titre « LUNDI JANVIER » sans numéro → lundi 4 janvier (3 matchs)');
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
