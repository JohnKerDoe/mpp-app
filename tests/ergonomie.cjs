// Test : glisser pour changer de compétition (L1 → L2 → LdC → CdF), Réglages repliables. (L'onglet Auj. a été retiré.)
// Usage : node tests/ergonomie.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
// Matchs du jour fabriqués : un en L1 à 21h00, un en LdC à 18h45 (aujourd'hui), pour que le test marche n'importe quel jour
const d = new Date(); const eod = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59).getTime();
const rel = min => new Date(Math.min(Date.now() + min * 6e4, eod - (90 - min) * 6e4)).toISOString();   // plus tard aujourd'hui (test à lancer avant ~22h)
const base = (st.data.ldc && st.data.ldc[0]) || (st.data.l1 && st.data.l1[0]) || (st.data.l2 && st.data.l2[0]);
const DJ = ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'], MO = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const mk = (home, away, ts) => { const m = JSON.parse(JSON.stringify(base)); const t = new Date(ts); delete m.qr; delete m.real; delete m.score;
  return Object.assign(m, {home, away, ts, day:DJ[t.getDay()] + ' ' + t.getDate() + ' ' + MO[t.getMonth()], time:t.getHours() + 'h' + ('0' + t.getMinutes()).slice(-2)}); };
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris', hasTouch:true});
  let p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await ctx.route('https://**/*', r => r.fulfill({status:404, body:'{}'}));
  await p.addInitScript(([s, a, c]) => { if (localStorage.getItem('mpp-esperance-v2')) return; s = JSON.parse(JSON.stringify(s));
    s.data.l1 = (s.data.l1 || []).concat([a]); s.data.ldc = (s.data.ldc || []).concat([c]); s.mode = 'l2'; localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); },
    [st, mk('Testville', 'Essai FC', rel(80)), Object.assign(mk('Probaville', 'Real Test', rel(40)), {snap:{odds:[6, 4.5, 1.5], pts:[150, 60, 40], tot:base.tot, at:'2026-01-01T00:00:00Z'}, prev:null, odds:['1.5', '4.5', '6'], pts:['40', '60', '150']})]);
  await p.goto(APP); await p.waitForTimeout(2000);
  // 2. Glisser
  const swipe = async (x1, x2) => { await p.evaluate(([a, z]) => {
    const el = document.querySelector('#recapList') || document.body, mkT = x => new Touch({identifier:1, target:el, clientX:x, clientY:400});
    el.dispatchEvent(new TouchEvent('touchstart', {bubbles:true, touches:[mkT(a)], changedTouches:[mkT(a)]}));
    el.dispatchEvent(new TouchEvent('touchend', {bubbles:true, touches:[], changedTouches:[mkT(z)]})); }, [x1, x2]); await p.waitForTimeout(300); };
  // Nouvelle ouverture de l'appli (nouvel onglet : évite le retour arrière d'historique de la fiche ouverte)
  await p.goto(APP); await p.waitForTimeout(1500);
  const sel = () => p.$eval('#tabs [aria-selected="true"]', e => e.dataset.mode);
  await p.click('#tabs button[data-mode="l1"]'); await p.waitForTimeout(300); ok(await sel() === 'l1', 'onglet L1');
  await swipe(320, 80); const s1 = await sel(); ok(s1 === 'l2', 'glisser vers la gauche : L2 (' + s1 + ')');
  await swipe(320, 80); ok(await sel() === 'ldc', 'encore : LdC');
  await swipe(320, 80); ok(await sel() === 'cdf', 'puis CdF');
  await swipe(320, 80); ok(await sel() === 'cdf', 'après CdF : on reste');
  await swipe(80, 320); await swipe(80, 320); await swipe(80, 320); await swipe(80, 320); ok(await sel() === 'l1', 'vers la droite jusqu\'à L1, pas d\'Auj.');
  await p.evaluate(() => { const el = document.body, T = (x, y) => new Touch({identifier:1, target:el, clientX:x, clientY:y});
    el.dispatchEvent(new TouchEvent('touchstart', {bubbles:true, touches:[T(100, 200)], changedTouches:[T(100, 200)]}));
    el.dispatchEvent(new TouchEvent('touchend', {bubbles:true, touches:[], changedTouches:[T(180, 500)]})); }); await p.waitForTimeout(200);
  ok(await sel() === 'l1', 'un défilement vertical ne change pas d\'onglet');
  // 3. Réglages
  await p.click('#setBtn'); await p.waitForTimeout(300);
  const nF = await p.$$eval('#settings h3.fold', l => l.length), nShut = await p.$$eval('#settings section.grp.shut', l => l.length);
  ok(nF >= 10 && nShut === nF, 'Réglages : ' + nF + ' rubriques, toutes repliées');
  await p.screenshot({path:'/tmp/erg-reglages.png'});
  await p.click('#settings h3.fold >> text=Bonus de score exact'); await p.waitForTimeout(200);
  ok(await p.isVisible('#bxState') && /bonus dans la base/.test(await p.$eval('#bxState', e => e.textContent)), 'rubrique Bonus dépliée');
  await p.screenshot({path:'/tmp/erg-reglages2.png'});
  await p.click('#settings h3.fold >> text=Bonus de score exact'); await p.waitForTimeout(200);
  ok(!(await p.isVisible('#bxState')), 'et repliée à nouveau');
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
