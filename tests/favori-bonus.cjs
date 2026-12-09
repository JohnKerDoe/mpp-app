// Test : favori jkdbonus sur de fausses fiches MPP (le classement « Général » ne montre pas tout :
// le favori doit essayer les autres ligues), puis « Envoyer à JKD+ ».
// Usage : node tests/favori-bonus.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
const HTML = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');
const code = HTML.match(/var BX_CODE = ("(?:[^"\\]|\\.)*");/); const BX = JSON.parse(code[1]);
// Fiche : ordre des lignes tel que lu sur MPP ; ligues = {nom: [nb joueurs, [[pseudo, prono, pts], …]]}
const sheet = (home, away, h, a, c, leagues, done) => `<!doctype html><meta charset="utf-8"><body><div id="top">
<div>${home}</div><div>J.6</div><div>-</div><div>${done ? 'Terminé' : '20h45'}</div>${done ? `<div>${h}</div><div>:</div><div>${a}</div>` : ''}<div>${c[0]}</div><div>${c[1]}</div><div>${c[2]}</div><div>Zine</div><div>${away}</div></div>
<div id="dd"></div><div id="menu"></div><div>Stats de match</div><div>Classement ligue</div><div id="rows"></div>
<script>
const LG = ${JSON.stringify(leagues)}; let cur = 'LigueDèch';
function opt(n){ return '<div class="o" data-n="' + n + '"><div>' + n + '</div><div>' + LG[n][0] + ' joueurs</div></div>'; }
function draw(){ document.getElementById('dd').innerHTML = '<div class="hd"><div>' + cur + '</div><div>' + LG[cur][0] + ' joueurs</div></div>';
  document.getElementById('rows').innerHTML = LG[cur][1].map(r => '<div><div>' + r[0] + '</div><div>' + r[1] + '</div><div>' + r[2] + '</div></div>').join(''); }
document.addEventListener('click', e => { const o = e.target.closest('.o'); const hd = e.target.closest('.hd'); const m = document.getElementById('menu');
  if (o){ m.innerHTML = ''; cur = o.dataset.n; setTimeout(draw, 200); } else if (hd) m.innerHTML = m.innerHTML ? '' : Object.keys(LG).map(opt).join(''); });
setTimeout(draw, 300);
</script></body>`;
const base = { 'LigueDèch':[6, [['-NewTeamFC-', '2 - 0', '0']]] };
const PAGES = {
  // AEK–Galatasaray 3-3 : personne dans Général, le 3-3 (x2) est dans Roborock → bonus 378/2 − 119 = 70
  300: sheet('AEK Athens', 'Galatasaray', 3, 3, [94, 119, 94], Object.assign({}, base, {'Général':[311878, [['Angelique', '0 - 0', '119'], ['Tri_Tri03', '0 - 0', '119']]], 'Le challenge Roborock':[17410, [['Buchette41', '3 - 3', '378'], ['PAPAFREDO', '0 - 0', '238']]], 'Actu Ligue 2 Pronos':[585, [['X', '1 - 1', '119']]]}), true),
  // Bayern–Slavia 3-0 : trouvé directement dans Général → 30 + 60 = 90 − 30 = 60
  301: sheet('Bayern', 'Slavia Prague', 3, 0, [30, 140, 190], Object.assign({}, base, {'Général':[311878, [['Toto', '3 - 0', '90'], ['Titi', '2 - 0', '30']]], 'Le challenge Roborock':[17410, []]}), true),
  // Score rare introuvable partout
  302: sheet('Club A', 'Club B', 5, 4, [100, 120, 90], Object.assign({}, base, {'Général':[311878, [['Z', '1 - 0', '100']]], 'Le challenge Roborock':[17410, [['Y', '2 - 1', '100']]]}), true),
  303: sheet('Liverpool', 'Porto', 0, 0, [40, 130, 160], base, false)
};
(async () => {
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const ctx = await b.newContext({viewport:{width:412,height:900}, timezoneId:'Europe/Paris', permissions:['clipboard-read', 'clipboard-write']});
  const errs = [];
  await ctx.route('https://**/*', r => { const u = r.request().url(), m = u.match(/mpp_championship_match_(\d+)/);
    if (m) return PAGES[m[1]] ? r.fulfill({status:200, contentType:'text/html', body:PAGES[m[1]]}) : r.fulfill({status:200, contentType:'text/html', body:'<body>Page introuvable</body>'});
    if (u.startsWith('https://mpp.football/')) return r.fulfill({status:200, contentType:'text/html', body:'<!doctype html><body><h1>Mes pronos</h1></body>'});
    if (/^https:\/\/johnkerdoe\.github\.io\/mpp-app\//.test(u)) return r.fulfill({status:200, contentType:'text/html', body:HTML});
    return r.fulfill({status:404, body:'{}'}); });
  await ctx.addInitScript(s => { if (location.hostname === 'mpp.football'){
      const t = window.setTimeout; window.setTimeout = (f, ms) => t(f, Math.min(ms || 0, 400) / 4);   // test accéléré
      localStorage.setItem('jkd-bonus-next', JSON.stringify({l1:100, l2:200, ldc:300})); return; }
    if (!localStorage.getItem('mpp-esperance-v2')){ s = JSON.parse(JSON.stringify(s)); delete s.bonusExtra; localStorage.setItem('mpp-esperance-v2', JSON.stringify(s)); } }, st);
  const m = await ctx.newPage(); m.on('pageerror', e => errs.push('MPP : ' + e.message));
  await m.goto('https://mpp.football/'); await m.evaluate(BX);
  await m.waitForFunction(() => /bonus récoltés/.test(document.body.innerText), null, {timeout:120000});
  const box = await m.evaluate(() => document.body.innerText);
  ok(/2 bonus récoltés/.test(box), 'bandeau : ' + box.split('\n').filter(l => /bonus|Sans/.test(l)).join(' | '));
  ok(/Club A–Club B \(aucun exact\)/.test(box), 'match sans bonus signalé avec sa raison');
  const next = await m.evaluate(() => JSON.parse(localStorage.getItem('jkd-bonus-next')));
  ok(next.ldc === 303, 'reprise la prochaine fois au premier match non terminé (' + next.ldc + ')');
  const [np] = await Promise.all([ctx.waitForEvent('page'), m.click('text=Envoyer à JKD+')]);
  np.on('pageerror', e => errs.push('JKD+ : ' + e.message)); await np.waitForLoadState(); await np.waitForTimeout(2000);
  const ex = await np.evaluate(() => JSON.parse(localStorage.getItem('mpp-esperance-v2')).bonusExtra || {});
  ok(ex['300'] === '3-3:119:70' && ex['301'] === '3-0:30:60' && !ex['302'], 'importés : AEK 3-3 → 70 (via Roborock, x2), Bayern 3-0 → 60');
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
