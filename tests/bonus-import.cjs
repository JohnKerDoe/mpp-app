// Test : import du résultat du « favori magique » (bonus MPP) + favori copiable.
// Usage : node tests/bonus-import.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris', permissions:['clipboard-read', 'clipboard-write']});
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://**/*', r => r.fulfill({status:404, body:'{}'}));
  await p.addInitScript(s => { if (localStorage.getItem('mpp-esperance-v2')) return; s = JSON.parse(JSON.stringify(s)); delete s.bonusExtra; localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); }, st);
  await p.goto(APP); await p.waitForTimeout(2500);
  const st0 = await p.$eval('#bxState', e => e.textContent);
  ok(/^274 bonus/.test(st0), 'base : ' + st0);
  await p.evaluate(() => { document.getElementById('bxText').value = 'JKDBONUS1\n2640683;l1;J.14;Paris SG;Rennes;2-0;30/150/180;30\n2640684;l1;J.14;Lens;Nice;1-1;90/115/100;20\nblabla'; document.getElementById('bxImport').click(); });
  await p.waitForTimeout(300);
  const st1 = await p.$eval('#bxState', e => e.textContent), ex = await p.evaluate(() => JSON.parse(localStorage.getItem('mpp-esperance-v2')).bonusExtra);
  ok(/^276 bonus/.test(st1) && /2 importés/.test(st1), 'après import : ' + st1);
  ok(ex && ex['2640683'] === '2-0:30:30' && ex['2640684'] === '1-1:115:20', 'bonus stockés (score, points de l\'issue, bonus)');
  await p.evaluate(() => document.getElementById('bxImport').click());
  await p.evaluate(() => { document.getElementById('bxText').value = '2640683;l1;J.14;Paris SG;Rennes;2-0;30/150/180;30'; document.getElementById('bxImport').click(); });
  await p.waitForTimeout(200);
  const st2 = await p.$eval('#bxState', e => e.textContent);
  ok(/^276 bonus/.test(st2), 'réimport du même match : pas de doublon');
  await p.evaluate(() => document.getElementById('bxCopy').click()); await p.waitForTimeout(300);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok(/^javascript:/.test(clip) && clip.length > 3000 && clip.length < 4600 && !/%(?![0-9A-F]{2})/.test(clip), 'favori magique copié (' + clip.length + ' caractères, encodé)');
  let code = ''; try { code = decodeURIComponent(clip.slice(11)); new Function(code); } catch (e) { code = ''; }
  ok(!!code, 'le code du favori est du JavaScript valide');
  // « Envoyer à JKD+ » : les bonus arrivent dans l'adresse (#jkd=…) et s'importent à l'ouverture
  const sent = 'JKDBONUS1\n2685461;ldc;J.6;Viking;Feyenoord;3-2;102/122/85;70\n2685463;ldc;J.6;Roma;Sporting;0-0;62/129/133;70';
  await p.goto(APP + '#jkd=' + encodeURIComponent(sent)); await p.waitForTimeout(1500);
  const st3 = await p.$eval('#bxState', e => e.textContent), msg = await p.$eval('#impStatus', e => e.textContent);
  ok(/2 bonus ajoutés/.test(msg) && !/#jkd/.test(p.url()), 'envoi par adresse : ' + msg + ' — ' + st3);
  ok(!errs.length, 'aucune erreur JS ' + errs.join(' | '));
  await b.close(); process.exit(fails ? 1 : 0);
})();
