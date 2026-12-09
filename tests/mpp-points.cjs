// Test : favori « jkdpoints » sur une page imitant « Mes pronos » de MPP, puis collage dans JKD+ (📋 MPP).
// Usage : node tests/mpp-points.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
const card = (j, t, rh, h, ra, a, p, c, pr) => `<div class="m"><div>J.${j} - ${t}</div><div><span>${rh}</span><div>${h}</div></div>
 <div><div>${pr ? pr[0] : ''}</div><div>${pr ? pr[1] : ''}</div></div><div><div>${p[0]}</div><div>${p[1]}</div><div>${p[2]}</div></div>
 <div><span>${c[0]}%</span><span>${c[1]}%</span><span>${c[2]}%</span></div><div><span>${ra}</span><div>${a}</div></div></div>`;
// Dates relatives à aujourd'hui (le test doit marcher n'importe quel jour)
const J = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'], MO = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const dl = n => { const d = new Date(Date.now() + n * 864e5); return J[d.getDay()].replace(/^./, x => x.toUpperCase()) + ' ' + d.getDate() + ' ' + MO[d.getMonth()]; };
const MPP = `<!doctype html><meta charset="utf-8"><body><h1>MES PRONOS</h1><div>Ligue 1</div><div>Ligue 2</div><div>Champions</div><div>NOUVELLE COMPÉTITION ?</div>
<div><span>${dl(3)}</span><span>1 / 3</span></div>
${card(14,'21h00','3e','Lens','9e','Nice',[85,121,110],[40,30,30],[1,0])}
${card(14,'17h00','1er','Paris SG','12e','Rennes',[30,150,180],[70,18,12])}
<div><span>${dl(4)}</span><span>0 / 1</span></div>
${card(14,'20h45','5e','Marseille','8e','Lyon',[64,124,118],[50,27,23])}
<div><span>${dl(10)}</span><span>0 / 1</span></div>
${card(15,'21h00','2e','Monaco','14e','Brest',[55,128,140],[60,25,15])}
<nav>Mes Pronos Résultats Classements Mes ligues Profil</nav></body>`;
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris', permissions:['clipboard-read', 'clipboard-write']});
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await ctx.route('https://**/*', r => r.request().url().startsWith('https://mpp.football/') ? r.fulfill({status:200, contentType:'text/html', body:MPP}) : r.fulfill({status:404, body:'{}'}));
  await p.addInitScript(s => { if (location.protocol !== 'file:' || localStorage.getItem('mpp-esperance-v2')) return; localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); }, st);
  await p.goto(APP); await p.waitForTimeout(2000);
  // 1. Le favori copié depuis les Réglages
  await p.evaluate(() => document.getElementById('bpCopy').click()); await p.waitForTimeout(300);
  const url = await p.evaluate(() => navigator.clipboard.readText());
  ok(/^javascript:/.test(url) && url.length < 4600, 'favori des points copié (' + url.length + ' caractères)');
  const code = decodeURIComponent(url.slice(11));
  // 2. Lancé sur la page MPP
  const m = await ctx.newPage(); m.on('pageerror', e => errs.push('MPP : ' + e.message));
  await m.goto('https://mpp.football/'); await m.evaluate(code); await m.waitForTimeout(300);
  const box = await m.$eval('#jkdP', e => e.innerText);
  ok(/J14 : 3 matchs lus/.test(box) && /J15 ignorée/.test(box), 'bandeau : ' + box.split('\n').slice(0, 2).join(' | '));
  await m.screenshot({path:'/tmp/mpp-points-bandeau.png'});
  await m.click('text=Copier J14'); await m.waitForTimeout(200);
  const txt = await m.evaluate(() => navigator.clipboard.readText());
  console.log(txt);
  ok(/^JKDPTS1\n14;.+;21h00;Lens;Nice;85\/121\/110;40\/30\/30$/m.test(txt), 'Lens–Nice lu (prono 1-0 déjà saisi ignoré)');
  ok(/;Paris SG;Rennes;30\/150\/180;/.test(txt) && /;Marseille;Lyon;64\/124\/118;/.test(txt) && !/Monaco/.test(txt), 'la J15 n\'est pas copiée');
  // 3. Collage dans JKD+
  await p.bringToFront();
  await p.evaluate(() => document.getElementById('qPaste').click()); await p.waitForTimeout(500);
  const rows = await p.$$eval('#rList .qrow', rs => rs.map(r => r.querySelector('[data-n="home"]').value + '–' + r.querySelector('[data-n="away"]').value + ' ' + [...r.querySelectorAll('[data-q="pts"]')].map(i => i.value).join('/')));
  ok(rows.length === 3 && rows[0] === 'Lens–Nice 85/121/110', 'écran de vérification : ' + rows.join(' · '));
  await p.screenshot({path:'/tmp/mpp-points-jkd.png'});
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
