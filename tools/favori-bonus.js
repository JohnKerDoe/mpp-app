(async()=>{
if(!/mpp\.football$/.test(location.hostname)){alert('Ouvre mpp.football');return;}
if(window.__jkdRun)return;window.__jkdRun=1;
const K='jkd-bonus-next',DEF={l1:2640683,l2:2640992,ldc:2685460};
let nx={};try{nx=JSON.parse(localStorage.getItem(K)||'{}')}catch(e){}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const box=document.createElement('div');box.style.cssText='position:fixed;z-index:99999;inset:auto 8px 8px;background:#111;color:#fff;font:14px sans-serif;padding:12px;border-radius:12px;border:2px solid #2d6;max-height:60vh;overflow:auto';
box.innerHTML='<b>JKD+ · récolte des bonus</b><div id="jkdS">Démarrage…</div>';document.body.appendChild(box);
const S=t=>box.querySelector('#jkdS').textContent=t;
const ifr=document.createElement('iframe');ifr.style.cssText='position:fixed;left:-5000px;top:0;width:420px;height:900px';document.body.appendChild(ifr);
const out=[],bad=[];let got=0;
async function one(id){
  ifr.src='/scoresheet/mpp_championship_match_'+id+'?tab=forecasts';await sleep(2500);
  const W=ifr.contentWindow,D=ifr.contentDocument;
  const press=el=>{const r=el.getBoundingClientRect();const o={bubbles:true,cancelable:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,pointerId:1,pointerType:'mouse',button:0};['pointerdown','mousedown','pointerup','mouseup','click'].forEach(t=>el.dispatchEvent(new (t.startsWith('pointer')?W.PointerEvent:W.MouseEvent)(t,o)));};
  const leaf=re=>[...D.querySelectorAll('div')].filter(d=>re.test((d.innerText||'').trim())&&d.children.length===0)[0];
  const lines=()=>D.body.innerText.split('\n').map(s=>s.trim()).filter(Boolean);
  let L=[],i=-1;for(let t=0;t<30;t++){L=lines();i=L.indexOf('Terminé');if(i>=0&&leaf(/^\d+ joueurs$/))break;if(L.some(s=>/^J\.\d+$/.test(s))&&t>12)break;await sleep(300);}
  if(i<0)return L.some(s=>/^J\.\d+$/.test(s))?'wait':'none';
  const nm=e=>(e.parentElement.innerText||'').split('\n')[0].trim();
  const pick=async n=>{const j=leaf(/^\d+ joueurs$/);if(!j)return;press(j);await sleep(900);const o=[...D.querySelectorAll('div')].filter(d=>!d.children.length&&d.innerText.trim()===n).pop()||[...D.querySelectorAll('div')].filter(d=>!d.children.length&&/^\d+ joueurs$/.test(d.innerText.trim())&&nm(d)===n)[0];if(o)press(o);};
  const view=async n=>{let k=-1;for(let t=0;t<25;t++){await sleep(300);L=lines();i=L.indexOf('Terminé');k=L.indexOf('Classement ligue',i);if(L[k-3]===n)return k;}return -1;};
  const j0=leaf(/^\d+ joueurs$/);if(j0&&!/^\d{6,}/.test(j0.innerText))await pick('Général');
  let k=await view('Général');
  const h=+L[i+1],a=+L[i+3],c=[+L[i+4],+L[i+5],+L[i+6]],o=h>a?0:h===a?1:2,ok=b=>b>=10&&b<=150&&b%10===0;
  const scan=k=>{for(let q=k+1;q<L.length-2;q++){if(L[q]===h+' - '+a&&/^\d+$/.test(L[q+1])){const x=+L[q+1]-c[o],y=+L[q+1]/2-c[o];if(ok(x))return x;if(ok(y))return y;}}return null;};
  let b=k<0?null:scan(k),why=k<0?'gen':'';
  if(b===null){
    // Général ne montre qu'une partie des joueurs : on essaie tes autres ligues, de la plus grande à la plus petite
    const j=leaf(/^\d+ joueurs$/);if(j){press(j);await sleep(900);}
    const lg=[...D.querySelectorAll('div')].filter(d=>!d.children.length&&/^\d+ joueurs$/.test(d.innerText.trim())).map(d=>({n:nm(d),p:parseInt(d.innerText)})).filter((x,q,A)=>x.n&&x.n!=='Général'&&A.findIndex(y=>y.n===x.n)===q).sort((x,y)=>y.p-x.p).slice(0,6);
    if(j)press(j);await sleep(600);
    for(const x of lg){await sleep(1500+Math.random()*1000);await pick(x.n);k=await view(x.n);if(k>=0&&(b=scan(k))!==null){why='';break;}}
    if(b===null&&!why)why='exact';
  }
  return {jn:L[i-2],home:L[i-3],away:L[i+8],sc:h+'-'+a,c:c.join('/'),b:b,why:why};
}
for(const lg of ['l1','l2','ldc']){
  let id=nx[lg]||DEF[lg],miss=0,wait=0,first=null;
  while(miss<4&&wait<9){
    S(lg.toUpperCase()+' · '+id+' · '+got+' bonus');
    let r;try{r=await one(id)}catch(e){r='none'}
    if(r==='none'){miss++;}
    else if(r==='wait'){wait++;if(first===null)first=id;miss=0;}
    else{miss=0;wait=0;if(r.b!==null)got++;else bad.push(r.home+'–'+r.away+' ('+(r.why==='gen'?'non chargé':'aucun exact')+')');out.push([id,lg,r.jn,r.home,r.away,r.sc,r.c,r.b===null?'':r.b,r.why].join(';'));}
    id++;await sleep(8000+Math.random()*5000);
  }
  nx[lg]=first!==null?first:id-miss;
}
localStorage.setItem(K,JSON.stringify(nx));
const txt='JKDBONUS1\n'+out.join('\n');
const Q='font-size:16px;padding:8px 14px;border-radius:8px;margin:4px';
box.innerHTML='<b>JKD+ · '+got+' bonus récoltés</b>'+(bad.length?'<p>Sans bonus : '+bad.join(', ')+'</p>':'')+'<button id="jkdE" style="'+Q+';background:#2d6">Envoyer à JKD+</button><button id="jkdC" style="'+Q+'">Copier</button><button id="jkdX" style="'+Q+'">Fermer</button>';
box.querySelector('#jkdE').onclick=()=>{const u='https://johnkerdoe.github.io/mpp-app/#jkd='+encodeURIComponent(txt);window.open(u,'_blank')||(location.href=u)};
box.querySelector('#jkdC').onclick=e=>navigator.clipboard.writeText(txt).then(()=>e.target.textContent='Copié ✓',()=>prompt('Copie ce texte :',txt));
box.querySelector('#jkdX').onclick=()=>{box.remove();ifr.remove();window.__jkdRun=0};
})();
