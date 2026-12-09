(()=>{
if(!/mpp\.football$/.test(location.hostname)){alert('Ouvre mpp.football (Mes pronos) puis relance le favori.');return;}
const old=document.getElementById('jkdP');if(old)old.remove();
const M=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const L=document.body.innerText.split('\n').map(s=>s.trim()).filter(Boolean).flatMap(s=>/^[\d\s%]+$/.test(s)?s.match(/\d+\s?%?/g):[s]);
const isInt=s=>/^\d{1,3}$/.test(s),isPct=s=>/^\d{1,3}\s?%$/.test(s),isRank=s=>/^\d{1,2}\s?(e|er|ème)$/i.test(s);
const isTxt=s=>/[A-Za-zÀ-ÿ]{2}/.test(s)&&!isRank(s)&&!/^J\.?\s?\d/.test(s)&&!/\d{1,2}h\d{2}/.test(s);
const now=new Date();let day='',dt=null,jn=null,tm='',out=[];
for(let i=0;i<L.length;i++){
  const s=L[i],d=s.match(/^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+(\d{1,2})\s+([a-zéèûô]+)/i);
  if(d){const m=M.indexOf(d[3].toLowerCase());day=s.slice(0,d[0].length);if(m>=0){let y=now.getFullYear();if(m<now.getMonth()-5)y++;if(m>now.getMonth()+6)y--;dt=[y,m,+d[2]];}continue;}
  const j=s.match(/^J\.?\s?(\d{1,2})$/);if(!j)continue;
  jn=+j[1];let k=i+1;tm='';
  while(k<L.length&&k<i+4&&!isInt(L[k])&&!isPct(L[k])){const t=L[k].match(/(\d{1,2})h(\d{2})/);if(t)tm=t[1]+'h'+t[2];k++;}
  let n=[],c=[];while(k<L.length&&(isInt(L[k])||isPct(L[k]))){if(isPct(L[k]))c.push(parseInt(L[k]));else n.push(+L[k]);k++;}
  const p=n.slice(-3);if(p.length<3||p.some(v=>v<5||v>500))continue;
  let h='';for(let q=i-1;q>=0&&q>i-5;q--){if(isTxt(L[q])){h=L[q];break;}}
  let a='';for(let q=k;q<L.length&&q<k+4;q++){if(isTxt(L[q])){a=L[q];break;}}
  const ts=dt&&tm?new Date(dt[0],dt[1],dt[2],+tm.split('h')[0],+tm.split('h')[1]).getTime():null;
  out.push({jn,day,tm,h,a,p,c:c.slice(-3),ts});i=k-1;
}
const js=[...new Set(out.map(x=>x.jn))].filter(x=>x!==null).sort((x,y)=>x-y);
const live=js.filter(n=>out.some(x=>x.jn===n&&(!x.ts||x.ts>now-3*3600e3)));
const txt=n=>'JKDPTS1\n'+out.filter(x=>x.jn===n).map(x=>[x.jn,x.day,x.tm,x.h,x.a,x.p.join('/'),x.c.join('/')].join(';')).join('\n');
const box=document.createElement('div');box.id='jkdP';box.style.cssText='position:fixed;z-index:99999;left:8px;right:8px;bottom:8px;background:#111;color:#fff;font:14px sans-serif;padding:12px;border-radius:12px;border:2px solid #2d6;max-height:60vh;overflow:auto';
const bt='font-size:16px;padding:8px 14px;border-radius:8px;margin:6px 6px 0 0';
const cp=(t,b)=>{const ok=()=>b.textContent='Copié ✓';(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(ok,()=>{const z=document.createElement('textarea');z.value=t;box.appendChild(z);z.select();document.execCommand('copy');z.remove();ok()})};
const n0=live[0];
box.innerHTML='<b>JKD+ · points MPP</b><div>'+(n0!==undefined?'J'+n0+' : '+out.filter(x=>x.jn===n0).length+' matchs lus'+(js.length>1?' · '+js.filter(n=>n!==n0).map(n=>'J'+n).join(', ')+' ignorée(s)':''):'Aucun match lu sur cette page.')+'</div><div id="jkdB"></div><p style="margin:8px 0 0;opacity:.8">JKD+ s\'ouvre et place les matchs dans le bon onglet.</p>';
const B=box.querySelector('#jkdB');
const go=t=>{const u='https://johnkerdoe.github.io/mpp-app/#jkd='+encodeURIComponent(t);window.open(u,'_blank')||(location.href=u)};
js.forEach(n=>{const b=document.createElement('button');b.style.cssText=bt+(n===n0?';background:#2d6;color:#000':'');b.textContent=(n===n0?'Envoyer J':'J')+n+(n===n0?' à JKD+':'');b.onclick=()=>go(txt(n));B.appendChild(b);});
if(n0!==undefined){const c=document.createElement('button');c.style.cssText=bt;c.textContent='Copier';c.onclick=()=>cp(txt(n0),c);B.appendChild(c);}
const r=document.createElement('button');r.style.cssText=bt+';opacity:.6';r.textContent='Texte brut';r.onclick=()=>cp('JKDRAW\n'+L.slice(0,400).join('\n'),r);B.appendChild(r);
const x=document.createElement('button');x.style.cssText=bt;x.textContent='Fermer';x.onclick=()=>box.remove();B.appendChild(x);
document.body.appendChild(box);
})();
