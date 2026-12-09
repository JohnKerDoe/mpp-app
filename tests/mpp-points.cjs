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
const RAW = fs.readFileSync(path.join(__dirname, 'fixtures', 'mpp-mes-pronos.txt'), 'utf8').replace('@D1', dl(2)).replace('@D2', dl(3)).replace('@D3', dl(4)).replace('@D4', dl(10));
const MPP = '<!doctype html><meta charset="utf-8"><body>' + RAW.trim().split('\n').map(l => '<div>' + l + '</div>').join('') + '</body>';
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris', permissions:['clipboard-read', 'clipboard-write']});
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const HTML = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');
  await ctx.route('https://**/*', r => { const u = r.request().url();
    if (u.startsWith('https://mpp.football/')) return r.fulfill({status:200, contentType:'text/html', body:MPP});
    if (/^https:\/\/johnkerdoe\.github\.io\/mpp-app\/(index\.html)?(#.*)?$/.test(u)) return r.fulfill({status:200, contentType:'text/html', body:HTML});
    return r.fulfill({status:404, body:'{}'}); });
  await p.addInitScript(s => { if (location.hostname === 'mpp.football' || localStorage.getItem('mpp-esperance-v2')) return; s = JSON.parse(JSON.stringify(s)); s.mode = 'ldc'; localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); }, st);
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
  ok(/J14 : 4 matchs lus/.test(box) && /J15 ignorée/.test(box), 'bandeau : ' + box.split('\n').slice(0, 2).join(' | '));
  await m.screenshot({path:'/tmp/mpp-points-bandeau.png'});
  await m.click('#jkdP button:text-is("Copier")'); await m.waitForTimeout(200);
  const txt = await m.evaluate(() => navigator.clipboard.readText());
  console.log(txt);
  ok(/^JKDPTS1\n14;.+;20h45;AJ Auxerre;Toulouse FC;119\/119\/73;20\/25\/54$/m.test(txt), 'Auxerre–Toulouse lu (prono 1-0 déjà saisi ignoré)');
  ok(/;17h15;Paris SG;Paris FC;49\/136\/150;80\/15\/5/.test(txt) && /;OL;OM;79\/119\/111;/.test(txt) && !/LOSC/.test(txt), 'la J15 n\'est pas copiée');
  // 3. Collage dans JKD+
  await p.bringToFront();
  await p.evaluate(() => document.getElementById('qPaste').click()); await p.waitForTimeout(500);
  const rows = await p.$$eval('#rList .qrow', rs => rs.map(r => r.querySelector('[data-n="home"]').value + '–' + r.querySelector('[data-n="away"]').value + ' ' + [...r.querySelectorAll('[data-q="pts"]')].map(i => i.value).join('/')));
  ok(rows.length === 4 && rows[0] === 'AJ Auxerre–Toulouse FC 119/119/73', 'écran de vérification : ' + rows.join(' · '));
  const ttl = await p.$eval('#rTitle', e => e.textContent), msg = await p.$eval('#impStatus', e => e.textContent);
  ok(/Ligue 1/.test(ttl) && await p.evaluate(() => JSON.parse(localStorage.getItem('mpp-esperance-v2')).mode) === 'l1', 'compétition reconnue : ' + ttl + ' — ' + msg);
  await p.screenshot({path:'/tmp/mpp-points-jkd.png'});
  // 4. « Envoyer à JKD+ » : JKD+ s'ouvre (adresse avec #jkd=) et affiche directement les matchs à vérifier
  const [np] = await Promise.all([ctx.waitForEvent('page'), m.click('text=Envoyer J14 à JKD+')]);
  np.on('pageerror', e => errs.push('JKD+ (envoi) : ' + e.message));
  await np.waitForLoadState(); await np.waitForTimeout(2500);
  const rows2 = await np.$$eval('#rList .qrow', rs => rs.map(r => r.querySelector('[data-n="home"]').value));
  ok(rows2.length === 4 && rows2[0] === 'AJ Auxerre' && !/#jkd=/.test(np.url()), 'Envoyer : JKD+ ouvert, ' + rows2.length + ' matchs à vérifier, adresse nettoyée');
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
