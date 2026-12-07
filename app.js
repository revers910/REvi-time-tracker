const DRIVE_CLIENT_ID='612647889329-omgpb364vg7s8998popkju1d47tm9mjf.apps.googleusercontent.com';
const APP_VERSION='1.8.0';
/* ---------- онлайн-версия: офлайн-режим, постоянное хранилище, уведомление об обновлении ---------- */
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
function checkUpdate(){if(!location.protocol.startsWith('http'))return;fetch('version.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{
  if(!j||typeof j.version!='string'||j.version==APP_VERSION||document.getElementById('updbar'))return;
  const d=document.createElement('div');d.id='updbar';d.className='sheet';d.style.zIndex=9;
  const t=document.createElement('div');t.textContent='Доступна новая версия '+j.version.slice(0,20)+'. Данные и идущий таймер сохранятся.';
  const bt=document.createElement('button');bt.className='btn';bt.textContent='Обновить сейчас';bt.onclick=()=>{save();location.reload()};
  const bl=document.createElement('button');bl.className='btn alt';bl.textContent='Позже';bl.onclick=()=>d.remove();
  const r=document.createElement('div');r.className='row';r.append(bt,bl);d.append(t,r);document.body.append(d)}).catch(()=>{})}
if(window.top!==window.self){document.documentElement.style.display='none';try{window.top.location=window.self.location.href}catch(e){}throw new Error('framed')}
setTimeout(checkUpdate,3000);setInterval(checkUpdate,30*60*1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkUpdate()});
const K='tt2';
/* ---------- проверка данных: всё, что приходит из хранилища, импорта или синхронизации, приводится к строгому формату ---------- */
const SCHEMA=4,RID=/^[A-Za-z0-9_-]{1,40}$/,RDATE=/^\d{4}-\d{2}-\d{2}$/,RTIME=/^([01]\d|2[0-3]):[0-5]\d$/,RCOL=/^#[0-9a-f]{6}$/,
  RPID=/^(r:[A-Za-z0-9_-]{1,40}:\d{4}-\d{2}-\d{2}|[A-Za-z0-9_-]{1,40})$/,T0=946684800000,T1=4102444800000;
const vStr=(v,n)=>typeof v=='string'?v.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,n):'';
const vNum=(v,a,b,d)=>{v=Number(v);return Number.isFinite(v)?Math.min(b,Math.max(a,v)):d};
const vCol=(v,d)=>{v=typeof v=='string'?v.trim().toLowerCase():'';if(/^#[0-9a-f]{3}$/.test(v))v='#'+[...v.slice(1)].map(c=>c+c).join('');return RCOL.test(v)?v:d};
const vId=v=>typeof v=='string'&&RID.test(v)?v:'';
const vArr=(a,max)=>Array.isArray(a)?a.slice(0,max):[];
const uniq=(a)=>{const m=new Set();return a.filter(x=>x&&!m.has(x.id)&&m.add(x.id))};
function cleanState(x){x=x&&typeof x=='object'?x:{};const o={v:SCHEMA};
  o.cats=uniq(vArr(x.cats,1000).map(c=>c&&vId(c.id)&&{id:c.id,name:vStr(c.name,80)||'Без названия',emoji:clipEmoji(vStr(c.emoji,40)),color:vCol(c.color,'#8d99ab'),parent:vId(c.parent)}).filter(Boolean));
  const ids=new Set(o.cats.map(c=>c.id));
  o.cats.forEach(c=>{const p=o.cats.find(q=>q.id==c.parent);if(!p||p.id==c.id||p.parent)c.parent=''});
  const cid=v=>{v=vId(v);return ids.has(v)?v:(v||'')};
  o.entries=uniq(vArr(x.entries,500000).map(e=>{if(!e||!vId(e.id))return null;const st=vNum(e.start,T0,T1,NaN),en=vNum(e.end,T0,T1,NaN);
    if(!Number.isFinite(st)||!Number.isFinite(en)||en<st||en-st>31*864e5)return null;
    return{id:e.id,cat:cid(e.cat),start:st,end:en,plan:typeof e.plan=='string'&&RPID.test(e.plan)?e.plan:'',note:vStr(e.note,200)}}).filter(Boolean));
  const task=(t,extra)=>{if(!t||!vId(t.id))return null;const type=t.type=='flex'?'flex':'fixed',time=RTIME.test(t.time)?t.time:'',dur=Math.round(vNum(t.dur,0,1440,0));
    if(type=='fixed'&&!time)return null;return{id:t.id,title:vStr(t.title,120)||'Без названия',cat:cid(t.cat),type,time:type=='fixed'?time:'',dur,...extra}};
  o.plans=uniq(vArr(x.plans,100000).map(t=>t&&RDATE.test(t.date)?task(t,{date:t.date}):null).filter(Boolean));
  o.rec=uniq(vArr(x.rec,1000).map(t=>t&&RDATE.test(t.from)?task(t,{mode:['daily','weekdays','weekly','every'].includes(t.mode)?t.mode:'daily',wd:Math.round(vNum(t.wd,0,6,1)),n:Math.round(vNum(t.n,1,365,2)),from:t.from}):null).filter(Boolean));
  o.skip=[...new Set(vArr(x.skip,100000).filter(v=>typeof v=='string'&&RPID.test(v)&&v.startsWith('r:')))];
  o.pal=[...new Set(vArr(x.pal,60).map(c=>vCol(c,'')).filter(Boolean))].slice(-30);
  const r=x.run;o.run=r&&typeof r=='object'&&Number.isFinite(vNum(r.start,T0,Date.now()+864e5,NaN))?{cat:cid(r.cat),start:+r.start,plan:typeof r.plan=='string'&&RPID.test(r.plan)?r.plan:''}:null;
  if(x.upd&&typeof x.upd=='object'){o.upd={};Object.keys(x.upd).forEach(k=>{if(/^(meta|e\d{4}-\d{2})$/.test(k))o.upd[k]=vNum(x.upd[k],0,T1,0)})}else o.upd=null;
  return o}
const THDEF={ac:'#2b59ff',bg:'#eef1f6',tx:'#14202e',mu:'#6b7686'};
const cleanTC=c=>{c=c&&typeof c=='object'?c:{};const o={};for(const k in THDEF)o[k]=vCol(c[k],THDEF[k]);return o};
function clipEmoji(v){v=String(v==null?'':v).trim();try{if(window.Intl&&Intl.Segmenter)return[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(v)].slice(0,2).map(x=>x.segment).join('')}catch(e){}return Array.from(v).slice(0,12).join('')}
function cleanTheme(t){t=t&&typeof t=='object'?t:{};return{mode:['auto','light','dark','custom'].includes(t.mode)?t.mode:'auto',c:cleanTC(t.c),
  presets:vArr(t.presets,30).map(q=>q&&vStr(q.name,40)&&{name:vStr(q.name,40),c:cleanTC(q.c)}).filter(Boolean)}}
/* ---------- оформление ---------- */
const PRESETS=[['Океан',{ac:'#0b6e99',bg:'#e6f2f7',tx:'#0f2b38',mu:'#5b7a88'}],['Лес',{ac:'#2f7d4f',bg:'#eaf3ec',tx:'#17301f',mu:'#5f7a67'}],['Закат',{ac:'#d9562b',bg:'#fbeee6',tx:'#3a1d12',mu:'#8a6a5c'}],['Неон',{ac:'#7c5cff',bg:'#12101f',tx:'#ece9ff',mu:'#8f89b5'}],['Графит',{ac:'#e0a526',bg:'#1b1b1d',tx:'#f1f1f1',mu:'#9a9a9f'}],['Мята',{ac:'#2b7765',bg:'#e3f1eb',tx:'#23382f',mu:'#52695f'}],['Лаванда',{ac:'#6a57b8',bg:'#ece8f6',tx:'#2c2842',mu:'#605a7e'}],['Персик',{ac:'#ae4f2b',bg:'#fbeadf',tx:'#41291e',mu:'#765a4d'}],['Небо',{ac:'#2a6aa0',bg:'#e1eef8',tx:'#1f3345',mu:'#4f677b'}],['Роза',{ac:'#a8456a',bg:'#f8e6ec',tx:'#45242f',mu:'#765660'}],['Шалфей',{ac:'#557333',bg:'#eaf0df',tx:'#2b3622',mu:'#5c6a51'}],['Ваниль',{ac:'#8c6212',bg:'#f7f0dc',tx:'#3b3220',mu:'#6c6046'}],['Сумерки',{ac:'#9db4f0',bg:'#232a3d',tx:'#e6e9f5',mu:'#a2abc6'}]];
let TH=null;try{TH=JSON.parse(localStorage.getItem('ttheme'))}catch(e){}
TH=cleanTheme(TH);
const saveTheme=()=>{try{localStorage.setItem('ttheme',JSON.stringify(TH))}catch(e){}};
const rgb3=h=>{const n=parseInt(h.slice(1),16);return[n>>16,(n>>8)&255,n&255]};
const hex3=a=>'#'+a.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const mix3=(a,b,t)=>{const x=rgb3(a),y=rgb3(b);return hex3(x.map((v,i)=>v+(y[i]-v)*t))};
const lum3=h=>{const[r,g,b]=rgb3(h);return(r*299+g*587+b*114)/255000};
function applyTheme(){const r=document.documentElement;['--bg','--card','--tx','--mu','--ac','--bd','--on'].forEach(v=>r.style.removeProperty(v));
  if(TH.mode=='custom'){const c=TH.c,dk=lum3(c.bg)<.5;r.setAttribute('data-theme',dk?'dark':'light');
    r.style.setProperty('--bg',c.bg);r.style.setProperty('--card',mix3(c.bg,'#ffffff',dk?.07:.6));r.style.setProperty('--tx',c.tx);r.style.setProperty('--mu',c.mu);
    r.style.setProperty('--ac',c.ac);r.style.setProperty('--bd',mix3(c.bg,c.tx,.18));r.style.setProperty('--on',lum3(c.ac)>.58?'#14202e':'#ffffff')}
  else if(TH.mode=='auto')r.removeAttribute('data-theme');else r.setAttribute('data-theme',TH.mode);
  setBar()}
function setBar(){try{const bg=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();if(!/^#[0-9a-f]{6}$/i.test(bg))return;
  const all=[...document.querySelectorAll('meta[name=theme-color]')];let m=all.shift();all.forEach(x=>x.remove());
  if(!m){m=document.createElement('meta');m.name='theme-color';document.head.appendChild(m)}
  m.removeAttribute('media');if(m.getAttribute('content')!==bg)m.setAttribute('content',bg)}catch(e){}}
applyTheme();try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme)}catch(e){}
['pageshow','focus'].forEach(ev=>addEventListener(ev,setBar));document.addEventListener('visibilitychange',()=>{if(!document.hidden)setBar()});
const NAVS={track:['<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9M9.5 3h5M18.5 6l1.2-1.2"/></svg>','Трекер'],plan:['<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M8.5 10l2 2 3.5-3.5M8.5 16.5h7"/></svg>','План'],graph:['<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4M8 14h2M14 14h2M8 17h2"/></svg>','График'],stats:['<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 20v-7M12 20V5M18 20v-10" stroke-width="3"/></svg>','Итоги'],cats:['<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 12.5V4.5a1 1 0 011-1h8l8 8-9 9z"/><circle cx="8.5" cy="8.5" r="1.3"/></svg>','Категории'],data:['<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.3" fill="var(--card)"/><circle cx="15" cy="17" r="2.3" fill="var(--card)"/></svg>','Настройки']},NAVDEF=['track','plan','graph','stats','cats','data'],ZOOMS=[70,80,90,100,110,120,130,150];
function cleanUI(u){u=u&&typeof u=='object'?u:{};const n=(Array.isArray(u.nav)?u.nav:[]).filter((k,i,a)=>NAVDEF.includes(k)&&a.indexOf(k)==i);NAVDEF.forEach(k=>{if(!n.includes(k))n.push(k)});const z=Number(u.zoom);return{nav:n,zoom:ZOOMS.includes(z)?z:100}}
let UI=null;try{UI=JSON.parse(localStorage.getItem('tui'))}catch(e){}UI=cleanUI(UI);
const saveUI=()=>{try{localStorage.setItem('tui',JSON.stringify(UI))}catch(e){}};
const applyUI=()=>{document.body.style.zoom=UI.zoom==100?'':String(UI.zoom/100)};applyUI();
const ld=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const hadLocal=!!(ld(K)||ld('tt1'));
let S=cleanState(ld(K)||ld('tt1')||{cats:[
{id:'c1',name:'Работа',emoji:'💼',color:'#2b59ff'},{id:'c2',name:'Учёба',emoji:'📚',color:'#8a4bff'},
{id:'c3',name:'Отдых',emoji:'🛋️',color:'#17a673'},{id:'c4',name:'Спорт',emoji:'🏃',color:'#f08a1c'},
{id:'c5',name:'Дела по дому',emoji:'🧹',color:'#d4476b'}],entries:[],plans:[],run:null});
S.rec=S.rec||[];S.skip=S.skip||[];
const uid=()=>Math.random().toString(36).slice(2,9);
const esc=s=>String(s).replace(/[&<>"'`]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','`':'&#96;'}[c]));
const $=s=>document.querySelector(s);
const cat=id=>S.cats.find(c=>c.id==id)||{name:'Без категории',emoji:'❔',color:'#8d99ab'};
const dur=ms=>{const m=Math.round(ms/60000);return m<60?m+' мин':Math.floor(m/60)+' ч'+(m%60?' '+m%60+' мин':'')};
const clock=ms=>{const s=Math.floor(ms/1000);return [s/3600|0,(s/60|0)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')};
const ymd=d=>{d=new Date(d);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const hm=t=>new Date(t).toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'});
const dayStart=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
const addD=(d,n)=>ymd(new Date(d+'T12:00').getTime()+n*864e5);
const WD=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
const shard=t=>'e'+ymd(t).slice(0,7);
/* ---------- хранение и синхронизация ---------- */
S.upd=S.upd||null;let REMOTE=null,RKIND='',sync='проверяю…',dirty=new Set(),tmr=null,needLogin=false,ch=false;
const touch=k=>{S.upd[k]=Date.now();dirty.add(k)};
let fresh=!hadLocal;
if(!S.upd){S.upd={};if(hadLocal){touch('meta');S.entries.forEach(e=>touch(shard(e.start)))}}
const metaOf=()=>({cats:S.cats,plans:S.plans,rec:S.rec,skip:S.skip,run:S.run,pal:S.pal});
/* состояние синхронизации этого устройства: подключена ли, что уже синхронизировано */
const SY=(()=>{let o=ld('ttsync');o=o&&typeof o=='object'?o:{};const m=v=>v&&typeof v=='object'&&!Array.isArray(v)?v:{};return{on:o.on===true,seen:m(o.seen),base:m(o.base)}})();
const saveSY=()=>{try{localStorage.setItem('ttsync',JSON.stringify(SY))}catch(e){}};
let warned=false;function save(){try{localStorage.setItem(K,JSON.stringify(S))}catch(e){if(!warned){warned=true;alert('Не удалось сохранить данные: память браузера заполнена или недоступна. Сделайте экспорт JSON на вкладке «Настройки».')}}if(REMOTE&&dirty.size){clearTimeout(tmr);tmr=setTimeout(push,1200)}}
function setSync(t){sync=t;const e=$('#sy');if(e)e.textContent=t}
const NAMEOK=/^(meta|e\d{4}-\d{2})$/;
const errTxt=e=>e&&e.needLogin?'нужно войти в Google заново':e&&e.status==403?'доступ запрещён или превышен лимит (403)':e&&e.status==429?'слишком много запросов, повторю позже':!navigator.onLine?'нет сети, повторю позже':'ошибка синхронизации, повторю позже';
let AUTHING=0;let busy=Promise.resolve();const queue=fn=>busy=busy.then(fn,fn);
const push=()=>queue(_push),pull=()=>queue(_pull);
const maybeRender=()=>{if(ch&&!/^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement||{}).tagName))render();else if(tab=='data')render();ch=false};
async function _push(){if(!REMOTE||fresh)return;try{
  if(dirty.size){const by={};(await REMOTE.list()).forEach(f=>by[f.name]=f);
    for(const k of [...dirty]){const f=by[k];if(f&&f.sum&&SY.seen[k]!==f.sum){const x=await REMOTE.read(k);if(x&&typeof x=='object')reconcile(k,x,f.sum)}}
    {const u=S.upd;Object.assign(S,cleanState(S));S.upd=u}}
  for(const k of [...dirty]){if(!NAMEOK.test(k)){dirty.delete(k);continue}const u=S.upd[k]||0;
    const sum=await REMOTE.write(k,k=='meta'?{...metaOf(),upd:u,bas:SY.seen[k]||''}:{list:S.entries.filter(e=>shard(e.start)==k),upd:u,bas:SY.seen[k]||''});
    SY.base[k]=u;SY.mine=SY.mine||{};if(sum){SY.seen[k]=sum;SY.mine[k]=sum}else{delete SY.seen[k];delete SY.mine[k]}if(S.upd[k]==u)dirty.delete(k)}
  saveSY();try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}setSync('синхронизировано в '+hm(Date.now()));maybeRender()}catch(e){if(e&&e.needLogin)needLogin=true;setSync(errTxt(e));if(tab=='data')render()}}
function snap(){try{const day=ymd(Date.now()),b=ld('ttbak')||{};if(b[day])return;const raw=JSON.stringify(S);if(raw.length>700000)return;
  b[day]={t:Date.now(),c:S.cats.length,e:S.entries.length,p:S.plans.length+S.rec.length,s:raw};Object.keys(b).sort().slice(0,-7).forEach(k=>delete b[k]);localStorage.setItem('ttbak',JSON.stringify(b))}catch(e){}}
const unId=(a,b)=>{const m=new Map();(Array.isArray(a)?a:[]).forEach(i=>i&&i.id&&m.set(i.id,i));(Array.isArray(b)?b:[]).forEach(i=>{if(i&&i.id&&!m.has(i.id))m.set(i.id,i)});return[...m.values()]};
function adopt(k,x,r){ch=true;if(k=='meta')Object.assign(S,{cats:Array.isArray(x.cats)?x.cats:S.cats,plans:x.plans||[],rec:x.rec||[],skip:x.skip||[],run:x.run||null,pal:Array.isArray(x.pal)?x.pal:S.pal});
  else S.entries=S.entries.filter(e=>shard(e.start)!=k).concat(Array.isArray(x.list)?x.list:[]);S.upd[k]=r;SY.base[k]=r}
function mergeKey(k,x){ch=true;
  if(k=='meta'){S.cats=unId(x.cats,S.cats);S.plans=unId(x.plans,S.plans);S.rec=unId(x.rec,S.rec);S.skip=[...new Set([...(Array.isArray(x.skip)?x.skip:[]),...S.skip])];S.pal=[...new Set([...(Array.isArray(x.pal)?x.pal:[]),...S.pal])].slice(-30);if(x.run&&!S.run)S.run=x.run}
  else{const mine=S.entries.filter(e=>shard(e.start)==k);S.entries=S.entries.filter(e=>shard(e.start)!=k).concat(unId(x.list,mine))}
  S.upd[k]=Date.now();dirty.add(k)}
function cleanRemote(k,x){const u=x.upd,b=typeof x.bas=='string'?x.bas.slice(0,64):'';
  if(k=='meta'){const c=cleanState({cats:x.cats,plans:x.plans,rec:x.rec,skip:x.skip,pal:x.pal,run:x.run,entries:[]});return{cats:c.cats,plans:c.plans,rec:c.rec,skip:c.skip,pal:c.pal,run:c.run,upd:u,bas:b}}
  return{list:cleanState({cats:S.cats,entries:x.list}).entries,upd:u,bas:b}}
function reconcile(k,x,sum){x=cleanRemote(k,x);const r=Number.isFinite(+x.upd)?+x.upd:0,l=S.upd[k]||0,b=SY.base[k]||0;
  if(fresh)adopt(k,x,r);
  else if(!b)mergeKey(k,x);
  else{const m=SY.mine&&SY.mine[k],blind=m&&sum&&sum!==m&&x.bas!==m,rc=r>b,lc=l>b;if(blind||(rc&&lc))mergeKey(k,x);else if(rc)adopt(k,x,r);else if(lc)dirty.add(k);if((blind||rc)&&SY.mine)delete SY.mine[k]}
  if(S.upd[k]==r)SY.base[k]=r;
  if(sum&&!dirty.has(k))SY.seen[k]=sum}
async function _pull(){if(!REMOTE)return;setSync('синхронизирую…');if(!fresh)snap();ch=false;
  try{const files=(await REMOTE.list()).filter(f=>NAMEOK.test(f.name)),seen=new Set();
    for(const f of files){const k=f.name;seen.add(k);
      if(!fresh&&f.sum&&SY.seen[k]===f.sum)continue;
      const x=await REMOTE.read(k);if(x&&typeof x=='object')reconcile(k,x,f.sum)}
    fresh=false;needLogin=false;
    {const u=S.upd;Object.assign(S,cleanState(S));S.upd=u}
    Object.keys(S.upd).forEach(k=>{if(!seen.has(k))dirty.add(k)});
    try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}saveSY();await _push();maybeRender()}
  catch(e){if(e&&e.needLogin)needLogin=true;setSync(errTxt(e));if(tab=='data')render()}}
/* ---------- хранилища: база Claude (артефакт) и Google Диск (скрытая папка приложения) ---------- */
function dbAdapter(db,id){const path='data/users/'+id,cache={};return{
  list:async()=>(await db.collection(path).get()).docs.map(d=>{const x=d.data()||{};cache[d.id]=x;return{name:d.id,sum:'u'+(x.upd||0)}}),
  read:async n=>cache[n],write:async(n,o)=>{await db.collection(path).doc(n).set(o);return 'u'+(o.upd||0)}}}
function driveAdapter(){const SCOPE='https://www.googleapis.com/auth/drive.appdata',API='https://www.googleapis.com/drive/v3',UP='https://www.googleapis.com/upload/drive/v3';
  let tok=null,exp=0,ids={},last=null,fail=false;
  try{const t=JSON.parse(sessionStorage.getItem('ttok')||'null');if(t&&typeof t.t=='string'&&t.e>Date.now()+120000){tok=t.t;exp=t.e}}catch(e){}
  const gis=()=>new Promise((res,rej)=>{if(window.google&&google.accounts&&google.accounts.oauth2)return res();const sc=document.createElement('script');sc.src='https://accounts.google.com/gsi/client';sc.async=true;sc.onload=res;sc.onerror=()=>rej(new Error('Не удалось загрузить вход Google (нет сети или заблокировано)'));document.head.append(sc)});
  const auth=async prompt=>{await gis();AUTHING=Date.now();return new Promise((res,rej)=>{const bad=m=>{const e=new Error(m||'auth');e.needLogin=true;rej(e)};
    try{google.accounts.oauth2.initTokenClient({client_id:DRIVE_CLIENT_ID,scope:SCOPE,prompt,
      callback:r=>{if(!r||r.error||!r.access_token)return bad(r&&r.error);tok=r.access_token;exp=Date.now()+Math.max(60,Number(r.expires_in)||3600)*1000-60000;fail=false;AUTHING=Date.now();try{sessionStorage.setItem('ttok',JSON.stringify({t:tok,e:exp}))}catch(e){}res()},
      error_callback:e=>bad(e&&e.type)}).requestAccessToken({prompt})}catch(e){bad('init')}})};
  const ensure=async()=>{if(tok&&Date.now()<exp)return;if(fail){const e=new Error('нужно войти заново');e.needLogin=true;throw e}if(!last)last=auth('none').catch(e=>{fail=true;throw e}).finally(()=>{last=null;AUTHING=Date.now()});await last};
  const call=async(url,opt)=>{await ensure();const go=()=>fetch(url,{...opt,headers:{...(opt&&opt.headers),Authorization:'Bearer '+tok}});let r=await go();
    if(r.status==401){tok=null;try{sessionStorage.removeItem('ttok')}catch(e){}await ensure();r=await go()}
    if(!r.ok){const e=new Error('http '+r.status);e.status=r.status;throw e}return r};
  return{signIn:async()=>{await auth('');fail=false},
    signOut:()=>{try{if(tok&&window.google)google.accounts.oauth2.revoke(tok,()=>{})}catch(e){}tok=null;try{sessionStorage.removeItem('ttok')}catch(e){}},
    list:async()=>{const out=[],best={};let pt='';do{const r=await(await call(API+'/files?spaces=appDataFolder&pageSize=1000&fields='+encodeURIComponent('nextPageToken,files(id,name,md5Checksum,modifiedTime)')+(pt?'&pageToken='+encodeURIComponent(pt):''))).json();
        (r.files||[]).forEach(f=>{const n=String(f.name||'').replace(/\.json$/,'');if(!best[n]||String(f.modifiedTime)>String(best[n].modifiedTime))best[n]=f});pt=r.nextPageToken||''}while(pt);
      ids={};Object.keys(best).forEach(n=>{ids[n]=best[n].id;out.push({name:n,sum:best[n].md5Checksum||null})});return out},
    read:async n=>(await call(API+'/files/'+encodeURIComponent(ids[n])+'?alt=media')).json(),
    write:async(n,o)=>{const body=JSON.stringify(o);let r;
      if(ids[n])r=await call(UP+'/files/'+encodeURIComponent(ids[n])+'?uploadType=media&fields=id,md5Checksum',{method:'PATCH',headers:{'Content-Type':'application/json'},body});
      else{const bd='tt'+Math.random().toString(36).slice(2),meta=JSON.stringify({name:n+'.json',parents:['appDataFolder'],mimeType:'application/json'});
        r=await call(UP+'/files?uploadType=multipart&fields=id,md5Checksum',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+bd},body:'--'+bd+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+meta+'\r\n--'+bd+'\r\nContent-Type: application/json\r\n\r\n'+body+'\r\n--'+bd+'--'})}
      const j=await r.json();if(j.id)ids[n]=j.id;return j.md5Checksum||null}}}
async function initSync(){
  try{if(window.claude&&claude.use){const u=await claude.use('user'),id=u?await u.id():null,db=id?await claude.use('db'):null;if(db){RKIND='claude';REMOTE=dbAdapter(db,id);await pull();return}}}catch(e){}
  if(typeof DRIVE_CLIENT_ID!='undefined'){RKIND='drive';if(SY.on){REMOTE=driveAdapter();await pull()}else setSync('не подключена')}
  else setSync('недоступна: данные только на этом устройстве')}
async function driveConnect(){try{setSync('вход в Google…');const a=driveAdapter();await a.signIn();REMOTE=a;SY.on=true;needLogin=false;saveSY();await pull()}
  catch(e){REMOTE=null;SY.on=false;saveSY();setSync(e&&e.needLogin?'вход отменён или не удался':e&&e.message?e.message:errTxt(e))}render()}
function driveDisconnect(){if(!confirm('Отключить синхронизацию? Данные на этом устройстве и копия на Google Диске останутся.'))return;try{REMOTE&&REMOTE.signOut&&REMOTE.signOut()}catch(e){}REMOTE=null;SY.on=false;SY.seen={};SY.base={};needLogin=false;saveSY();setSync('не подключена');render()}
const syncCard=()=>{const drive=typeof DRIVE_CLIENT_ID!='undefined';let b;
  if(RKIND=='claude'||(REMOTE&&!drive))b='<div class="mu" style="margin-top:6px">Работает, когда вы открываете эту страницу в одном и том же аккаунте Claude. Данные приватны и привязаны к аккаунту.</div><button class="btn alt" data-a="syncnow">Синхронизировать сейчас</button>';
  else if(drive&&SY.on)b='<div class="mu" style="margin:6px 0">Копия данных хранится в скрытой папке приложения на вашем Google Диске. Другие ваши файлы приложению недоступны.</div>'+(needLogin?'<button class="btn" data-a="dsignin">Войти в Google заново</button>':'<button class="btn alt" data-a="syncnow">Синхронизировать сейчас</button>')+'<button class="btn alt" data-a="dsignout">Отключить синхронизацию</button>';
  else if(drive)b='<div class="mu" style="margin:6px 0">Войдите в Google, чтобы хранить копию данных на своём Диске и пользоваться приложением на разных устройствах. Приложение получает доступ только к своей скрытой папке.</div><button class="btn" data-a="dsignin">Войти через Google</button>';
  else b='<div class="mu" style="margin-top:6px">Пока данные хранятся только в этом браузере. Для переноса используйте экспорт и импорт ниже.</div>';
const syncInfo=()=>`<details style="margin-top:10px"><summary style="cursor:pointer;color:var(--ac)">Как работает синхронизация и почему иногда нужно входить снова</summary><div class="mu hlp" style="margin-top:8px">
<b>Что хранится.</b> Копия ваших данных лежит в скрытой папке этого приложения на вашем Google Диске. Другие ваши файлы приложение не видит, а вы эту папку в обычном списке файлов не увидите. Данные не проходят ни через какой чужой сервер: устройство обменивается ими напрямую с Google.
<ul><li>Изменения отправляются на Диск через секунду-другую после правки.</li><li>Новые данные с других устройств подтягиваются при возврате на страницу, при появлении сети и примерно раз в полторы минуты.</li><li>Если на двух устройствах что-то менялось одновременно, записи, категории и планы объединяются, а не затираются. Что удаляли — решает более свежая версия.</li><li>Без интернета всё работает и сохраняется на устройстве, а на Диск уйдёт, когда сеть вернётся.</li></ul>
<b>Почему иногда нужно входить заново.</b> Google выдаёт приложению временный пропуск, примерно на час. Когда он истекает, приложение один раз пробует обновить его незаметно. Это не получается, если браузер блокирует всплывающее окно, вы вышли из аккаунта Google, страница была закрыта, а потом открыта снова, или Google просит подтвердить вход. Тогда в этой карточке появляется кнопка «Войти в Google заново», и приложение само больше не открывает окон. Пока вы не вошли, синхронизация на паузе. Ваши данные при этом не теряются: они остаются на устройстве и отправятся на Диск сразу после входа.
<ul><li>Пока приложение в режиме тестирования Google, подтверждение может запрашиваться чаще и показывается предупреждение «приложение не проверено». Это нормально.</li><li>«Отключить синхронизацию» не удаляет ни данные на устройстве, ни копию на Диске.</li></ul></div></details>`;
  return `<div class="card"><div class="lbl">Синхронизация между устройствами</div><div id="sy">${esc(sync)}</div>${b}${drive?syncInfo():''}</div>`};
/* ---------- план и повторы ---------- */
function items(d){const wd=new Date(d+'T12:00').getDay();
  const r=S.rec.filter(x=>x.from<=d&&(x.mode=='daily'||(x.mode=='weekdays'&&wd>0&&wd<6)||(x.mode=='weekly'&&x.wd==wd)||(x.mode=='every'&&dayDiff(x.from,d)%Math.max(1,+x.n||2)==0))).map(x=>({...x,id:'r:'+x.id+':'+d,recId:x.id,date:d})).filter(p=>!S.skip.includes(p.id));
  return S.plans.filter(p=>p.date==d).concat(r).sort((a,b)=>a.type==b.type?(a.time||'').localeCompare(b.time||''):a.type=='fixed'?-1:1)}
const planDone=id=>S.entries.filter(e=>e.plan==id).reduce((a,e)=>a+e.end-e.start,0)+(S.run&&S.run.plan==id?Date.now()-S.run.start:0);
const ruD=n=>n%10==1&&n%100!=11?'день':(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?'дня':'дней';
const modeTxt=x=>x.mode=='daily'?'каждый день':x.mode=='weekdays'?'по будням':x.mode=='every'?((+x.n||2)==1?'каждый день':'каждые '+(+x.n||2)+' '+ruD(+x.n||2)):'каждый '+WD[x.wd];
const dayDiff=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const kids=id=>S.cats.filter(c=>c.parent==id);
const roots=()=>S.cats.filter(c=>!c.parent||!S.cats.some(p=>p.id==c.parent));
const ordered=()=>roots().flatMap(r=>[r,...kids(r.id)]);
const cname=c=>c.name;
const pname=c=>{const p=c.parent&&S.cats.find(x=>x.id==c.parent);return p?p.name:''};
const match=(c,q)=>!q||(c.name+' '+pname(c)).toLowerCase().includes(q.trim().toLowerCase());
const CS={};
const catSel=(id,cur,o={})=>{CS[id]=(q,v)=>(o.first?`<option value="">${o.first}</option>`:'')+(o.roots?roots():ordered()).filter(c=>c.id!=o.ex&&(match(c,q)||c.id==v)).map(c=>`<option value="${c.id}" ${c.id==v?'selected':''}>${c.parent?'↳ ':''}${esc(c.emoji)} ${esc(c.name)}${o.kids&&kids(c.id).length?' (и подкатегории)':''}</option>`).join('');
  return `<input class="qs" data-for="${id}" placeholder="🔍 Поиск категории" autocomplete="off" style="margin-bottom:4px"><select id="${id}">${CS[id]('',cur)}</select>`};
const gchips=q=>ordered().filter(c=>match(c,q)||c.id==sel.cat).map(c=>`<button class="chip ${c.id==sel.cat?'on':''}" data-a="gcat" data-id="${c.id}" style="white-space:nowrap">${esc(c.emoji)} ${esc(c.name)}</button>`).join('');
const inCat=(id,f)=>!f||id==f||((S.cats.find(c=>c.id==id)||{}).parent==f);
const parseC=v=>{v=v.trim();let m=v.match(/^#?([0-9a-f]{6})$/i);if(m)return'#'+m[1].toLowerCase();m=v.match(/^#?([0-9a-f]{3})$/i);if(m)return'#'+[...m[1]].map(c=>c+c).join('').toLowerCase();m=v.match(/^(\d{1,3})\D+(\d{1,3})\D+(\d{1,3})$/);if(m&&m.slice(1).every(n=>+n<=255))return'#'+m.slice(1).map(n=>(+n).toString(16).padStart(2,'0')).join('');return null};
let sord=(()=>{try{return localStorage.getItem('tsord')=='chrono'?'chrono':'time'}catch(e){return'time'}})();let editEnt=null,editPlan=null,fcat='',grp=false,catQ='',tq='';
const tchips=()=>{const l=ordered().filter(c=>match(c,tq)||c.id==selCat);return l.length?l.map(c=>`<button class="chip ${c.id==selCat?'on':''}" data-a="sel" data-id="${c.id}">${esc(c.emoji)} ${esc(cname(c))}</button>`).join(''):'<span class="mu">Ничего не найдено</span>'};
const fbar=()=>catSel('fsel',fcat,{first:'Все категории',kids:true});
const ky=e=>{const c=cat(e.cat);return grp&&c.parent?c.parent:e.cat};
const logRow=e=>{const c=cat(e.cat),ds=dayStart(e.start),ed=e.id==editEnt;
  const head=`<div class="log"><div>${esc(c.emoji)} ${esc(cname(c))}${e.note?' · '+esc(e.note):''}<div class="mu">${hm(e.start)}–${hm(e.end)}</div></div><div>${dur(e.end-e.start)} <button class="x ${ed?'on':''}" data-a="${ed?'ecancel':'eedit'}" data-id="${e.id}">✎</button><button class="x" data-a="edel" data-id="${e.id}">✕</button></div></div>`;
  if(!ed)return head;
  return head+`<div style="padding:4px 0 10px">${catSel('et',e.cat)}<div class="row"><input type="time" id="es1" value="${fm(Math.round((e.start-ds)/6e4))}"><input type="time" id="es2" value="${fm(Math.min(1439,Math.round((e.end-ds)/6e4)))}"></div><input id="en" placeholder="Подпись (необязательно)" value="${esc(e.note||'')}"><button class="btn" data-a="esave" data-id="${e.id}" style="margin:0">Сохранить</button></div>`};
const planForm=x=>`<div style="padding-top:10px"><input id="ept" value="${esc(x.title)}">${catSel('epc',x.cat)}<select id="epy"><option value="fixed" ${x.type=='fixed'?'selected':''}>В точное время</option><option value="flex" ${x.type=='flex'?'selected':''}>Сколько нужно времени</option></select><div class="row"><input type="time" id="ept2" value="${x.time||''}"><input type="number" id="epd" min="1" placeholder="минут" value="${x.dur||''}"></div><input type="date" id="epdt" value="${x.date}"><button class="btn" data-a="psave" data-id="${x.id}" style="margin:0">Сохранить</button></div>`
let editRec=null,editCat=null,tab='track',selCat=S.cats[0]&&S.cats[0].id,selPlan='',planDate=ymd(Date.now()),ptype='fixed',per='week',off=0,draft='';
/* ---------- экраны ---------- */
function vTrack(){const today=ymd(Date.now()),plans=items(today);let h='<h1>Что сейчас?</h1>';
  if(S.run){const c=cat(S.run.cat);h+=`<div class="card"><div class="mu">${esc(c.emoji)} ${esc(cname(c))}</div><div class="big" id="clk">${clock(Date.now()-S.run.start)}</div><button class="btn" data-a="stop">Остановить</button></div>`}
  else h+=`<div class="card"><div class="lbl">Категория</div><input id="tq" placeholder="Поиск категории" value="${esc(tq)}" style="margin-bottom:6px"><div class="chips" id="tchips">${tchips()}</div>
  <div class="lbl">Пункт плана на сегодня</div><select id="sp"><option value="">Без привязки</option>${plans.map(p=>`<option value="${p.id}" ${p.id==selPlan?'selected':''}>${esc(p.title)}</option>`).join('')}</select>
  <button class="btn" data-a="start">Начать</button>
  <div class="lbl" style="margin-top:14px">Забыли включить? Добавьте вручную</div>
  <div class="row"><input id="mm" type="number" min="1" placeholder="минут" style="margin:0"><button class="btn alt" data-a="manual" style="margin:0">Добавить</button></div></div>`;
  const es=S.entries.filter(e=>e.start>=dayStart(Date.now())).sort((a,b)=>b.start-a.start),tot=es.reduce((a,e)=>a+e.end-e.start,0);
  return h+`<div class="card"><div class="lbl">Сегодня записано: ${dur(tot)}</div>`+(es.length?es.map(logRow).join(''):'<div class="mu">Пока пусто. Нажмите «Начать».</div>')+'</div>'}
const recForm=x=>`<div style="padding:4px 0 10px"><input id="rt" value="${esc(x.title)}">${catSel('rc',x.cat)}
  <select id="rtype"><option value="fixed" ${x.type=='fixed'?'selected':''}>В точное время</option><option value="flex" ${x.type=='flex'?'selected':''}>Сколько нужно времени</option></select>
  <div class="row"><input type="time" id="rtime" value="${x.time||''}"><input type="number" id="rdur" min="1" placeholder="минут" value="${x.dur||''}"></div>
  <select id="rmode"><option value="daily" ${x.mode=='daily'?'selected':''}>Каждый день</option><option value="weekdays" ${x.mode=='weekdays'?'selected':''}>По будням</option><option value="weekly" ${x.mode=='weekly'?'selected':''}>Раз в неделю</option><option value="every" ${x.mode=='every'?'selected':''}>Каждые N дней</option></select>
  <select id="rwd" style="${x.mode=='weekly'?'':'display:none'}">${[1,2,3,4,5,6,0].map(d=>`<option value="${d}" ${x.wd==d?'selected':''}>${WD[d]}</option>`).join('')}</select>
  <div id="rnrow" style="${x.mode=='every'?'':'display:none'}"><div class="lbl">Повторять каждые … дней</div><input type="number" id="rn" min="1" max="365" value="${+x.n||2}"></div>
  <div class="lbl">Начало повтора</div><input type="date" id="rfrom" value="${x.from}">
  <button class="btn" data-a="rsave" data-id="${x.id}" style="margin:0">Сохранить</button></div>`;
function vPlan(){const dow=(new Date(planDate+'T12:00').getDay()+6)%7,mon=addD(planDate,-dow),list=items(planDate);
  let h=`<h1>План</h1><div class="row" style="margin-bottom:8px"><button class="chip" data-a="pshift" data-id="-1" style="flex:0 0 48px">‹</button><input type="date" id="pd" value="${planDate}" style="margin:0"><button class="chip" data-a="pshift" data-id="1" style="flex:0 0 48px">›</button></div>
  <div class="wk">${[0,1,2,3,4,5,6].map(i=>{const d=addD(mon,i);return `<button class="${d==planDate?'on':''}" data-a="pday" data-id="${d}">${WD[(i+1)%7]}<b>${+d.slice(8)}</b><span>${items(d).length||'·'}</span></button>`}).join('')}</div>`;
  h+=list.length?list.map(p=>{const pe=p.id==editPlan,re=p.recId&&p.recId==editRec;const c=cat(p.cat),d=p.dur?planDone(p.id):0,pc=p.dur?Math.min(100,d/(p.dur*60000)*100):0;
    return `<div class="card"><div class="top"><b>${esc(p.title)}</b><span class="mu">${esc(c.emoji)} ${esc(cname(c))}</span></div>
    <div class="mu">${p.type=='fixed'?'🕐 '+p.time:'⏳ в любое время'}${p.dur?' · '+dur(p.dur*60000):''}${p.recId?' · 🔁 '+modeTxt(p):''}</div>
    ${p.dur?`<div class="bar"><i style="width:${pc}%;background:${c.color}"></i></div><div class="mu">Сделано ${dur(d)} из ${dur(p.dur*60000)}</div>`:''}
    <div class="acts"><button data-a="pstart" data-id="${p.id}">▶ Начать</button>${p.recId?`<button class="${re?'on':''}" data-a="${re?'rcancel':'redit'}" data-id="${p.recId}">✎ Изменить</button>`:`<button class="${pe?'on':''}" data-a="${pe?'pcancel':'pedit'}" data-id="${p.id}">✎ Изменить</button>`}<button data-a="pdel" data-id="${p.id}">${p.recId?'Пропустить день':'Удалить'}</button></div>${pe?planForm(p):''}</div>`}).join(''):'<div class="card mu">На этот день ничего нет.</div>';
  h+=`<div class="card"><div class="lbl">Новый пункт на ${planDate.split('-').reverse().join('.')}</div><input id="pt" placeholder="Что делаем?" value="${esc(draft)}">
  ${catSel('pc',selCat)}
  <div class="seg"><button class="chip ${ptype=='fixed'?'on':''}" data-a="ptype" data-id="fixed">В точное время</button><button class="chip ${ptype=='flex'?'on':''}" data-a="ptype" data-id="flex">Сколько нужно времени</button></div>
  <div class="row">${ptype=='fixed'?'<input type="time" id="ptime">':''}<input type="number" id="pdur" min="1" placeholder="${ptype=='fixed'?'длительность, мин':'нужно минут'}"></div>
  <select id="prep"><option value="once">Один раз</option><option value="daily">Каждый день</option><option value="weekdays">По будням</option><option value="weekly">Каждую неделю в этот день</option><option value="every">Каждые N дней</option></select>
  <div id="pnrow" style="display:none"><div class="lbl">Повторять каждые … дней (счёт от выбранной даты)</div><input type="number" id="pn" min="1" max="365" value="2"></div>
  <button class="btn" data-a="padd">Добавить в план</button></div>`;
  if(S.rec.length)h+=`<div class="card"><div class="lbl">Повторяющиеся задачи</div>${S.rec.map(x=>`<div class="log"><span>${esc(cat(x.cat).emoji)} ${esc(x.title)}<div class="mu">${modeTxt(x)}, ${x.type=='fixed'?x.time:'в любое время'}${x.dur?' · '+dur(x.dur*6e4):''}</div></span><span><button class="x ${x.id==editRec?'on':''}" data-a="${x.id==editRec?'rcancel':'redit'}" data-id="${x.id}">✎</button><button class="x" data-a="rdel" data-id="${x.id}">✕</button></span></div>${x.id==editRec?recForm(x):''}`).join('')}</div>`;
  return h}
function rng(){const n=new Date(),y=n.getFullYear(),m=n.getMonth(),d=n.getDate(),w=(n.getDay()+6)%7,D=(a,b,c)=>new Date(a,b,c).getTime();
  if(per=='day')return[D(y,m,d+off),D(y,m,d+off+1)];if(per=='week')return[D(y,m,d-w+off*7),D(y,m,d-w+off*7+7)];
  if(per=='month')return[D(y,m+off,1),D(y,m+off+1,1)];if(per=='year')return[D(y+off,0,1),D(y+off+1,0,1)];
  return[S.entries.reduce((a,e)=>Math.min(a,e.start),Date.now()),Date.now()+1]}
function vStats(){const[f,t]=rng(),L={day:'День',week:'Неделя',month:'Месяц',year:'Год',all:'Всё'};
  const es=S.entries.concat(S.run?[{cat:S.run.cat,start:S.run.start,end:Date.now()}]:[]).filter(e=>e.start>=f&&e.start<t&&inCat(e.cat,fcat));
  const mo=per=='year'||per=='all',bk=x=>mo?ymd(x).slice(0,7):ymd(x),B={},E={},sum={},days=new Set();let tot=0;
  es.forEach(e=>{const ms=e.end-e.start,k=bk(e.start);tot+=ms;const y=ky(e);sum[y]=(sum[y]||0)+ms;(B[k]=B[k]||{})[y]=((B[k]||{})[y]||0)+ms;(E[k]=E[k]||[]).push({y,ms,s:e.start});days.add(ymd(e.start))});
  const keys=[];if(per=='day')keys.push(ymd(f));else if(per=='week'||per=='month'){for(let x=f;x<t;x=new Date(x).setDate(new Date(x).getDate()+1))keys.push(ymd(x))}
  else if(mo){const a=new Date(f);for(let x=new Date(a.getFullYear(),a.getMonth(),1);x<t&&keys.length<120;x=new Date(x.getFullYear(),x.getMonth()+1,1))keys.push(ymd(x).slice(0,7))}
  const mx=Math.max(1,...keys.map(k=>Object.values(B[k]||{}).reduce((a,v)=>a+v,0)));
  const lab=new Date(f).toLocaleDateString('ru',per=='day'?{day:'numeric',month:'long',year:'numeric'}:per=='week'?{day:'numeric',month:'short'}:per=='month'?{month:'long',year:'numeric'}:{year:'numeric'});
  const rows=Object.entries(sum).sort((a,b)=>b[1]-a[1]),rk=Object.fromEntries(rows.map((r,i)=>[r[0],i]));
  const segs=k=>{let l;if(sord=='chrono'){l=(E[k]||[]).slice().sort((a,b)=>a.s-b.s).reduce((a,x)=>{const q=a[a.length-1];if(q&&q.y==x.y)q.ms+=x.ms;else a.push({y:x.y,ms:x.ms});return a},[])}else l=Object.entries(B[k]||{}).map(([y,ms])=>({y,ms})).sort((a,b)=>rk[a.y]-rk[b.y]);return l.map(x=>`<i style="height:${x.ms/mx*100}%;background:${cat(x.y).color}"></i>`).join('')};
  const gokey=k=>per=='day'?'':k;let h=`<h1>Итоги</h1><div class="seg">${Object.keys(L).map(k=>`<button class="chip ${per==k?'on':''}" data-a="per" data-id="${k}">${L[k]}</button>`).join('')}</div>`;
  if(per!='all')h+=`<div class="row" style="margin-bottom:8px;align-items:center"><button class="chip" data-a="shift" data-id="-1" style="flex:0 0 48px">‹</button><div style="text-align:center;flex:3">${per=='week'?lab+' – '+new Date(t-1).toLocaleDateString('ru',{day:'numeric',month:'short'}):lab}</div><button class="chip" data-a="shift" data-id="1" style="flex:0 0 48px">›</button></div>`;
  h+=fbar()+`<div class="seg"><button class="chip ${grp?'on':''}" data-a="grp">Объединять подкатегории в родительские</button></div>`;h+=`<div class="card"><div class="g3"><div><b>${dur(tot)}</b><span class="mu">всего</span></div><div><b>${days.size}</b><span class="mu">дней с записями</span></div><div><b>${days.size?dur(tot/days.size):'—'}</b><span class="mu">в день</span></div></div>`;
  h+=`<div class="seg" style="margin-top:10px"><button class="chip ${sord=='chrono'?'on':''}" data-a="sord" data-id="chrono">По времени суток</button><button class="chip ${sord=='time'?'on':''}" data-a="sord" data-id="time">По затраченному времени</button></div>`;
  if(per=='day'){const k=keys[0]||ymd(f);h+=`<div class="chart big"><div class="col one" style="cursor:default">${segs(k)}</div></div>`}
  else if(keys.length>1)h+=`<div class="chart">${keys.map(k=>`<div class="col" title="${k}" data-a="gok" data-id="${k}">${segs(k)}</div>`).join('')}</div><div class="lab">${keys.map(k=>{const n=mo?+k.slice(5):+k.slice(8),st=mo?1:keys.length>24?3:keys.length>14?2:1;return `<span data-a="gok" data-id="${k}">${(n-1)%st==0?n:''}</span>`}).join('')}</div>`;
  h+='</div><div class="card"><div class="lbl">По категориям</div>'+(rows.length?rows.map(([id,ms])=>{const c=cat(id);return `<div style="margin:12px 0"><div class="top"><span>${esc(c.emoji)} ${esc(cname(c))}</span><span>${dur(ms)} · ${Math.round(ms/tot*100)}%</span></div><div class="bar"><i style="width:${ms/tot*100}%;background:${c.color}"></i></div></div>`}).join(''):'<div class="mu">Нет данных за этот период.</div>')+'</div>';
  if(per!='all'&&per!='year'){let pl=0,dn=0;const today=ymd(Date.now());for(let x=f;x<t;x=new Date(x).setDate(new Date(x).getDate()+1)){const d=ymd(x);if(d>today)break;items(d).forEach(p=>{if(p.dur&&inCat(p.cat,fcat)){pl+=p.dur*6e4;dn+=Math.min(planDone(p.id),p.dur*6e4)}})}
    h+=`<div class="card"><div class="lbl">План и факт (пункты с длительностью)</div>${pl?`<div class="top"><span>Выполнено ${dur(dn)} из ${dur(pl)}</span><b>${Math.round(dn/pl*100)}%</b></div><div class="bar"><i style="width:${dn/pl*100}%;background:var(--ac)"></i></div>`:'<div class="mu">Нет запланированных пунктов с длительностью.</div>'}</div>`}
  return h}
const parentOpts=c=>`<option value="">Без родительской (верхний уровень)</option>`+roots().filter(r=>!c||r.id!=c.id).map(r=>`<option value="${r.id}" ${c&&c.parent==r.id?'selected':''}>${esc(r.emoji)} ${esc(r.name)}</option>`).join('');
const colorF=(id,v)=>`<div class="row" style="margin-bottom:8px"><input id="${id}" type="color" value="${v}" style="flex:0 0 56px;padding:2px;margin:0"><input id="${id}x" value="${v}" placeholder="#RRGGBB или 255,0,0" autocapitalize="off" autocomplete="off" spellcheck="false" style="margin:0"></div>`;
const getC=id=>parseC($('#'+id+'x').value);
const catRow=c=>{const ed=c.id==editCat;
  const head=`<div class="log" style="padding-left:${c.parent?22:0}px"><span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${c.color};margin-right:8px"></span>${esc(c.emoji)} ${esc(c.name)}${c.parent?'':kids(c.id).length?` <span class="mu">· подкатегорий: ${kids(c.id).length}</span>`:''}</span><span style="white-space:nowrap"><button class="x" data-a="cup" data-id="${c.id}">↑</button><button class="x" data-a="cdn" data-id="${c.id}">↓</button><button class="x ${ed?'on':''}" data-a="${ed?'ccancel':'cedit'}" data-id="${c.id}">✎</button></span></div>`;
  if(!ed)return head;
  return head+`<div style="padding:4px 0 10px"><div class="row" style="margin-bottom:8px"><input id="ce2" value="${esc(c.emoji)}" style="flex:0 0 70px;margin:0"><input id="cn2" value="${esc(c.name)}" style="margin:0"></div>${colorF('cc2',c.color)}${palRow('cc2')}
  ${kids(c.id).length?'<div class="mu" style="margin-bottom:8px">У категории есть подкатегории, поэтому её нельзя вложить в другую.</div>':`<div class="lbl">Родительская категория</div>${catSel('cp2',c.parent||'',{roots:true,first:'Без родительской (верхний уровень)',ex:c.id})}`}
  <button class="btn" data-a="csave" data-id="${c.id}" style="margin:0 0 4px">Сохранить</button>
  <div class="lbl" style="margin-top:12px">Если удалять: куда перенести записи и планы этой категории${kids(c.id).length?' (подкатегории станут обычными категориями)':''}</div>${catSel('cm','',{first:'Оставить без категории',ex:c.id})}<button class="btn alt" data-a="cdel" data-id="${c.id}" style="margin:0;color:#d4476b;border-color:#d4476b">Удалить категорию</button></div>`};
const catList=()=>{const l=ordered().filter(c=>match(c,catQ)||kids(c.id).some(k=>match(k,catQ)));return l.length?l.map(catRow).join(''):'<div class="mu">Ничего не найдено.</div>'};
const orphanCard=()=>{const m={},add=(id,k,e)=>{if(id&&!S.cats.some(c=>c.id==id)){const o=m[id]=m[id]||{n:0,ms:0,pl:0,ex:[]};if(k=='e'){o.n++;o.ms+=e.end-e.start;if(o.ex.length<3&&(e.note||o.ex.length<2))o.ex.push(e)}else o.pl++}};
  S.entries.forEach(e=>add(e.cat,'e',e));S.plans.forEach(x=>add(x.cat,'p'));S.rec.forEach(x=>add(x.cat,'p'));const ks=Object.keys(m);if(!ks.length)return'';
  return `<div class="card"><div class="lbl">Найдены данные удалённых категорий</div><div class="mu" style="margin-bottom:8px">Эти записи и планы потеряли свою категорию. Назовите её, и всё вернётся на место.</div>${ks.map(id=>{const o=m[id];return `<div style="border-top:1px solid var(--bd);padding:10px 0"><div class="mu">Записей: ${o.n} (${dur(o.ms)})${o.pl?', планов: '+o.pl:''}${o.ex.length?'<br>например: '+o.ex.map(e=>ymd(e.start).split('-').reverse().slice(0,2).join('.')+' '+hm(e.start)+(e.note?' «'+esc(e.note)+'»':'')).join('; '):''}</div><div class="row" style="margin-top:6px"><input id="on_${id}" placeholder="Название категории" style="margin:0"><input id="oc_${id}" type="color" value="#8d99ab" style="flex:0 0 56px;padding:2px;margin:0"></div><button class="btn alt" data-a="orec" data-id="${id}">Вернуть категорию</button></div>`}).join('')}</div>`};
function vCats(){return `<h1>Категории</h1>${orphanCard()}<input id="cq" placeholder="Поиск категории" value="${esc(catQ)}"><div class="card" id="clist">${catList()}</div>
  <div class="card"><div class="lbl">Новая категория</div><div class="row" style="margin-bottom:8px"><input id="ce" placeholder="🙂" style="flex:0 0 70px;margin:0"><input id="cn" placeholder="Название" style="margin:0"></div>${catSel('cp0','',{roots:true,first:'Без родительской (верхний уровень)'})}${colorF('cc','#2b59ff')}${palRow('cc')}<button class="btn" data-a="cadd">Добавить категорию</button></div>`}
const thLbl={ac:'Основной цвет (кнопки, активные вкладки)',bg:'Дополнительный цвет (фон)',tx:'Основной текст',mu:'Дополнительный текст (подписи)'};
const themeCard=()=>`<div class="card"><div class="lbl">Оформление (только на этом устройстве)</div><div class="seg">${[['auto','Как в системе'],['light','Дневной'],['dark','Ночной'],['custom','Свой']].map(m=>`<button class="chip ${TH.mode==m[0]?'on':''}" data-a="thm" data-id="${m[0]}">${m[1]}</button>`).join('')}</div>
  ${TH.mode=='custom'?`<div class="lbl">Готовые схемы</div><div class="chips" style="margin-bottom:8px">${PRESETS.map((q,i)=>`<button class="chip" data-a="thp" data-id="${i}">${q[0]}</button>`).join('')}${TH.presets.map((q,i)=>`<span class="chip" style="padding:0 0 0 12px;display:inline-flex;align-items:center"><span data-a="thu" data-id="${i}" style="padding:8px 4px 8px 0">${esc(q.name)}</span><button class="x" data-a="thdel" data-id="${i}" style="font-size:15px">✕</button></span>`).join('')}</div>${['ac','bg','tx','mu'].map(k=>`<div class="lbl">${thLbl[k]}</div>${colorF('th'+k,TH.c[k])}`).join('')}<div class="lbl">Сохранить эти цвета как свою схему</div><div class="row"><input id="thn" placeholder="Название схемы" style="margin:0"><button class="btn alt" data-a="thsave" style="margin:0">Сохранить схему</button></div>`:''}</div>`;
const backupCard=()=>{const r=ld('ttbak'),b={};if(r&&typeof r=='object')Object.keys(r).forEach(k=>{const x=r[k];if(RDATE.test(k)&&x&&typeof x=='object'&&typeof x.s=='string')b[k]={c:+x.c|0,e:+x.e|0,p:+x.p|0,s:x.s}});const ks=Object.keys(b).sort().reverse();return `<div class="card"><div class="lbl">Резервные копии на этом устройстве (за 7 дней)</div>${ks.length?ks.map(k=>`<div class="log"><span>${k.split('-').reverse().join('.')}<div class="mu">категорий ${b[k].c}, записей ${b[k].e}, планов ${b[k].p}</div></span><button class="chip" data-a="bres" data-id="${k}">Восстановить</button></div>`).join(''):'<div class="mu">Копии появятся автоматически, по одной в день.</div>'}</div>`};
let sset='';
const barClr=()=>{const m=document.querySelector('meta[name=theme-color]'),c=m?m.content:'';return /^#[0-9a-f]{6}$/i.test(c)?c:'—'};
const isApp=()=>{try{return matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches}catch(e){return false}};
const uiCard=()=>`<div class="card"><div class="lbl">Цвет панели браузера</div><div class="mu">Приложение сообщает браузеру цвет фона темы: <b style="color:var(--tx)">${barClr()}</b>. Режим: ${isApp()?'установленное приложение':'вкладка браузера'}. ${isApp()?'Если строка состояния не меняет цвет, ваш браузер берёт его только из настроек установки — тогда цвет при запуске всегда светлый, это ограничение браузера.':'Если панель не поменялась, закройте вкладку и откройте сайт заново.'}</div></div><div class="card"><div class="lbl">Порядок разделов (только на этом устройстве)</div>${UI.nav.map((k,i)=>`<div class="log"><span>${NAVS[k][0]} ${NAVS[k][1]}</span><span style="white-space:nowrap"><button class="x" data-a="nmv" data-id="${i}" data-d="-1" ${i?'':'disabled'}>↑</button><button class="x" data-a="nmv" data-id="${i}" data-d="1" ${i<UI.nav.length-1?'':'disabled'}>↓</button></span></div>`).join('')}<button class="btn alt" data-a="nreset" style="margin:8px 0 0">Вернуть обычный порядок</button></div>
  <div class="card"><div class="lbl">Масштаб приложения (только на этом устройстве)</div><div class="mu" style="margin-bottom:8px">Если что-то налезает друг на друга или текст слишком мелкий, измените масштаб. Сейчас: ${UI.zoom}%.</div><div class="chips">${ZOOMS.map(z=>`<button class="chip ${UI.zoom==z?'on':''}" data-a="zoom" data-id="${z}">${z}%</button>`).join('')}</div></div>`;
const SSEC={ui:['<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 8h4M12 12h5M12 16h3"/></svg>','Оформление и интерфейс','Тема, порядок разделов, масштаб'],data:['<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18h10a4 4 0 00.6-7.95A5.5 5.5 0 007 8.6 4.8 4.8 0 007 18z"/></svg>','Данные и синхронизация','Google Диск, резервные копии, экспорт и импорт']};
function vData(){if(!SSEC[sset])return `<h1>Настройки</h1><div class="card" style="padding:6px 12px">${Object.keys(SSEC).map(k=>`<button class="srow" data-a="sset" data-id="${k}"><span class="sic">${SSEC[k][0]}</span><span><b>${SSEC[k][1]}</b><div class="mu">${SSEC[k][2]}</div></span><span class="mu" style="margin-left:auto;font-size:20px">›</span></button>`).join('')}</div>${helpCard()}`;
  const ui=sset=='ui';return `<h1>Настройки</h1><div class="srow-h"><button class="x" data-a="sset" data-id="" aria-label="Назад" style="font-size:26px;padding:0 10px 0 0">←</button><b>${SSEC[sset][1]}</b></div>`+(ui?themeCard()+uiCard():`${syncCard()}${backupCard()}
  <div class="card"><div class="lbl">Экспорт</div><div class="row"><button class="btn" data-a="expj" style="margin:0">JSON (всё, полная копия)</button><button class="btn alt" data-a="expc" style="margin:0">CSV (для Excel)</button></div>
  <div class="lbl" style="margin-top:14px">Импорт (категории, подкатегории, планы, повторы, оформление и записи времени)</div><input type="file" id="fi" accept=".json,application/json">
  <textarea id="io" rows="4" placeholder="Или вставьте JSON сюда (также сюда выводится экспорт, если скачивание недоступно)"></textarea><button class="btn alt" data-a="impt">Импортировать из текста</button></div><div class="mu" style="text-align:center;margin-bottom:12px">Версия ${APP_VERSION}</div>`)}
S.pal=S.pal||[...new Set(ordered().map(c=>c.color))];
const addPal=c=>{if(!S.pal.includes(c))S.pal.push(c);S.pal=S.pal.slice(-30)};
const palRow=id=>`<div class="chips" style="margin:0 0 8px">${S.pal.map(c=>`<button class="sw" data-a="sw" data-id="${c}" data-t="${id}" style="background:${c}"></button>`).join('')}</div>`;
/* ---------- график: месяц / неделя / день ---------- */
const HZ=[24,40,80,160,320],SN=[30,15,5,5,1];let gv='month',gd=ymd(Date.now()),gz=1,sel=null;
const fm=m=>String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const tmin=s=>{const[h,m]=s.split(':');return +h*60+ +m};
const txc=c=>{const n=parseInt(c.slice(1),16);return((n>>16)*299+((n>>8)&255)*587+(n&255)*114)/1000>150?'#14202e':'#fff'};
function dayBlocks(d){const ds=new Date(d+'T00:00').getTime(),de=ds+864e5,m=t=>Math.round((t-ds)/6e4);
  const p=items(d).filter(x=>x.type=='fixed'&&x.time).map(x=>{const s=tmin(x.time);return{id:x.id,s,e:Math.min(1440,s+(x.dur||30)),cat:x.cat,t:x.title}});
  const f=S.entries.concat(S.run?[{id:'run',cat:S.run.cat,start:S.run.start,end:Date.now()}]:[]).filter(e=>e.end>ds&&e.start<de).map(e=>({id:e.id,s:Math.max(0,m(e.start)),e:Math.min(1440,m(e.end)),cat:e.cat,t:e.note||''}));
  return{p:p.filter(x=>inCat(x.cat,fcat)),f:f.filter(x=>inCat(x.cat,fcat))}}
const mini=d=>{const b=dayBlocks(d),col=(l,c)=>`<div class="mh ${c}">${l.map(x=>`<i style="top:${x.s/14.4}%;height:${(x.e-x.s)/14.4}%;background:${cat(x.cat).color}"></i>`).join('')}</div>`;return `<div class="mini">${col(b.p,'pl')}${col(b.f,'fa')}</div>`};
const blk=(x,k,H)=>{const c=cat(x.cat),h=(x.e-x.s)/60*H;return `<div class="bl ${sel&&sel.blk&&sel.blk.id==x.id?'sl':''}" data-a="blk" data-k="${k}" data-id="${x.id}" style="top:${x.s/60*H}px;height:${Math.max(h,3)}px;background:${c.color};color:${txc(c.color)};opacity:${k=='p'?.8:1}">${h>=14?esc(x.t||c.name)+(h>=30?'<br><small>'+fm(x.s)+'–'+fm(x.e)+'</small>':''):''}</div>`};
const selOv=(k,H)=>sel&&!sel.blk&&sel.k==k&&sel.d==gd?`<div class="sg" style="top:${sel.s/60*H}px;height:${sel.e==null?2:(sel.e-sel.s)/60*H}px"></div>`:'';
function vDay(){const H=HZ[gz],st=SN[gz],b=dayBlocks(gd),T=H*24,n=new Date(),now=gd==ymd(n)?`<div class="now" style="top:${(n.getHours()*60+n.getMinutes())/60*H}px"></div>`:'';
  const g=`background-image:linear-gradient(to bottom,var(--bd) 1px,transparent 1px)${H>=80?',linear-gradient(to bottom,color-mix(in srgb,var(--bd) 45%,transparent) 1px,transparent 1px)':''};background-size:100% ${H}px${H>=80?',100% '+H/4+'px':''}`;
  const ls=H>=160?15:H>=80?30:60;let lb='';for(let m=0;m<1440;m+=ls)lb+=`<span style="top:${m/60*H}px">${fm(m)}</span>`;
  const fl=items(gd).filter(p=>p.type=='flex'&&inCat(p.cat,fcat));
  return `<div class="row" style="align-items:center;margin-bottom:4px"><span class="mu" style="flex:3">Масштаб ${H} px/ч, шаг ${st} мин. Нажмите на начало, затем на конец интервала.</span><button class="chip" data-a="gz" data-id="-1">−</button><button class="chip" data-a="gz" data-id="1">+</button></div>
  <div class="dh"><span style="flex:none;width:40px"></span><span>План</span><span>Факт</span></div>
  <div class="dg"><div class="hl" style="height:${T}px">${lb}</div>${['p','f'].map(k=>`<div class="dc" data-a="col" data-k="${k}" style="height:${T}px;${g}">${b[k].map(x=>blk(x,k,H)).join('')}${selOv(k,H)}${now}</div>`).join('')}</div>`
  +(fl.length?`<div class="card" style="margin-top:10px"><div class="lbl">Без точного времени</div>${fl.map(p=>`<div class="log"><span>${esc(cat(p.cat).emoji)} ${esc(p.title)}</span><span class="mu">${dur(planDone(p.id))} из ${dur(p.dur*6e4)}</span></div>`).join('')}</div>`:'')+(sel?'<div style="height:340px"></div>':'')}
function vGraph(){const V=[['month','Месяц'],['week','Неделя'],['day','День']],q=new Date(gd+'T12:00'),mon=addD(gd,-((q.getDay()+6)%7)),f=d=>d.split('-').reverse().slice(0,2).join('.'),today=ymd(Date.now());
  const lab=gv=='month'?q.toLocaleDateString('ru',{month:'long',year:'numeric'}):gv=='week'?f(mon)+' – '+f(addD(mon,6)):q.toLocaleDateString('ru',{weekday:'long',day:'numeric',month:'long'});
  let h=`<h1>График</h1><div class="seg">${V.map(v=>`<button class="chip ${gv==v[0]?'on':''}" data-a="gv" data-id="${v[0]}">${v[1]}</button>`).join('')}<button class="chip" data-a="gtoday">Сегодня</button></div>
  <div class="row" style="align-items:center;margin-bottom:8px"><button class="chip" data-a="gnav" data-id="-1" style="flex:0 0 48px">‹</button><div style="text-align:center;flex:3;font-weight:700">${lab}</div><button class="chip" data-a="gnav" data-id="1" style="flex:0 0 48px">›</button></div>
  ${fbar()}<div class="lgd">${ordered().filter(c=>inCat(c.id,fcat)).map(c=>`<span><i style="background:${c.color}"></i>${esc(cname(c))}</span>`).join('')}</div>`;
  if(gv!='day')h+='<div class="mu" style="margin-bottom:8px">В каждом дне слева план (бледнее), справа факт. Нажмите на день, чтобы открыть его.</div>';
  if(gv=='month'){const y=q.getFullYear(),m=q.getMonth(),first=(new Date(y,m,1).getDay()+6)%7,n=new Date(y,m+1,0).getDate();
    h+=`<div class="mg">${WD.slice(1).concat(WD[0]).map(w=>`<div class="wh">${w}</div>`).join('')}${'<div></div>'.repeat(first)}${Array.from({length:n},(_,i)=>{const d=ymd(new Date(y,m,i+1));return `<div class="mc ${d==today?'td':''}" data-a="gday" data-id="${d}">${mini(d)}<span class="dn">${i+1}</span></div>`}).join('')}</div>`}
  else if(gv=='week')h+=`<div class="wg"><div class="gut">${[0,6,12,18,24].map(x=>`<span style="top:${x/24*100}%">${x}</span>`).join('')}</div>${[0,1,2,3,4,5,6].map(i=>{const d=addD(mon,i);return `<div><button class="wh" style="width:100%;height:36px" data-a="gday" data-id="${d}">${WD[(i+1)%7]}<b>${+d.slice(8)}</b></button><div class="wm ${d==today?'td':''}" data-a="gday" data-id="${d}">${mini(d)}</div></div>`}).join('')}</div>`;
  else h+=vDay();
  return h}
function sheet(){if(!sel||tab!='graph'||gv!='day')return'';const c=cat(sel.cat),hd=(sel.k=='p'?'План':'Факт')+' · '+sel.d.split('-').reverse().slice(0,2).join('.');
  if(sel.edit){const rec=sel.k=='p'&&String(sel.blk.id).startsWith('r:');return `<div class="sheet"><div class="top"><b>Изменить: ${hd}</b><span class="mu">${sel.e>sel.s?dur((sel.e-sel.s)*6e4):''}</span></div>
  <div class="row" style="margin-top:6px"><input type="time" id="gs" value="${fm(sel.s)}"><input type="time" id="ge" value="${fm(Math.min(sel.e,1439))}"></div>
  <input class="qg" placeholder="🔍 Поиск категории" autocomplete="off" style="margin-bottom:4px"><div class="chips" id="gchips" style="flex-wrap:nowrap;overflow-x:auto;margin-bottom:8px">${gchips('')}</div>
  <input id="gt" placeholder="Подпись (необязательно)" value="${esc(sel.title||'')}" style="margin-bottom:6px">
  ${rec?'<div class="mu" style="margin-bottom:6px">Это повторяющаяся задача: можно изменить только этот день или все её повторы.</div><div class="row"><button class="btn" data-a="gesave" data-id="one" style="margin:0">Только этот день</button><button class="btn alt" data-a="gesave" data-id="all" style="margin:0">Все повторы</button></div>':'<button class="btn" data-a="gesave" style="margin:0 0 6px">Сохранить</button>'}
  <button class="btn alt" data-a="gedit" style="margin:6px 0 0">Отмена правки</button></div>`}
  if(sel.blk)return `<div class="sheet"><div class="top"><b>${hd}</b><span>${fm(sel.s)}–${fm(sel.e)} · ${dur((sel.e-sel.s)*6e4)}</span></div><div style="margin:4px 0 8px">${esc(c.emoji)} ${esc(cname(c))}</div><div class="row">${sel.k=='p'?'<button class="btn alt" data-a="gtofact" style="margin:0">Выполнено</button>':''}${sel.blk.id=='run'?'':'<button class="btn alt" data-a="gedit" style="margin:0">✎ Изменить</button>'}<button class="btn alt" data-a="gdel" style="margin:0">Удалить</button><button class="btn" data-a="gcancel" style="margin:0">Закрыть</button></div></div>`;
  return `<div class="sheet"><div class="top"><b>${hd}</b><span class="mu">${sel.e==null?'нажмите на конец интервала':dur((sel.e-sel.s)*6e4)}</span></div>
  <div class="row" style="margin-top:6px"><input type="time" id="gs" value="${fm(sel.s)}"><input type="time" id="ge" value="${sel.e==null?'':fm(Math.min(sel.e,1439))}"></div>
  <input class="qg" placeholder="🔍 Поиск категории" autocomplete="off" style="margin-bottom:4px"><div class="chips" id="gchips" style="flex-wrap:nowrap;overflow-x:auto;margin-bottom:8px">${gchips('')}</div>
  <input id="gt" placeholder="Подпись (необязательно)" value="${esc(sel.title)}" style="margin-bottom:6px">
  <div class="row"><button class="btn" data-a="gadd" style="margin:0">${sel.k=='p'?'В план':'Записать факт'}</button><button class="btn alt" data-a="gcancel" style="margin:0">Отмена</button></div></div>`}
function colTap(el,k,y){const H=HZ[gz],st=SN[gz],m=Math.max(0,Math.min(1440,Math.round((y-el.getBoundingClientRect().top)/H*60/st)*st));
  if(sel&&!sel.blk&&sel.k==k&&sel.d==gd&&sel.e==null){let s=sel.s,en=m;if(en<s)[s,en]=[en,s];if(en==s)en=Math.min(1440,s+st);sel.s=s;sel.e=en}
  else sel={k,d:gd,s:Math.min(m,1440-st),e:null,cat:(sel&&sel.cat)||selCat,title:''}}
const HELP={
 track:['Трекер','Здесь вы включаете таймер на текущее дело и добавляете время вручную.',['Выберите категорию (есть поиск) и нажмите «Начать». Таймер считает от момента старта, поэтому идёт, даже если закрыть вкладку или обновить приложение.','Можно привязать запись к пункту сегодняшнего плана: так в плане видно, сколько уже сделано.','Забыли включить? Добавьте прошедшие минуты вручную.','Список «Сегодня записано» можно править (✎) или удалять (✕).']],
 plan:['План','Планируйте дела на любые дни вперёд: в точное время или с нужной длительностью.',['«В точное время» — дело с началом в заданный час. «Сколько нужно времени» — дело без привязки к часу, но с нужной длительностью.','Повторяющиеся задачи: каждый день, по будням или раз в неделю. Их список ниже, их можно изменять и удалять.','Кнопка «Начать» у пункта запускает таймер с привязкой к плану. Полоска показывает, сколько уже выполнено.','«Пропустить день» убирает повторяющуюся задачу только на этот день.']],
 graph:['График','Календарь с наглядным сравнением плана и факта по времени суток.',['Режимы: месяц, неделя и день. В дневном виде слева план, справа факт, по часам.','В дневном виде нажимайте на колонку плана или факта, чтобы выбрать промежуток, затем укажите категорию и время: пункт попадёт в план или запишется как факт.','Нажатие на блок открывает действия: «Выполнено», «✎ Изменить» (время, категория, подпись) и «Удалить». У повторяющейся задачи можно изменить только этот день или все повторы.','Дела без точного времени показаны отдельным списком под графиком. Есть фильтр по категориям.']],
 stats:['Итоги','Статистика: сколько времени и на что ушло за выбранный период.',['Периоды: день, неделя, месяц, год и всё время. Стрелки ‹ › листают периоды.','Столбики — по дням (в годе и «всём» — по месяцам). Нажмите на столбик, чтобы открыть итоги этого дня или месяца.','Переключатель над графиком: сегменты в порядке времени суток или по затраченному времени (как в списке ниже).','Фильтр по категории, объединение подкатегорий в родительские и блок «План и факт» помогают разбирать данные.']],
 cats:['Категории','Ваши категории трат времени: создание, порядок, цвета и подкатегории.',['Добавляйте категории с эмодзи и цветом (палитра, сохранённые цвета или код вроде #2b59ff / 43,89,255).','Подкатегория создаётся выбором родительской категории. Стрелки ↑↓ меняют порядок.','✎ открывает правку, повторное нажатие ✎ закрывает её. При удалении можно перенести записи и планы в другую категорию.','Если категория потерялась, а данные остались, сверху появится карточка восстановления.']],
 data:['Настройки','Оформление, резервные копии, синхронизация и перенос данных.',['Нажмите на пункт списка, чтобы открыть раздел, а стрелка ← возвращает назад. Повторное нажатие на «Настройки» внизу тоже возвращает к списку.','«Оформление и интерфейс»: тема (светлая, тёмная или своя схема цветов), порядок разделов внизу и масштаб приложения.','«Данные и синхронизация»: синхронизация через Google Диск между устройствами, резервные копии за последние 7 дней, экспорт и импорт.','Экспорт и импорт (JSON или CSV) сохраняют всё: категории, планы, повторы, оформление и записи.','Порядок разделов и масштаб действуют только на этом устройстве.']]};
let helpOn=(()=>{try{return localStorage.getItem('thelp')!='0'}catch(e){return true}})(),helpOpen={};
const helpCard=()=>`<div class="card"><div class="lbl">Подсказки</div><div class="mu" style="margin-bottom:8px">Кнопка «?» рядом с названием раздела кратко рассказывает, для чего он и что в нём можно делать.</div><div class="seg"><button class="chip ${helpOn?'on':''}" data-a="helpset" data-id="1">Показывать</button><button class="chip ${!helpOn?'on':''}" data-a="helpset" data-id="0">Скрыть</button></div></div>`;
const withHelp=html=>{if(!helpOn||!HELP[tab])return html;const H=HELP[tab],o=helpOpen[tab];
  return html.replace(/<h1>([^<]*)<\/h1>/,(m,t)=>`<h1>${t}<button class="qb ${o?'on':''}" data-a="help" aria-label="Подсказка о разделе" aria-expanded="${!!o}">?</button></h1>${o?`<div class="card hlp"><b>${H[0]}.</b> ${H[1]}<ul>${H[2].map(x=>`<li>${x}</li>`).join('')}</ul></div>`:''}`)};
function render(){$('#app').innerHTML=withHelp({track:vTrack,graph:vGraph,plan:vPlan,stats:vStats,cats:vCats,data:vData}[tab]())+(tab=='graph'?sheet():'');
  $('#nav').innerHTML=UI.nav.map(k=>[k,NAVS[k][0],NAVS[k][1]]).map(t=>`<button class="${tab==t[0]?'on':''}" data-a="tab" data-id="${t[0]}"><b>${t[1]}</b><span>${t[2]}</span></button>`).join('')}
/* ---------- действия ---------- */
function stop(){if(!S.run)return;const e={id:uid(),cat:S.run.cat,start:S.run.start,end:Date.now(),plan:S.run.plan};S.entries.push(e);S.run=null;touch(shard(e.start));touch('meta')}
async function out(name,text){const io=$('#io');let ok=false;try{const d=await claude.use('downloads');if(d){await d.save({filename:name,data:text});ok=true}}catch(e){}
  if(!ok){try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);ok=true}catch(e){}}
  if(io){io.value=text;if(!ok)io.select()}}
function doImport(txt){if(typeof txt!='string'||txt.length>50e6){alert('Файл слишком большой');return}let x;try{x=JSON.parse(txt)}catch(e){alert('Не удалось прочитать JSON');return}
  if(!x||!Array.isArray(x.entries)||!Array.isArray(x.cats)){alert('Это не файл экспорта тайм-трекера');return}
  const th=x.theme?cleanTheme(x.theme):null;x=cleanState(x);x.theme=th;
  const rep=confirm('В файле: категорий '+x.cats.length+', повторяющихся задач '+(x.rec||[]).length+', планов '+(x.plans||[]).length+', записей '+x.entries.length+'.\n\nОК — заменить категории, планы и повторы данными из файла (записи объединятся).\nОтмена — только добавить то, чего у вас ещё нет.');
  const un=(a,b)=>{const m=new Set(a.map(i=>i.id));return a.concat((b||[]).filter(i=>i&&i.id&&!m.has(i.id)))};
  if(rep){S.cats=x.cats;S.plans=x.plans||[];S.rec=x.rec||[];S.skip=x.skip||[]}
  else{S.cats=un(S.cats,x.cats);S.plans=un(S.plans,x.plans);S.rec=un(S.rec,x.rec);S.skip=[...new Set(S.skip.concat(x.skip||[]))]}
  if(x.theme){const t=x.theme;if(rep){TH.mode=t.mode;TH.c=t.c;TH.presets=t.presets||[]}else{const n=new Set(TH.presets.map(q=>q.name));TH.presets=TH.presets.concat((t.presets||[]).filter(q=>q&&q.name&&!n.has(q.name)))}saveTheme();applyTheme()}
  S.pal=[...new Set((S.pal||[]).concat(x.pal||[],ordered().map(c=>c.color)))].slice(-30);S.entries=un(S.entries,x.entries);
  if(!S.cats.find(c=>c.id==selCat))selCat=S.cats[0]&&S.cats[0].id;
  Object.assign(S,cleanState(S),{upd:S.upd});touch('meta');S.entries.forEach(e=>touch(shard(e.start)));save();render();alert('Импорт выполнен')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id;
  if(a=='tab'){if(id=='data'&&tab=='data')sset='';tab=id}else if(a=='sel')selCat=id;
  else if(a=='start'){if(!selCat)return;S.run={cat:selCat,start:Date.now(),plan:selPlan||''};touch('meta')}
  else if(a=='stop')stop();
  else if(a=='manual'){const m=+$('#mm').value;if(!m||!selCat)return;const n=Date.now(),en={id:uid(),cat:selCat,start:n-m*6e4,end:n,plan:selPlan||''};S.entries.push(en);touch(shard(en.start))}
  else if(a=='edel'){const en=S.entries.find(x=>x.id==id);S.entries=S.entries.filter(x=>x.id!=id);if(en)touch(shard(en.start))}
  else if(a=='pshift')planDate=addD(planDate,+id);else if(a=='pday')planDate=id;
  else if(a=='ptype'){draft=$('#pt').value;selCat=$('#pc').value;ptype=id}
  else if(a=='padd'){const t=$('#pt').value.trim(),d=+$('#pdur').value||0,tm=ptype=='fixed'?$('#ptime').value:'',rp=$('#prep').value;
    if(!t||(ptype=='fixed'&&!tm)||(ptype=='flex'&&!d)){alert(ptype=='fixed'?'Укажите название и время':'Укажите название и сколько минут нужно');return}
    selCat=$('#pc').value;const base={id:uid(),title:t,cat:selCat,type:ptype,time:tm,dur:d};draft='';
    if(rp=='once')S.plans.push({...base,date:planDate});else{const n=Math.round(+($('#pn')||{}).value)||2;if(rp=='every'&&(n<1||n>365)){alert('Укажите число дней от 1 до 365');return}S.rec.push({...base,mode:rp,wd:new Date(planDate+'T12:00').getDay(),n:Math.min(365,Math.max(1,n)),from:planDate})}touch('meta')}
  else if(a=='pdel'){if(id.startsWith('r:'))S.skip.push(id);else S.plans=S.plans.filter(x=>x.id!=id);touch('meta')}
  else if(a=='grp')grp=!grp;
  else if(a=='bres'){if(!RDATE.test(id))return;const b=ld('ttbak')||{};if(!b[id]||!confirm('Заменить текущие данные копией от '+id.split('-').reverse().join('.')+'? Текущее состояние будет потеряно (сначала сделайте экспорт, если не уверены).'))return;
    try{const n=cleanState(JSON.parse(b[id].s));Object.assign(S,n);S.upd={};fresh=false;touch('meta');S.entries.forEach(e=>touch(shard(e.start)));selCat=S.cats[0]&&S.cats[0].id}catch(e){alert('Копия повреждена');return}}
  else if(a=='orec'){const nm=$('#on_'+id).value.trim();if(!nm){alert('Введите название категории');return}const col=parseC($('#oc_'+id).value)||'#8d99ab';S.cats.push({id,name:nm,emoji:'🔹',color:col,parent:''});addPal(col);touch('meta')}
  else if(a=='cup'||a=='cdn'){const c=S.cats.find(x=>x.id==id),sib=c.parent&&S.cats.some(x=>x.id==c.parent)?kids(c.parent):roots(),o=sib[sib.indexOf(c)+(a=='cup'?-1:1)];if(o){const x=S.cats.indexOf(c),y=S.cats.indexOf(o);[S.cats[x],S.cats[y]]=[S.cats[y],S.cats[x]];touch('meta')}}
  else if(a=='thm'){TH.mode=id;saveTheme();applyTheme()}
  else if(a=='thu'){TH.c={...TH.presets[+id].c};TH.mode='custom';saveTheme();applyTheme()}
  else if(a=='thdel'){if(!confirm('Удалить схему «'+TH.presets[+id].name+'»?'))return;TH.presets.splice(+id,1);saveTheme()}
  else if(a=='thsave'){const n=$('#thn').value.trim();if(!n){alert('Введите название схемы');return}const i=TH.presets.findIndex(q=>q.name==n);const q={name:n,c:{...TH.c}};if(i>=0)TH.presets[i]=q;else TH.presets.push(q);saveTheme()}
  else if(a=='thp'){TH.c={...PRESETS[+id][1]};TH.mode='custom';saveTheme();applyTheme()}
  else if(a=='eedit')editEnt=id;else if(a=='ecancel')editEnt=null;
  else if(a=='esave'){const en=S.entries.find(x=>x.id==id);if(!en)return;const ds=dayStart(en.start),s1=$('#es1').value,s2=$('#es2').value;if(!s1||!s2){alert('Укажите время начала и конца');return}const t1=ds+tmin(s1)*6e4,t2=ds+tmin(s2)*6e4;if(t2<=t1){alert('Конец должен быть позже начала');return}en.start=t1;en.end=t2;en.cat=$('#et').value;en.note=$('#en').value.trim();editEnt=null;touch(shard(en.start))}
  else if(a=='pedit')editPlan=id;else if(a=='pcancel')editPlan=null;
  else if(a=='psave'){const x=S.plans.find(r=>r.id==id);if(!x)return;const t=$('#ept').value.trim(),ty=$('#epy').value,tm=$('#ept2').value,d=+$('#epd').value||0,dt=$('#epdt').value;
    if(!t||!dt||(ty=='fixed'&&!tm)||(ty=='flex'&&!d)){alert(ty=='fixed'?'Укажите название, дату и время':'Укажите название, дату и сколько минут нужно');return}
    Object.assign(x,{title:t,cat:$('#epc').value,type:ty,time:ty=='fixed'?tm:'',dur:d,date:dt});planDate=dt;editPlan=null;touch('meta')}
  else if(a=='redit'){editRec=id;tab='plan'}else if(a=='rcancel')editRec=null;
  else if(a=='rsave'){const x=S.rec.find(r=>r.id==id),t=$('#rt').value.trim(),ty=$('#rtype').value,tm=$('#rtime').value,d=+$('#rdur').value||0;
    if(!t||(ty=='fixed'&&!tm)||(ty=='flex'&&!d)){alert(ty=='fixed'?'Укажите название и время':'Укажите название и сколько минут нужно');return}
    Object.assign(x,{title:t,cat:$('#rc').value,type:ty,time:ty=='fixed'?tm:'',dur:d,mode:$('#rmode').value,wd:+$('#rwd').value,n:Math.min(365,Math.max(1,Math.round(+$('#rn').value)||2)),from:$('#rfrom').value||x.from});editRec=null;touch('meta')}
  else if(a=='rdel'){if(!confirm('Удалить повторяющуюся задачу из всех дней?'))return;S.rec=S.rec.filter(x=>x.id!=id);touch('meta')}
  else if(a=='pstart'){const p=items(planDate).find(x=>x.id==id);if(!p)return;stop();S.run={cat:p.cat,start:Date.now(),plan:p.id};selCat=p.cat;selPlan=p.id;tab='track';touch('meta')}
  else if(a=='sord'){sord=id=='chrono'?'chrono':'time';try{localStorage.setItem('tsord',sord)}catch(e){}}
  else if(a=='gok'){const n=new Date();if(id.length>7){per='day';off=Math.round((new Date(id+'T12:00')-new Date(n.getFullYear(),n.getMonth(),n.getDate(),12))/864e5)}else{per='month';off=(+id.slice(0,4)-n.getFullYear())*12+(+id.slice(5,7)-1-n.getMonth())}scrollTo(0,0)}
  else if(a=='sset')sset=SSEC[id]?id:'';
  else if(a=='nmv'){const i=+id,d=+b.dataset.d,j=i+d;if(j>=0&&j<UI.nav.length){[UI.nav[i],UI.nav[j]]=[UI.nav[j],UI.nav[i]];saveUI()}}
  else if(a=='nreset'){UI.nav=NAVDEF.slice();saveUI()}
  else if(a=='zoom'){UI=cleanUI({...UI,zoom:+id});saveUI();applyUI()}
  else if(a=='help')helpOpen[tab]=!helpOpen[tab];
  else if(a=='helpset'){helpOn=id=='1';try{localStorage.setItem('thelp',helpOn?'1':'0')}catch(e){}}
  else if(a=='per'){per=id;off=0}else if(a=='shift')off+=+id;
  else if(a=='cadd'){const n=$('#cn').value.trim();if(!n)return;const col=getC('cc');if(!col){alert('Неверный цвет. Пример: #2b59ff или 43,89,255');return}S.cats.push({id:uid(),name:n,emoji:clipEmoji($('#ce').value)||'🔹',color:col,parent:$('#cp0').value||''});addPal(col);if(!selCat)selCat=S.cats[0].id;touch('meta')}
  else if(a=='cedit')editCat=id;else if(a=='ccancel')editCat=null;
  else if(a=='csave'){const n=$('#cn2').value.trim();if(!n)return;const col=getC('cc2');if(!col){alert('Неверный цвет. Пример: #2b59ff или 43,89,255');return}const c=S.cats.find(x=>x.id==id);c.name=n;c.emoji=clipEmoji($('#ce2').value)||'🔹';c.color=col;const pe=$('#cp2');if(pe)c.parent=pe.value||'';addPal(col);editCat=null;touch('meta')}
  else if(a=='cdel'){const to=$('#cm').value;if(!confirm(to?'Удалить категорию и перенести её записи и планы?':'Удалить категорию? Записи останутся без категории.'))return;
    if(to){S.entries.forEach(e=>{if(e.cat==id){e.cat=to;touch(shard(e.start))}});S.plans.forEach(p=>{if(p.cat==id)p.cat=to});S.rec.forEach(p=>{if(p.cat==id)p.cat=to});if(S.run&&S.run.cat==id)S.run.cat=to}
    S.cats.forEach(k=>{if(k.parent==id)k.parent=''});S.cats=S.cats.filter(x=>x.id!=id);if(selCat==id)selCat=to||(S.cats[0]&&S.cats[0].id);editCat=null;touch('meta')}
  else if(a=='sw'){$('#'+b.dataset.t).value=id;const cx=$('#'+b.dataset.t+'x');if(cx){cx.value=id;cx.style.borderColor=''}return}
  else if(a=='gv'){gv=id;sel=null}else if(a=='gtoday'){gd=ymd(Date.now());sel=null}
  else if(a=='gnav'){const n=+id;if(gv=='month'){const q=new Date(gd+'T12:00');gd=ymd(new Date(q.getFullYear(),q.getMonth()+n,1))}else gd=addD(gd,gv=='week'?7*n:n);sel=null}
  else if(a=='gday'){gd=id;gv='day';sel=null}
  else if(a=='gz')gz=Math.max(0,Math.min(4,gz+ +id));
  else if(a=='col')colTap(b,b.dataset.k,e.clientY);
  else if(a=='blk'){const k=b.dataset.k;if(sel&&!sel.blk&&sel.e==null&&sel.k==k&&sel.d==gd)colTap(b.parentElement,k,e.clientY);else{if(id=='run')return;const x=dayBlocks(gd)[k].find(y=>y.id==id);if(!x)return;sel={k,d:gd,s:x.s,e:x.e,cat:x.cat,blk:{id,k}}}}
  else if(a=='gcat')sel.cat=id;else if(a=='gcancel')sel=null;
  else if(a=='gadd'){if(!sel||sel.e==null||sel.e<=sel.s||!sel.cat){alert('Укажите начало и конец интервала');return}const ds=new Date(sel.d+'T00:00').getTime(),c=cat(sel.cat);
    if(sel.k=='p'){S.plans.push({id:uid(),date:sel.d,title:sel.title||c.name,cat:sel.cat,type:'fixed',time:fm(sel.s),dur:sel.e-sel.s});touch('meta')}
    else{const en={id:uid(),cat:sel.cat,start:ds+sel.s*6e4,end:ds+sel.e*6e4,plan:'',note:sel.title};S.entries.push(en);touch(shard(en.start))}
    selCat=sel.cat;sel=null}
  else if(a=='gedit'){if(!sel||!sel.blk)return;if(sel.edit){const b0=sel.orig;sel={...sel,...b0,edit:false}}else{const bl=dayBlocks(sel.d)[sel.k].find(y=>y.id==sel.blk.id);sel.orig={s:sel.s,e:sel.e,cat:sel.cat,title:sel.title};sel.title=bl?bl.t:'';sel.orig.title=sel.title;sel.edit=true}}
  else if(a=='gesave'){if(!sel||!sel.blk||!sel.edit)return;if(!(sel.e>sel.s)||!sel.cat){alert('Конец должен быть позже начала');return}
    const ds=new Date(sel.d+'T00:00').getTime(),de=ds+864e5,i=sel.blk.id,c=cat(sel.cat),t=(sel.title||'').trim().slice(0,200);
    if(sel.k=='f'){const en=S.entries.find(x=>x.id==i);if(!en)return;const old=shard(en.start);
      let st=ds+sel.s*6e4,fin=ds+sel.e*6e4;if(en.start<ds&&sel.s==sel.orig.s)st=en.start;if(en.end>de&&sel.e==sel.orig.e)fin=en.end;
      if(sel.e==1439&&sel.orig.e==1440&&en.end>=de-6e4)fin=en.end;
      en.start=st;en.end=fin;en.cat=sel.cat;en.note=t;touch(old);touch(shard(en.start))}
    else if(String(i).startsWith('r:')){const rid=String(i).split(':')[1],r=S.rec.find(x=>x.id==rid);
      if(id=='all'&&r){Object.assign(r,{type:'fixed',time:fm(sel.s),dur:sel.e-sel.s,cat:sel.cat,title:t||r.title})}
      else{if(!S.skip.includes(i))S.skip.push(i);S.plans.push({id:uid(),date:sel.d,title:t||(r?r.title:c.name),cat:sel.cat,type:'fixed',time:fm(sel.s),dur:sel.e-sel.s})}touch('meta')}
    else{const pl=S.plans.find(x=>x.id==i);if(!pl)return;Object.assign(pl,{type:'fixed',time:fm(sel.s),dur:sel.e-sel.s,cat:sel.cat,title:t||pl.title});touch('meta')}
    selCat=sel.cat;sel=null}
  else if(a=='gtofact'){const ds=new Date(sel.d+'T00:00').getTime(),en={id:uid(),cat:sel.cat,start:ds+sel.s*6e4,end:ds+sel.e*6e4,plan:sel.blk.id,note:''};S.entries.push(en);touch(shard(en.start));sel=null}
  else if(a=='gdel'){const i=sel.blk.id;if(sel.blk.k=='p'){if(String(i).startsWith('r:'))S.skip.push(i);else S.plans=S.plans.filter(x=>x.id!=i);touch('meta')}else{const en=S.entries.find(x=>x.id==i);S.entries=S.entries.filter(x=>x.id!=i);if(en)touch(shard(en.start))}sel=null}
  else if(a=='syncnow'){if(REMOTE)pull();else initSync();return}
  else if(a=='dsignin'){driveConnect();return}
  else if(a=='dsignout'){driveDisconnect();return}
  else if(a=='expj'){out('time-tracker-'+ymd(Date.now())+'.json',JSON.stringify({v:4,cats:S.cats,plans:S.plans,rec:S.rec,skip:S.skip,pal:S.pal,theme:{mode:TH.mode,c:TH.c,presets:TH.presets},entries:S.entries}));return}
  else if(a=='expc'){const r=S.entries.slice().sort((x,y)=>x.start-y.start).map(x=>[ymd(x.start),hm(x.start),hm(x.end),Math.round((x.end-x.start)/6e4),'"'+cat(x.cat).name.replace(/^([=+\-@\t\r])/,"'$1").replace(/"/g,'""')+'"'].join(';'));out('time-tracker-'+ymd(Date.now())+'.csv','\ufeffДата;Начало;Конец;Минуты;Категория\n'+r.join('\n'));return}
  else if(a=='impt'){doImport($('#io').value);return}
  save();render()});
document.addEventListener('change',e=>{const t=e.target;
  if(t.id=='sp'){selPlan=t.value;const p=items(ymd(Date.now())).find(x=>x.id==selPlan);if(p)selCat=p.cat;render()}
  if(t.id=='pd'&&t.value){planDate=t.value;render()}
  if(t.id=='fi'&&t.files[0]){if(t.files[0].size>50e6){alert('Файл слишком большой');return}const r=new FileReader();r.onload=()=>doImport(r.result);r.readAsText(t.files[0])}});
document.addEventListener('change',e=>{const t=e.target;if(sel&&(!sel.blk||sel.edit)&&(t.id=='gs'||t.id=='ge')&&t.value){const m=tmin(t.value);if(t.id=='gs')sel.s=m;else sel.e=m;render()}});
document.addEventListener('input',e=>{if(sel&&e.target.id=='gt')sel.title=e.target.value});
document.addEventListener('input',e=>{const t=e.target;
  if(t.id=='cq'){catQ=t.value;$('#clist').innerHTML=catList()}
  if(t.id=='tq'){tq=t.value;$('#tchips').innerHTML=tchips()}
  if(t.id=='cc'||t.id=='cc2'){const x=$('#'+t.id+'x');if(x){x.value=t.value;x.style.borderColor=''}}
  if(t.id=='ccx'||t.id=='cc2x'){const c=parseC(t.value);t.style.borderColor=c?'':'#d4476b';if(c)$('#'+t.id.slice(0,-1)).value=c}});
document.addEventListener('change',e=>{if(e.target.id=='fsel'){fcat=e.target.value;render()}
  const t=e.target,sh=(id,on)=>{const q=$('#'+id);if(q)q.style.display=on?'':'none'};if(t.id=='prep')sh('pnrow',t.value=='every');if(t.id=='rmode'){sh('rnrow',t.value=='every');sh('rwd',t.value=='weekly')}});
document.addEventListener('input',e=>{const t=e.target;
  if(t.classList.contains('qs')){const sl=$('#'+t.dataset.for);sl.innerHTML=CS[t.dataset.for](t.value,sl.value)}
  if(t.classList.contains('qg'))$('#gchips').innerHTML=gchips(t.value);
  if(/^th(ac|bg|tx|mu)$/.test(t.id)){const x=$('#'+t.id+'x');if(x){x.value=t.value;x.style.borderColor=''}TH.c[t.id.slice(2)]=t.value;saveTheme();applyTheme()}
  if(/^th(ac|bg|tx|mu)x$/.test(t.id)){const c=parseC(t.value);t.style.borderColor=c?'':'#d4476b';if(c){const k=t.id.slice(2,4);$('#th'+k).value=c;TH.c[k]=c;saveTheme();applyTheme()}}});
setInterval(()=>{const c=$('#clk');if(c&&S.run)c.textContent=clock(Date.now()-S.run.start)},1000);
window.addEventListener('storage',e=>{try{
  if(e.key==K&&e.newValue){const n=cleanState(JSON.parse(e.newValue));if(!n.upd)n.upd=S.upd;S=n;S.rec=S.rec||[];render()}
  if(e.key=='ttheme'&&e.newValue){TH=cleanTheme(JSON.parse(e.newValue));applyTheme();if(tab=='data')render()}}catch(_){}});
const canAuto=()=>REMOTE&&!needLogin&&Date.now()-AUTHING>15000;
setInterval(()=>{if(canAuto()&&!document.hidden&&!dirty.size)pull()},90000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&canAuto()&&!dirty.size)pull()});
window.addEventListener('online',()=>{if(canAuto())pull()});
save();render();initSync();
