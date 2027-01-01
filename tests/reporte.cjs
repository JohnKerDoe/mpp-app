// Test : « reporté » ne doit pas venir d'une capture mal lue (jour manquant) ; un vrai report (date Pinnacle repoussée loin) reste détecté ;
// un match marqué à tort est démarqué à la mise à jour des cotes.
// Usage : node tests/reporte.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
const base = (st.data.l2 && st.data.l2[0]) || st.data.l1[0] || st.data.ldc[0];
const D = n => { const d = new Date(Date.now() + n * 864e5); d.setHours(20, 45, 0, 0); return d.toISOString(); };
const mk = (h, a, ts, o) => { const m = JSON.parse(JSON.stringify(base)); ['qr', 'score', 'cs', 'snap', 'prev', 'hist', 'scChg', 'rep'].forEach(k => delete m[k]); return Object.assign(m, {home:h, away:a, ts, day:'', time:'', jn:16, pts:['100', '110', '95'], odds:o || ['', '', '']}, o ? {} : {}); };
const ev = (h, a, t) => ({home_team:h, away_team:a, commence_time:t, bookmakers:[{key:'pinnacle', markets:[{key:'h2h', outcomes:[{name:h, price:150}, {name:'Draw', price:220}, {name:a, price:200}]}]}]});
(async () => {
  const data = [mk('Clermont', 'Pau', D(1), ['2.1', '3.3', '3.4']), mk('Dijon', 'Nantes', D(1), ['2.1', '3.3', '3.4']),
    Object.assign(mk('Annecy', 'Saint-Etienne', D(1)), {rep:true}),   // marqué à tort (capture : samedi au lieu de lundi)
    mk('Metz', 'Nancy', D(1)),                                         // capture : samedi, Pinnacle : lundi → pas reporté
    mk('Reims', 'Laval', D(1), ['2.1', '3.3', '3.4'])];                // cotes Pinnacle déjà là, repoussé de 10 jours → reporté
  const evs = [ev('Clermont', 'Pau', D(1)), ev('Dijon', 'Nantes', D(1)), ev('Annecy', 'Saint-Etienne', D(3)), ev('Metz', 'Nancy', D(3)), ev('Reims', 'Laval', D(11))];
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris'});
  await ctx.route('https://**/*', r => /the-odds-api/.test(r.request().url()) ? r.fulfill({status:200, contentType:'application/json', headers:{'x-requests-remaining':'300'}, body:JSON.stringify(evs)}) : r.fulfill({status:404, body:'{}'}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(([s, d]) => { if (localStorage.getItem('mpp-esperance-v2')) return; s = JSON.parse(JSON.stringify(s)); s.data.l2 = d; s.mode = 'l2'; localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); localStorage.setItem('mpp-odds-key', 'K'); }, [st, data]);
  await p.goto(APP); await p.waitForTimeout(1500);
  await p.click('#fetchOdds'); await p.waitForTimeout(2500);
  const L = await p.evaluate(() => JSON.parse(localStorage.getItem('mpp-esperance-v2')).data.l2.map(m => m.home + ':' + !!m.rep));
  console.log(L.join(' '), '|', (await p.$eval('#impStatus', e => e.textContent)).replace(/\s+/g, ' ').slice(0, 200));
  ok(L.indexOf('Annecy:false') >= 0, 'Annecy démarqué (joué avec la J16)');
  ok(L.indexOf('Metz:false') >= 0, 'Metz : capture samedi, Pinnacle lundi → pas « reporté »');
  ok(L.indexOf('Reims:true') >= 0, 'Reims : vrai report de 10 jours → « reporté »');
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
