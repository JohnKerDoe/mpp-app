(async()=>{
if(!/mpp\.football$/.test(location.hostname)){alert('Ouvre mpp.football (connecté) puis relance le favori.');return;}
if(window.__jkdRun)return;window.__jkdRun=1;
const K='jkd-bonus-next',DEF={l1:2640683,l2:2640992,ldc:2685460};
let nx={};try{nx=JSON.parse(localStorage.getItem(K)||'{}')}catch(e){}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const box=document.createElement('div');box.style.cssText='position:fixed;z-index:99999;left:8px;right:8px;bottom:8px;background:#111;color:#fff;font:14px sans-serif;padding:12px;border-radius:12px;border:2px solid #2d6;max-height:60vh;overflow:auto';
box.innerHTML='<b>JKD+ · récolte des bonus</b><div id="jkdS">Démarrage…</div>';document.body.appendChild(box);
const S=t=>box.querySelector('#jkdS').textContent=t;
const ifr=document.createElement('iframe');ifr.style.cssText='position:fixed;left:-5000px;top:0;width:420px;height:900px';document.body.appendChild(ifr);
const out=[];let got=0;
async function one(id){
  ifr.src='/scoresheet/mpp_championship_match_'+id+'?tab=forecasts';await sleep(2500);
  const W=ifr.contentWindow,D=ifr.contentDocument;
  const press=el=>{const r=el.getBoundingClientRect();const o={bubbles:true,cancelable:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,pointerId:1,pointerType:'mouse',button:0};['pointerdown','mousedown','pointerup','mouseup','click'].forEach(t=>el.dispatchEvent(new (t.startsWith('pointer')?W.PointerEvent:W.MouseEvent)(t,o)));};
  const leaf=re=>[...D.querySelectorAll('div')].filter(d=>re.test((d.innerText||'').trim())&&d.children.length===0)[0];
  const lines=()=>D.body.innerText.split('\n').map(s=>s.trim()).filter(Boolean);
  let L=[],i=-1;for(let t=0;t<30;t++){L=lines();i=L.indexOf('Terminé');if(i>=0&&leaf(/^\d+ joueurs$/))break;if(L.some(s=>/^J\.\d+$/.test(s))&&t>12)break;await sleep(300);}
  if(i<0)return L.some(s=>/^J\.\d+$/.test(s))?'wait':'none';
  const j=leaf(/^\d+ joueurs$/);if(j&&!/^\d{6,}/.test(j.innerText)){press(j);await sleep(900);const g=leaf(/^Général$/);if(g)press(g);}
  let k;for(let t=0;t<25;t++){await sleep(300);L=lines();i=L.indexOf('Terminé');k=L.indexOf('Classement ligue',i);if(L[k-3]==='Général')break;}
  const h=+L[i+1],a=+L[i+3],c=[+L[i+4],+L[i+5],+L[i+6]],o=h>a?0:h===a?1:2,ok=b=>b>=10&&b<=150&&b%10===0;
  let b=null;for(let q=k+1;q<L.length-2;q++){if(L[q]===h+' - '+a&&/^\d+$/.test(L[q+1])){const x=+L[q+1]-c[o],y=+L[q+1]/2-c[o];if(ok(x)){b=x;break}if(ok(y)){b=y;break}}}
  return {jn:L[i-2],home:L[i-3],away:L[i+8],sc:h+'-'+a,c:c.join('/'),b:b};
}
for(const lg of ['l1','l2','ldc']){
  let id=nx[lg]||DEF[lg],miss=0,wait=0,first=null;
  while(miss<4&&wait<9){
    S(lg.toUpperCase()+' · match '+id+' · bonus trouvés : '+got);
    let r;try{r=await one(id)}catch(e){r='none'}
    if(r==='none'){miss++;}
    else if(r==='wait'){wait++;if(first===null)first=id;miss=0;}
    else{miss=0;wait=0;if(r.b!==null){got++;out.push([id,lg,r.jn,r.home,r.away,r.sc,r.c,r.b].join(';'));}}
    id++;await sleep(8000+Math.random()*5000);
  }
  nx[lg]=first!==null?first:id-miss;
}
localStorage.setItem(K,JSON.stringify(nx));
const txt='JKDBONUS1\n'+out.join('\n');
box.innerHTML='<b>JKD+ · '+got+' bonus récoltés</b><p>Touche « Envoyer à JKD+ » : JKD+ s\'ouvre et les importe tout seul.</p><button id="jkdE" style="font-size:16px;padding:8px 14px;border-radius:8px;background:#2d6;color:#000">Envoyer à JKD+</button> <button id="jkdC" style="font-size:16px;padding:8px 14px;border-radius:8px">Copier</button> <button id="jkdX" style="font-size:16px;padding:8px 14px;border-radius:8px">Fermer</button><textarea style="width:100%;height:90px;margin-top:8px">'+txt+'</textarea>';
box.querySelector('#jkdE').onclick=()=>{const u='https://johnkerdoe.github.io/mpp-app/#jkd='+encodeURIComponent(txt);window.open(u,'_blank')||(location.href=u)};
box.querySelector('#jkdC').onclick=()=>{const t=box.querySelector('textarea');t.select();(navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>{box.querySelector('#jkdC').textContent='Copié ✓'},()=>{document.execCommand('copy');box.querySelector('#jkdC').textContent='Copié ✓'})};
box.querySelector('#jkdX').onclick=()=>{box.remove();ifr.remove();window.__jkdRun=0};
})();
