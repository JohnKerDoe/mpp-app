// Test : la tablette avec une ancienne version de JKD+ envoie un état sans les bonus importés.
// Le téléphone doit les garder, et les renvoyer dans la synchro.
// Usage : node tests/synchro-bonus.cjs <sauvegarde.json>
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const st = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).state;
let fails = 0; const ok = (c, msg) => { console.log((c ? 'OK  ' : 'ÉCHEC ') + msg); if (!c) fails++; };
(async () => {
  const base = Date.parse('2026-12-09T10:00:00Z');
  const tab = JSON.parse(JSON.stringify(st)); delete tab.mode; delete tab.bonusExtra;   // tablette : pas de bonus importés
  const gist = {files:{'jkd-sync.json':{content:JSON.stringify({app:'jkd', at:base + 3600e3, dev:'tablette', state:tab})}}};
  let patched = null;
  const b = await chromium.launch({executablePath:process.env.PW_CHROME || '/opt/pw-browsers/chromium'});
  const p = await (await b.newContext({timezoneId:'Europe/Paris'})).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://**/*', r => {
    const u = r.request().url();
    if (/api\.github\.com\/gists\/G1/.test(u)){
      if (r.request().method() === 'PATCH'){ patched = JSON.parse(r.request().postData()); return r.fulfill({status:200, contentType:'application/json', body:'{}'}); }
      return r.fulfill({status:200, contentType:'application/json', body:JSON.stringify(gist)});
    }
    r.fulfill({status:404, body:'{}'});
  });
  await p.addInitScript(([s, base]) => { if (localStorage.getItem('mpp-esperance-v2')) return;
    s = JSON.parse(JSON.stringify(s)); s.savedAt = base; s.bonusExtra = {'2685461':'3-2:102:70', '2685462':'3-3:119:70'};
    localStorage.setItem('mpp-esperance-v2', JSON.stringify(s));
    localStorage.setItem('mpp-gh-token', 'ghp_TEST'); localStorage.setItem('mpp-gist-id', 'G1'); localStorage.setItem('mpp-sync-at', String(base));
  }, [st, base]);
  await p.goto(APP); await p.waitForTimeout(6000);
  const ex = await p.evaluate(() => JSON.parse(localStorage.getItem('mpp-esperance-v2')).bonusExtra || {});
  ok(Object.keys(ex).length === 2, 'bonus importés gardés sur le téléphone (' + Object.keys(ex).length + ')');
  let sent = null; try { sent = JSON.parse(patched.files['jkd-sync.json'].content).state.bonusExtra; } catch (e) {}
  ok(sent && Object.keys(sent).length === 2, 'et renvoyés dans la synchro');
  ok(!errs.length, 'aucune erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
