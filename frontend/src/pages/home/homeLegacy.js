/*
 * Ana sayfa (Tasarım 4 v4, "ÜniRota") etkileşimleri.
 * Bu dosya onaylanan tasarımın kodudur, React'e taşınırken olduğu gibi korundu.
 * Sayfa işaretlemesi homeMarkup.html'de; HomePage.tsx önce işaretlemeyi koyar, sonra initHome() çağırır.
 * Örnek modda veriler src/data/ornek/uret.js'den gelir. Dosya/gerçek modda AnaSayfa.tsx önce veritabanı verisini
 * aynı dizilere yerleştirir (gercekVeriyiYerlestir); KAYNAK.gercek true iken metinler "Kaynak: YÖK Atlas" der.
 */
import * as THREE from 'three';
import ILCE from '../../data/geo/ilceler.json';
import { t as _t, isim as _isim, YEREL, DIL, dilDegistir, sayiMetni } from '../../i18n';
import { MAPS } from '../../lib/harita3b.js';
import { BOLUM_GRUPLARI, BOLUM_SVG, bolumGruplari } from '../../lib/bolumler';
import { API_URL } from '../../api/ayarlar';
import { temaKaydet } from '../../tema';
import { ANALIZLER } from '../../data/analizler';
import { GEO, NAME, ILM, SHORT, shortOf, POP, TYPES, PN, UNIS, PROGS, P, ALL, T, hist, rng, km, toRad, KAYNAK } from '../../data/ornek/uret.js';

let basladi = false;

/** Ana sayfayı bir kez kurar. Sayfa React'te gizlenip tekrar gösterildiğinde yeniden kurulmaz. */
export function initHome(){
if(basladi)return;basladi=true;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt=n=>Math.round(n).toLocaleString(YEREL);
// bin cinsinden sayı: 1000 bin ve üstü "1,62 milyon" diye yazılır ("1.620 bin" kafa karıştırıyordu)
const binYaz=v=>v>=1000?_t('{n} milyon',{n:(v/1000).toLocaleString(YEREL,{maximumFractionDigits:2})}):_t('{n} bin',{n:fmt(v)});
const LO=s=>String(s).toLocaleLowerCase('tr-TR').trim();
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pad2=n=>String(n).padStart(2,'0');
document.querySelector('.app').classList.add('js');
// Gerçek modda program verisi YÖK Atlas'tan; dış veriyle çizilen yerler (kira, nüfus, yayın) örnek olarak işaretlenir.
if(KAYNAK.gercek){const cn=$('.cnote');if(cn)cn.textContent=KAYNAK.il?_t('Kaynak: YÖK Atlas, TÜİK, TCMB EVDS, OpenAlex.'):_t('Kaynak: YÖK Atlas. Öğrenci, yayın ve kira sayıları dış veri gelince eklenecek.');
  const eski=_t('Sayfadaki sayılar örnektir.'),yeni=esc(KAYNAK.il?_t('Program verileri YÖK Atlas’tan; nüfus TÜİK, kira TCMB EVDS, yayın OpenAlex.'):_t('Program verileri YÖK Atlas’tan; nüfus, kira ve yayın sayıları şimdilik örnek.'));
  $$('.fgrid p').forEach(p=>{if(p.innerHTML.includes(eski))p.innerHTML=p.innerHTML.split(eski).join(yeni)})}


/* ---------------- sözlük ---------------- */
const TYN={'SAY':'SAY','EA':'EA','SÖZ':'SÖZ','DİL':'DİL','TYT':'TYT'};
const ICON={ok:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',mid:'<path d="M5.5 9h13M5.5 15h13"/>',hard:'<path d="M12 4.5v9"/><path d="M12 18.6v.4"/>'};
const ico=(k,cls)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${cls?` class="${cls}"`:''}>${ICON[k]}</svg>`;
const GROUPS=[{k:'ok',t:_t('Rahat'),d:_t('Büyük ihtimalle girersin.'),h:_t('Rahat girebileceklerin')},{k:'mid',t:_t('Sınırda'),d:_t('Şansın yarı yarıya.'),h:_t('Sınırda olanlar')},{k:'hard',t:_t('Zor'),d:_t('Biraz şans gerekir, yine de dene.'),h:_t('Biraz zor olanlar')}];
function groupOf(tb,R){if(tb>=R*1.12)return 0;if(tb>=R)return 1;if(tb>=R*0.88)return 2;return -1}

/* ---------------- bölümler ---------------- */
// Grupların resimleri ve hangi bölümün hangi gruba girdiği src/lib/bolumler.ts'de (bölüm sayfalarıyla ortak).
const SVG=BOLUM_SVG;
const TUM_ADLAR=[...new Set(PROGS.map(x=>x.n))];
const BOL=BOLUM_GRUPLARI.slice(0,12).map(g=>({k:g.k,t:_t(g.ad),c:g.c,n:TUM_ADLAR.filter(n=>bolumGruplari(n).includes(g.k))}));
BOL.forEach(b=>{const s=new Set(b.n);b.progs=PROGS.filter(x=>s.has(x.n)).sort((a,c)=>a.tb-c.tb);const tc={};b.progs.forEach(x=>tc[x.t]=(tc[x.t]||0)+1);b.ty=Object.keys(tc).sort((a,c)=>tc[c]-tc[a])[0]});
const bsvg=(k,cls)=>`<svg viewBox="0 0 48 48" aria-hidden="true"${cls?` class="${cls}"`:''}>${SVG[k]}</svg>`;

/* ---------------- şehir verileri (örnek): kontenjan, doluluk, kira, genç nüfus ---------------- */
const CITY={};ALL.forEach(pd=>{const p=pd.p,r=rng(p*977+3);const us=UNIS.filter(u=>u.p===p),ps=PROGS.filter(x=>x.p===p);
  const kont=ps.reduce((a,x)=>a+x.k,0),east=Math.max(0,(ILM[p][1]-33)/12);
  const rate=Math.min(.995,Math.max(.62,.97-east*.16-(us.length<2?.05:0)+(r()-.5)*.08));
  const big=Math.max(0,(Math.log10(Math.max(1,kont))-3.3)/1.9);
  const kira=Math.round((7200+big*8000+(POP[p]?Math.sqrt(POP[p])*260:0)+(r()-.4)*2200+([7,48,35,9,59,16,41,34].includes(p)?4200:0))/100)*100;
  // Gerçek modda kontenjan, boş kalan yer ve program sayısı veritabanından (sırası olmayan programlar dahil).
  const G=KAYNAK.gercek,gk=G?pd.kont:kont,gb=G?pd.bos:Math.round(kont*(1-rate));
  CITY[p]={uni:us.length,vakif:us.filter(u=>u.v).length,prog:G?pd.nProg:ps.length,kont:gk,rate:G?(gk?1-gb/gk:1):rate,bos:gb,kira,genc:Math.round(POP[p]||(22+r()*55+us.length*6))}});
// Gerçek il profili varsa: genç nüfus (bin kişi), yıllık kira artışı (%) ve yayın veritabanından.
// 18–24 yaş nüfusu veritabanında yoksa (0) genç nüfus örnek kalır.
const GENC_GERCEK=!!KAYNAK.il&&Object.values(KAYNAK.il).some(g=>g.genc>0);
if(KAYNAK.il)Object.keys(CITY).forEach(p=>{const g=KAYNAK.il[p];if(!g)return;Object.assign(CITY[p],{kira:g.kira,yayin:g.yayin});if(GENC_GERCEK)CITY[p].genc=Math.round(g.genc/1000)});
const LI={
 uni:'<path d="M3.5 9.5L12 4.5l8.5 5"/><path d="M6 10v8M10 10v8M14 10v8M18 10v8M4 19.5h16"/>',
 seat:'<path d="M7 11V6.5A2.5 2.5 0 0 1 9.5 4h5A2.5 2.5 0 0 1 17 6.5V11"/><path d="M4.5 11h15v4h-15zM7 15v5M17 15v5"/>',
 coin:'<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
 empty:'<path d="M7 11V6.5A2.5 2.5 0 0 1 9.5 4h5A2.5 2.5 0 0 1 17 6.5V11" stroke-dasharray="2.5 2.5"/><path d="M4.5 11h15v4h-15z" stroke-dasharray="2.5 2.5"/><path d="M7 15v5M17 15v5"/>',
 home:'<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
 people:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M14.5 14.4c.8-.3 1.6-.4 2.5-.4 2.8 0 5 2 5 5"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
 book:'<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5c-3.5-.5-6.5 0-8.5 1.5z"/><path d="M12 6.5v13"/>',
 dice:'<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="15" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/><circle cx="9" cy="15" r="1.1" fill="currentColor"/>'
};
const li=(k,cls)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${cls?` class="${cls}"`:''}>${LI[k]}</svg>`;
const LENS=[
 {k:'uni',t:_t('Üniversiteler'),q:_t('Hangi şehirde kaç üniversite var?'),ic:'uni',v:p=>CITY[p].uni,u:_t('üniversite'),src:'YÖK Atlas',bld:()=>true},
 {k:'kont',t:_t('Kontenjan'),q:_t('Nerede daha çok yer var?'),ic:'seat',v:p=>CITY[p].kont,u:_t('kişilik yer'),src:'YÖK Atlas'},
 {k:'vakif',t:_t('Vakıf üniversiteleri'),q:_t('Ücretli okullar nerede?'),ic:'coin',v:p=>CITY[p].vakif,u:_t('vakıf üniversitesi'),src:'YÖK Atlas',bld:u=>u.v},
 {k:'bos',t:_t('Boş kalan yerler'),q:_t('Nerede yerler dolmadı?'),ic:'empty',v:p=>CITY[p].bos,u:_t('boş kalan yer'),src:'YÖK Atlas'},
 {k:'kira',t:_t('Ev kirası'),q:_t('Öğrenci evi nerede pahalı?'),ic:'home',v:p=>CITY[p].kira,u:_t('TL, aylık ortalama kira'),src:'TCMB EVDS',hk:'minmax',lab:v=>fmt(v)+' TL'},
 {k:'genc',t:_t('Genç nüfus'),q:_t('18-24 yaş en çok nerede?'),ic:'people',v:p=>CITY[p].genc,u:_t('bin genç (18-24 yaş)'),src:'TÜİK',lab:v=>binYaz(v)},
 {k:'yayin',t:_t('Bilimsel yayın'),q:_t('Araştırma nerede güçlü?'),ic:'book',v:p=>pubOf(p),u:_t('yayın (bir yılda)'),src:'OpenAlex',bld:()=>true}
];
if(KAYNAK.il){Object.assign(LENS.find(l=>l.k==='kira'),{t:_t('Kira artışı'),q:_t('Öğrenci evi nereye pahalılaşıyor?'),u:_t('% yıllık kira artışı (bölge)'),lab:v=>'%'+fmt(Math.round(v))});
  LENS.find(l=>l.k==='yayin').v=p=>CITY[p].yayin||0;}
// Gerçek modda dış veri (kira, genç nüfus, yayın) yoksa ÖRNEK SAYI GÖSTERİLMEZ (merve, 2 Ara): değeri olmayan il
// "veri yok" diye ayrı renkte çizilir. OpenAlex ör. her ili kapsamıyor; il profili hiç yüklenemezse hepsi "veri yok" olur.
if(KAYNAK.gercek){
  const ilde=p=>KAYNAK.il&&KAYNAK.il[p];
  const kur=(k,f)=>{const L=LENS.find(l=>l.k===k);L.v=p=>(ilde(p)?f(p):0)||0;L.eksik=p=>!(L.v(p)>0)};
  kur('kira',p=>CITY[p].kira);kur('yayin',p=>CITY[p].yayin);
  {const L=LENS.find(l=>l.k==='genc');L.v=p=>(GENC_GERCEK&&ilde(p)?CITY[p].genc:0)||0;L.eksik=p=>!(L.v(p)>0)}
}
let PUBC=null;const pubOf=p=>(PUBC||(PUBC=(()=>{const o={};UNIS.forEach(u=>o[u.p]=(o[u.p]||0)+uniInfo(u).pub);return o})()))[p]||0;

/* ---------------- durum ---------------- */
const state={lens:'uni',bolL:null,home:55,rank:85000,type:'SAY',group:0,shown:8,ranked:false};
const curLens=()=>state.lens==='bolum'&&state.bolL?state.bolL:LENS.find(l=>l.k===state.lens);
const valsOf=L=>{const v={};ALL.forEach(p=>{const x=L.v(p.p);if(x>0)v[p.p]=x});return v};
const PD=p=>Math.round(km(ILM[state.home],ILM[p]));
let G=[[],[],[]];
function compute(){const R=state.rank;G=[[],[],[]];PROGS.forEach(x=>{if(x.t!==state.type)return;const g=groupOf(x.tb,R);if(g>=0)G[g].push(x)});G.forEach(a=>a.sort((x,y)=>x.tb-y.tb))}

/* Haritalar (3B ve düz) src/lib/harita3b.js dosyasına taşındı; MAPS oradan geliyor. */


/* Gökyüzü ve açılış sahnesi sahne.js'de: veri beklenmeden AnaSayfa açılınca başlar. */
$('#sNums').textContent=_t('{u} üniversite, {p} program, 81 il.',{u:fmt(T.unis),p:fmt(T.prog)});

/* ---------------- tema ve yazı boyu ---------------- */
const root=document.documentElement;const mq=matchMedia('(prefers-color-scheme: dark)');
const isDark=()=>root.dataset.theme?root.dataset.theme==='dark':mq.matches;
const SUN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>';
const MOON='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
const allMaps=[];const retheme=()=>allMaps.forEach(m=>m&&m.retheme());
function themeUI(){const d=isDark();$('#themeBtn').innerHTML=d?SUN:MOON;$('#themeBtn').setAttribute('aria-label',d?_t('Gün batımı görünümüne geç'):_t('Gece görünümüne geç'))}
{let t=null;try{t=localStorage.getItem('unirota-tema')}catch(e){}if(!t)try{t=sessionStorage.getItem('unirota-tema')}catch(e){}if(t)root.dataset.theme=t}
themeUI();
$('#themeBtn').onclick=()=>{root.dataset.theme=isDark()?'light':'dark';temaKaydet(root.dataset.theme);dispatchEvent(new Event('unirota:tema'))};
mq.addEventListener('change',()=>{if(!root.dataset.theme){themeUI();retheme()}});
// dil düğmesi (eski "A+" yazı büyütme düğmesinin yerinde)
$('#langBtn').onclick=()=>dilDegistir(DIL==='en'?'tr':'en');
let lastY=scrollY;addEventListener('scroll',()=>{const y=scrollY;$('#nav').classList.toggle('away',y>lastY&&y>400);lastY=y},{passive:true});

/* ---------------- büyük harita: yanda özellikler ---------------- */
const lensBtn=(L,on)=>`<button type="button" class="lens${L.k==='bolum'?' lb':''}" data-l="${L.k}" aria-pressed="${on}" title="${esc(L.q)}"><span class="di">${li(L.ic)}</span><b>${esc(L.t)}</b><small>${esc(L.q)}</small>${L.k==='bolum'?`<span class="lx" data-x aria-label="${_t('Bölüm seçimini kaldır')}" role="button" tabindex="0">✕</span>`:''}</button>`;
function renderLenses(){$('#lenses').innerHTML=(state.bolL?lensBtn(state.bolL,state.lens==='bolum'):'')+LENS.map(L=>lensBtn(L,L.k===state.lens)).join('')}
function mapTip(p){const L=curLens(),v=L.v(p),c=CITY[p];return `<b>${esc(NAME[p])}</b>${esc(L.t)}: <strong>${L.eksik&&L.eksik(p)?_t('veri yok'):v>0?(L.lab?L.lab(v):fmt(v)):_t('yok')}</strong><br>${_t('{u} üniversite · {p} program',{u:c.uni,p:fmt(c.prog)})}<br><span class="tk">${_t('Dokun: o şehre yaklaş')}</span>`}
const mainMap=MAPS.create($('#stage'),{ambient:true,label:_t('Türkiye haritası. Seçilen konuya göre şehirler yükseliyor.'),tip:mapTip,onPick:p=>openCity(p),onUni:(id,el)=>openUni(UNIS[id],el),onBack:()=>closeCity(),
  region:(w,h)=>w<600?[6,26,w-6,h-6]:[14,44,w-14,h-14]});allMaps.push(mainMap);
const yokOf=L=>L.eksik?new Set(ALL.map(p=>p.p).filter(p=>L.eksik(p))):null;
function legendHTML(L,vals,yok){const vs=Object.values(vals);if(!vs.length)return `<b>${esc(L.t)}</b><span class="lg-e">${L.eksik?_t('Bu konu için veri yok.'):_t('Bu seçimde program yok.')}</span>`;
  const lo=Math.min(...vs),hi=Math.max(...vs),f=v=>L.lab?L.lab(v):fmt(v);
  return `<b>${esc(L.u.charAt(0).toUpperCase()+L.u.slice(1))}</b><span class="ramp" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="ends"><span>${f(lo)}</span><span>${f(hi)}</span></span>${yok&&yok.size?`<span class="lg-yok"><i aria-hidden="true"></i>${_t('Veri yok: {n} il',{n:yok.size})}</span>`:''}<small>${KAYNAK.gercek?_t('Şehir ne kadar yüksekse o kadar çok. Kaynak: {src}.',{src:L.src}):_t('Şehir ne kadar yüksekse o kadar çok. Kaynak: {src}, örnek veri.',{src:L.src})}</small>`}
function showLens(){const L=curLens();const vals=valsOf(L),yok=yokOf(L);mainMap.setData({vals,yok,hk:L.hk,lab:L.lab,top:5,bld:L.bld||null});$('#legend').innerHTML=legendHTML(L,vals,yok);renderLenses()}
$('#lenses').addEventListener('click',e=>{if(e.target.closest('[data-x]')){clearBol();return}const b=e.target.closest('[data-l]');if(!b)return;state.lens=b.dataset.l;showLens()});
$('#lenses').addEventListener('keydown',e=>{if(e.target.matches('[data-x]')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();clearBol()}});
function clearBol(){state.bolL=null;if(state.lens==='bolum')state.lens='uni';$('#sres').innerHTML='';showLens()}

/* arama: bölüm, üniversite ya da şehir */
const IDX=[].concat(BOL.map((b,i)=>({k:'bol',i,t:b.t,s:_t('Bölüm grubu')})),[...new Set(PROGS.map(x=>x.n))].map(n=>({k:'prog',n,t:_isim(n),a:DIL==='en'?n:'',s:_t('Bölüm')})).sort((a,b)=>a.t.localeCompare(b.t,YEREL)),
  UNIS.map(u=>({k:'uni',u:u.id,t:u.name,a:u.short,s:`${NAME[u.p]} · ${_t(u.tur)}`})),ALL.map(p=>({k:'city',p:p.p,t:p.n,s:_t('Şehir')})));
IDX.forEach(x=>x.l=LO(x.t+' '+(x.a||'')));
const qIn=$('#q'),sugg=$('#sugg');let hits=[],hi=-1;
function find(q){q=LO(q);if(!q)return [];const e=[],a=[],b=[];IDX.forEach(x=>{if(x.l===q)e.push(x);else if(x.l.startsWith(q)||(' '+x.l).includes(' '+q))a.push(x);else if(x.l.includes(q))b.push(x)});return e.concat(a,b).slice(0,7)}
function drawSugg(){if(!hits.length){sugg.hidden=true;qIn.setAttribute('aria-expanded','false');return}
  sugg.innerHTML=hits.map((x,i)=>`<li role="option" id="sg${i}" aria-selected="${i===hi}" data-i="${i}"><span>${esc(x.t)}</span><small>${esc(x.s)}</small></li>`).join('');sugg.hidden=false;qIn.setAttribute('aria-expanded','true');
  if(hi>=0)qIn.setAttribute('aria-activedescendant','sg'+hi);else qIn.removeAttribute('aria-activedescendant')}
qIn.addEventListener('input',()=>{hits=find(qIn.value);hi=-1;drawSugg()});
qIn.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!hits.length)return;e.preventDefault();hi=(hi+(e.key==='ArrowDown'?1:-1)+hits.length)%hits.length;drawSugg()}
  else if(e.key==='Escape'){hits=[];drawSugg()}});
sugg.addEventListener('mousedown',e=>{const li=e.target.closest('[data-i]');if(!li)return;e.preventDefault();pick(hits[+li.dataset.i])});
qIn.addEventListener('blur',()=>setTimeout(()=>{hits=[];drawSugg()},120));
$('#tbMax').addEventListener('input',e=>{const d=e.target.value.replace(/\D/g,'').slice(0,7);e.target.value=d?fmt(+d):''});
$('#search').addEventListener('submit',e=>{e.preventDefault();const x=hi>=0?hits[hi]:(find(qIn.value)[0]);if(x)pick(x);else if(state.bolL&&!qIn.value.trim())setBol(state.bolL.names,state.bolL.t);else toast(_t('Bir bölüm, üniversite ya da şehir yaz. Örneğin Tıp.'))});
$('#quick').insertAdjacentHTML('beforeend',`<button type="button" class="qc dice" id="dice">${li('dice')}${_t('Şaşırt beni')}</button>`);
const PNAMES=(()=>{const c={};PROGS.forEach(x=>c[x.n]=(c[x.n]||0)+1);return Object.keys(c).filter(n=>c[n]>=3)})();
$('#dice').addEventListener('click',()=>{const cur=state.bolL&&state.bolL.t;let n;do{n=PNAMES[Math.floor(Math.random()*PNAMES.length)]}while(n===cur&&PNAMES.length>1);
  if(!RM)$('#dice svg').animate([{transform:'rotate(0)'},{transform:'rotate(360deg) scale(1.2)'},{transform:'rotate(720deg)'}],{duration:600,easing:'cubic-bezier(.2,.7,.1,1)'});
  closeCity();qIn.value=_isim(n);setBol([n],_isim(n))});
$('#quick').addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(!b)return;const x=IDX.find(y=>y.t===b.dataset.q)||IDX.find(y=>y.a===b.dataset.q);if(x){qIn.value=x.t;pick(x)}});
function pick(x){hits=[];drawSugg();qIn.value=x.t;
  if(x.k==='bol')setBol(BOL[x.i].n,BOL[x.i].t);else if(x.k==='prog')setBol([x.n],x.t);else if(x.k==='uni')openUni(UNIS[x.u]);else openCity(x.p)}
function setBol(names,title,scroll){const s=new Set(names),mx=+$('#tbMax').value.replace(/\D/g,'')||0;const ps=PROGS.filter(x=>s.has(x.n)&&(!mx||x.tb<=mx)).sort((a,b)=>a.tb-b.tb);
  const cnt={};ps.forEach(x=>cnt[x.p]=(cnt[x.p]||0)+1);const us=new Set(ps.map(x=>x.u));
  state.bolL={k:'bolum',t:title,names,q:mx?_t('Taban sırası {n} ve daha iyi',{n:fmt(mx)}):_t('Bu bölümün okunduğu şehirler'),ic:'search',v:p=>cnt[p]||0,u:_t('program'),src:'YÖK Atlas',bld:u=>us.has(u.id),ps};state.lens='bolum';showLens();
  $('#sres').innerHTML=`<span>${_t('{b}: {s} şehir, {p} program',{b:'<b>'+esc(title)+'</b>',s:fmt(Object.keys(cnt).length),p:fmt(ps.length)})}${mx?_t(', taban sırası {n} ve daha iyi',{n:fmt(mx)}):''}.</span><button type="button" class="qc" id="sList">${_t('Programları listele')}</button>`;
  $('#sList').onclick=()=>listSheet(_t('{b} programları',{b:title}),ps,false);
  if(scroll)$('#harita').scrollIntoView({behavior:RM?'auto':'smooth'})}
renderLenses();showLens();

/* ---------------- katmanlar ---------------- */
const dlg=$('#dlg'),sheet=$('#sheet'),scrim=$('#scrim');let retD=null,retS=null;
const anyOpen=()=>!dlg.hidden||!sheet.hidden||!$('#page').hidden;
function openDlg(html,trigger){$('#dlgBody').innerHTML=html;dlg.hidden=false;retD=trigger||document.activeElement;document.body.style.overflow='hidden';
  if(!RM)dlg.querySelector('.box').animate([{transform:'translateY(24px) scale(.96)',opacity:0},{transform:'none',opacity:1}],{duration:420,easing:'cubic-bezier(.34,1.56,.64,1)'});dlg.querySelector('.x').focus({preventScroll:true})}
function closeDlg(){if(dlg.hidden)return;dlg.hidden=true;if(!anyOpen())document.body.style.overflow='';if(retD&&document.contains(retD))retD.focus({preventScroll:true})}
function openSheet(html,trigger){$('#sheetBody').innerHTML=html;sheet.hidden=false;scrim.hidden=false;if(trigger!==false)retS=trigger||document.activeElement;document.body.style.overflow='hidden';sheet.scrollTop=0;
  if(!RM)sheet.animate(innerWidth<=600?[{transform:'translateY(60%)'},{transform:'none'}]:[{transform:'translateX(60%)',opacity:.4},{transform:'none',opacity:1}],{duration:480,easing:'cubic-bezier(.2,.7,.1,1)'});sheet.querySelector('.x').focus({preventScroll:true})}
function closeSheet(){if(sheet.hidden)return;sheet.hidden=true;scrim.hidden=true;if(!anyOpen())document.body.style.overflow='';if(retS&&document.contains(retS))retS.focus({preventScroll:true})}
dlg.addEventListener('click',e=>{if(e.target.closest('[data-close]'))closeDlg();else if(e.target.closest('a[href^="#"]')){closeDlg();closeSheet()}});
sheet.addEventListener('click',e=>{if(e.target.closest('[data-close]'))closeSheet();else if(e.target.closest('a[href^="#"]'))closeSheet()});scrim.onclick=closeSheet;
function trap(e,r){if(e.key!=='Tab')return;const f=[...r.querySelectorAll('button,a[href],input,select,[tabindex="0"]')].filter(x=>!x.disabled&&x.offsetParent!==null);if(!f.length)return;const a=f[0],z=f[f.length-1];
  if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}
addEventListener('keydown',e=>{if(!dlg.hidden)trap(e,dlg);else if(!sheet.hidden)trap(e,sheet);if(e.key!=='Escape')return;if(!dlg.hidden)closeDlg();else if(!sheet.hidden)closeSheet();else if(!$('#page').hidden)location.hash=pageBack});
let toastT;function toast(t){const el=$('#toast');el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>el.hidden=true,3200)}

/* ---------------- liste satırları ---------------- */
const BLD=li('uni');
const XHARD='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M8.5 4.5v9M15.5 4.5v9"/><path d="M8.5 18.6v.4M15.5 18.6v.4"/></svg>';
// g: 0-2 şans grubu, -1 çok zor, -2 şans yok; word: grubun adını satırda da yaz
function rowHTML(x,g,i,word,noCity,noUni){const u=UNIS[x.u];const k=g>=0?GROUPS[g].k:null;
  const dot=k?`<span class="dot c-${k}">${ico(k)}</span>`:g===-1?`<span class="dot c-xh">${XHARD}</span>`:`<span class="dot c-info${x.v?' v':''}">${BLD}</span>`;
  const tag=word?(k?`<em class="tg">${GROUPS[g].t}</em>`:g===-1?`<em class="tg">${_t('Çok zor')}</em>`:''):'';
  const sub=[noUni?TYN[x.t]:u.short,noCity?'':NAME[x.p],g===-2&&!noUni?(x.v?_t('Vakıf'):_t('Devlet')):'',...(x.ek||[]).map(e=>_t(e))].filter(Boolean).map(esc).join(' · ');
  return `<button type="button" class="row${RM?'':' in'}" style="--d:${Math.min(i,10)*40}ms" data-id="${x.id}">${dot}<span><b>${esc(_isim(x.n))}</b><span class="s">${tag}${sub}</span></span><span class="tb num">${fmt(x.tb)}<small>${_t('taban sıra')}</small></span></button>`}
// Program satırına tıklayınca doğrudan programın kendi sayfası açılır (merve, 1 Ara); örnek veride küçük pencere kalır.
document.addEventListener('click',e=>{const b=e.target.closest('.row[data-id]');if(!b)return;const x=PROGS[+b.dataset.id];
  if(KAYNAK.gercek&&x.rid){closeDlg();closeSheet();document.body.style.overflow='';dispatchEvent(new CustomEvent('unirota:git',{detail:'/program/'+x.rid}))}else openProg(x,b)});
function listSheet(title,list,withChance,noCity){let n=12;const draw=()=>{$('#lsRows').innerHTML=list.slice(0,n).map((x,i)=>rowHTML(x,withChance?groupOf(x.tb,state.rank):-2,i,withChance,noCity)).join('')||`<div class="empty">${_t('Program bulunamadı.')}</div>`;
    $('#lsMore').innerHTML=(n<list.length?`<button class="btn alt" type="button" id="lsBtn">${_t('Daha fazla göster')}</button>`:'')+`<span>${_t('{n} programın {k} tanesi',{n:fmt(list.length),k:fmt(Math.min(n,list.length))})}</span>`;const b=$('#lsBtn');if(b)b.onclick=()=>{n+=12;draw()}};
  // Liste artık ortada açılan kutuda (yandan açılan panel kaldırıldı)
  openDlg(`<h3 id="dlgT" style="font-size:1.9rem;padding-right:56px">${esc(title)}</h3><p style="color:var(--muted);font-weight:600;margin:8px 0 18px">${withChance?_t('{r}. sıra, {t} puanla. Girebileceklerin en üstte.',{r:fmt(state.rank),t:TYN[state.type]}):_t('En zor girilenden başlayarak.')}</p><div class="rows" id="lsRows" style="grid-template-columns:1fr"></div><div class="lmore" id="lsMore"></div>`);draw()}

/* program kutusu */
const Y0=KAYNAK.sonYil-3,fmtN=v=>v==null?'–':fmt(v);
function hist4(h){const mx=Math.max(1,...h.map(v=>v||0));return `<svg viewBox="0 0 520 220" role="img" aria-label="${_t('Taban sıra 2023-2026: {v}',{v:h.map(fmtN).join(', ')})}">${h.map((v,i)=>{const x=24+i*126,hh=v==null?8:Math.max(8,v/mx*136),y=178-hh;
  return `<g><title>${Y0+i}: ${fmtN(v)}</title><rect x="${x}" y="${y}" width="88" height="${hh}" rx="12" fill="${i===3?'var(--blue)':'var(--blue-soft)'}"${v==null?' opacity=".35"':''}/><text x="${x+44}" y="${y-10}" text-anchor="middle" font-size="19" font-weight="700" fill="var(--ink)" font-family="var(--ff)">${fmtN(v)}</text><text x="${x+44}" y="206" text-anchor="middle" font-size="17" fill="var(--muted)" font-family="var(--ff)">${Y0+i}</text></g>`}).join('')}</svg>`}
function openProg(x,trigger){const u=UNIS[x.u],h=hist(x);const g=state.ranked&&x.t===state.type?groupOf(x.tb,state.rank):-1;
  const hv=h.filter(v=>v!=null),ilk=hv[0],son=hv[hv.length-1];
  const dir=hv.length<2?_t('Önceki yılların taban sırası yok.'):son<ilk*0.97?_t('Dört yılda girmesi zorlaştı.'):son>ilk*1.03?_t('Dört yılda girmesi kolaylaştı.'):_t('Dört yılda pek değişmedi.');
  openDlg(`<h3 id="dlgT">${esc(_isim(x.n))}</h3><p class="d">${esc(u.name)} · ${esc(NAME[x.p])}</p>
   <dl><dt>${_t('Taban sıra')}</dt><dd class="num">${fmt(x.tb)}</dd><dt>${_t('Kontenjan')}</dt><dd>${_t('{n} kişi',{n:x.k})}</dd><dt>${_t('Üniversite')}</dt><dd>${_t(u.tur)}${u.v?_t(' (ücretli)'):_t(' (ücretsiz)')}</dd><dt>${_t('Puan türü')}</dt><dd>${TYN[x.t]}</dd>${g>=0?`<dt>${_t('Senin sıranla')}</dt><dd><span class="chip c-${GROUPS[g].k}" style="cursor:default;padding:4px 12px 4px 8px">${ico(GROUPS[g].k)}${GROUPS[g].t}</span></dd>`:''}</dl>
   <div class="prev">${hist4(h)}<p class="expl">${dir} ${KAYNAK.gercek?_t('Çubuk uzadıkça girmek kolaylaşır. Kaynak: YÖK Atlas.'):_t('Çubuk uzadıkça girmek kolaylaşır. Örnek veri.')}</p></div>
   <div class="acts"><a class="btn pri" href="#prog-${x.id}">${_t('Program sayfası')}</a><a class="btn alt" href="#uni-${u.id}">${_t('Üniversite sayfası')}</a><button class="btn alt" type="button" id="toCity">${esc(_t('{il} haritası',{il:NAME[x.p]}))}</button></div>`,trigger);
  $('#toCity').onclick=()=>{closeDlg();openCity(x.p)}}

/* şehir görünümü: büyük harita o şehre yaklaşır, solda şehrin kartı açılır */
const UPC={};PROGS.forEach(x=>UPC[x.u]=(UPC[x.u]||0)+1);
function cityInfo(p,filter){const c=ILM[p];let us=UNIS.filter(u=>u.p===p);if(filter){const f=us.filter(filter);if(f.length)us=f}
  return {p,name:NAME[p],center:c,r:3+2.2*Math.sqrt((CITY[p].genc||20)/10),pins:us.map(u=>({id:u.id,lat:u.lat,lon:u.lon,name:u.name,short:u.short,v:u.v,km:u.yaklasik?null:km(c,[u.lat,u.lon]),n:UPC[u.id]||0})).sort((a,b)=>b.n-a.n)}}
const bolFilter=L=>L&&L.k==='bolum'&&L.ps?(u=>L.ps.some(x=>x.u===u.id)):null;
let cityP=null;
function openCity(p,trigger,ctx){closeDlg();closeSheet();
  const away=!$('#page').hidden||!$('#siraPage').hidden;if(away)location.hash='harita';
  cityP=p;const L=ctx||curLens(),filter=bolFilter(L);
  mainMap.focus(cityInfo(p,filter));renderCityPanel(p,L,filter);
  setTimeout(()=>{const r=$('#stage').getBoundingClientRect();if(r.top<70||r.bottom>innerHeight+40)$('.mgrid').scrollIntoView({behavior:RM||away?'auto':'smooth',block:'center'})},away?120:0)}
function renderCityPanel(p,L,filter){const c=CITY[p],pd=P[p],info=cityInfo(p,filter),lv=L.v(p);
  const third=L.k==='uni'?[fmt(c.kont),_t('kişilik yer')]:[lv>0?(L.lab?L.lab(lv):fmt(lv)):(L.eksik&&L.eksik(p)?_t('veri yok'):'0'),L.k==='bolum'?_t('{b} programı',{b:L.t}):L.u];
  $('#cpanel').innerHTML=`<button type="button" class="cp-back" id="cpBack">${_t('← Türkiye haritasına dön')}</button>
   <div class="cp-h"><span class="plate">${_t('Plaka {n}',{n:pad2(p)})}</span><h3 id="cpT" tabindex="-1">${esc(pd.n)}</h3></div>
   <div class="stats"><div><b class="num">${c.uni}</b>${_t('üniversite')}</div><div><b class="num">${fmt(c.prog)}</b>${_t('program')}</div><div><b class="num">${third[0]}</b>${esc(third[1])}</div></div>
   <p class="cp-prof"><span>${li('home')}${KAYNAK.gercek?(KAYNAK.il&&KAYNAK.il[p]&&c.kira>0?`${_t('Kira artışı yıllık')} <b class="num">%${fmt(Math.round(c.kira))}</b>`:`${_t('Kira artışı')}: <b>${_t('veri yok')}</b>`):`${_t('Kira yaklaşık')} <b class="num">${fmt(c.kira)} TL</b>`}</span><span>${li('people')}${KAYNAK.gercek?(GENC_GERCEK&&KAYNAK.il[p]&&c.genc>0?`<b class="num">${binYaz(c.genc)}</b> ${_t('genç')}`:`${_t('Genç nüfus')}: <b>${_t('veri yok')}</b>`):`<b class="num">${binYaz(c.genc)}</b> ${_t('genç')}`}</span>${KAYNAK.gercek&&KAYNAK.il?`<small>${_t('Nüfus ve kira: TÜİK, TCMB EVDS.')}</small>`:''}</p>
   ${filter&&UNIS.some(u=>u.p===p&&filter(u))?`<p class="cp-f">${_t('Haritada yalnızca {b} okutan üniversiteler var.',{b:esc(L.t)})}</p>`:''}
   <ul class="ulist">${info.pins.map(q=>`<li><button type="button" data-u="${q.id}"><i class="${q.v?'v':''}"></i><span>${esc(q.name)}<small>${q.v?_t('Vakıf'):_t('Devlet')}</small></span><span class="k num">${q.km==null?'':q.km<1?'<1 km':fmt(q.km)+' km'}</span><span class="ar" aria-hidden="true">›</span></button></li>`).join('')}</ul>
   <div class="acts"><button class="btn pri" type="button" id="cityList">${_t('Bu şehrin programları')}</button><a class="btn alt" href="#pano-city">${_t('Şehir panosu')}</a></div>`;
  $('#lcol').classList.add('city');$('#cpanel').hidden=false;
  const bl=L.k==='bolum'&&L.ps?L.ps.filter(x=>x.p===p):PROGS.filter(x=>x.p===p).sort((a,b)=>a.tb-b.tb);
  $('#cpBack').onclick=closeCity;$('#cityList').onclick=()=>listSheet(L.k==='bolum'?`${pd.n}: ${L.t}`:_t('{il} programları',{il:pd.n}),bl,false,true)}
function closeCity(){if(cityP==null)return;cityP=null;mainMap.unfocus();$('#lcol').classList.remove('city');$('#cpanel').hidden=true;$('#cpanel').innerHTML='';const b=$('#lenses [aria-pressed="true"]');if(b&&$('#lcol').contains(document.activeElement)===false)b.focus({preventScroll:true})}
$('#cpanel').addEventListener('click',e=>{const b=e.target.closest('[data-u]');if(b)openUni(UNIS[+b.dataset.u],b)});

/* üniversite kutusu ve sayfası */
function uniInfo(u){const r=rng(u.id*53+11);const ps=PROGS.filter(x=>x.u===u.id).sort((a,b)=>a.tb-b.tb);const kont=KAYNAK.gercek?u.kont:ps.reduce((a,x)=>a+x.k,0);
  // n: program sayısı (gerçek modda sırası olmayanlar dahil); d: il merkezine km (konum yaklaşıksa null)
  return {ps,n:KAYNAK.gercek?u.prog:ps.length,kont,bos:u.bos||0,nb:u.bolum?u.bolum.size:new Set(ps.map(x=>x.n)).size,stu:Math.round((kont*4.4+400+r()*2600)/100)*100,pub:Math.round(((u.pre<-.1?1400:150)+r()*900)*(u.v?.6:1)),d:u.yaklasik?null:km(ILM[u.p],[u.lat,u.lon])}}
// Haritada üniversiteye dokununca açılan pencere: üstte kampüs fotoğrafı + logo (yoksa kampüs çizimi),
// sayı kutuları ikonlu, bölümler ana sayfadaki bölüm gruplarına göre (ikon + renk + sayı + ilk birkaç bölüm).
const PIN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-6.1-6.5-11A6.5 6.5 0 0 1 18.5 10c0 4.9-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>';
function uniGruplari(names){const m=new Map();names.forEach(n=>{const k=bolumGruplari(n)[0]||'dig';if(!m.has(k))m.set(k,[]);m.get(k).push(n)});
  return [...m].sort((a,b)=>(a[0]==='dig')-(b[0]==='dig')||b[1].length-a[1].length||a[0].localeCompare(b[0]))}
function openUni(u,trigger){const I=uniInfo(u);const names=[...new Set(I.ps.map(x=>x.n))];const gr=uniGruplari(names);const G=Object.fromEntries(BOLUM_GRUPLARI.map(g=>[g.k,g]));
  const gorsel=KAYNAK.gercek&&u.rid?`${API_URL}/api/universities/${u.rid}/`:null;
  const kutu=(ic,deger,etiket)=>`<div><span class="uk-ic">${ic}</span><b class="num">${deger}</b>${etiket}</div>`;
  const grup=([k,l])=>{const g=G[k]||G.dig;return `<span class="uk-grup"><span class="uk-daire" style="background:var(${g.c})"><svg viewBox="0 0 48 48" aria-hidden="true">${BOLUM_SVG[k]||BOLUM_SVG.dig}</svg></span><span class="uk-gy"><b>${esc(_isim(g.ad))} <i class="num">${l.length}</i></b><small>${l.slice(0,2).map(n=>esc(_isim(n))).join(', ')}${l.length>2?'…':''}</small></span></span>`};
  const kalan=gr.slice(6).reduce((t,[,l])=>t+l.length,0);
  openDlg(`<div class="ukap">
    <div class="ukap-resim">${campus(u)}${gorsel?`<img class="ukap-foto" src="${gorsel}photo" alt="${esc(_t('{ad} kampüsünden bir fotoğraf',{ad:u.name}))}" decoding="async">`:''}</div>
    ${gorsel?`<img class="ukap-logo" src="${gorsel}logo" alt="${esc(_t('{ad} logosu',{ad:u.name}))}" decoding="async">`:''}
   </div>
   <span class="plate">${_t(u.tur)} · ${esc(NAME[u.p])}</span><h3 id="dlgT" style="margin-top:10px">${esc(u.name)}</h3>
   <div class="ust uk-ust">${kutu(li('book'),fmt(I.n),_t('program'))}${kutu(li('seat'),fmt(I.kont),_t('kişilik yer'))}${I.d==null?kutu(li('uni'),fmt(I.nb),_t('bölüm')):kutu(PIN,`${I.d<1?'<1':fmt(I.d)} km`,_t('il merkezine'))}</div>
   <a class="ubol" href="#uni-${u.id}"><span class="ubh"><b>${_t('Bu üniversitedeki bölümler')}</b><span>${_t('Hepsini gör →')}</span></span>
    <span class="uk-gruplar">${gr.slice(0,6).map(grup).join('')}</span>${kalan?`<span class="uk-daha">${_t('+{n} bölüm daha',{n:kalan})}</span>`:''}</a>
   <div class="acts"><a class="btn pri" href="#uni-${u.id}">${_t('Üniversite sayfası')}</a><button class="btn alt" type="button" id="uCity">${esc(_t('{il} haritası',{il:NAME[u.p]}))}</button></div>`,trigger);
  // görsel gelmezse (uç yok, 404) img kaldırılır ve kampüs çizimi görünür kalır
  document.querySelectorAll('#dlgBody .ukap img').forEach(im=>{im.addEventListener('load',()=>im.classList.add('hazir'));im.addEventListener('error',()=>{im.hidden=true})});
  $('#uCity').onclick=()=>{closeDlg();if(cityP!==u.p)openCity(u.p)}}
const SKY=[ // kampüs silüeti için binalar (Tasarım 1'den)
 (r,c)=>r(-85,-110,170,110,c[0])+`<path d="M-95 -110 L0 -160 L95 -110Z" fill="${c[0]}"/>`+[0,1,2,3,4].map(i=>r(-70+i*32,-98,12,86,'#fff')).join('')+r(-95,-12,190,12,c[3]),
 (r,c)=>r(-55,-80,110,80,c[1])+`<path d="M-45 -80 A45 45 0 0 1 45 -80Z" fill="${c[3]}"/>`+r(-5,-124,10,40,c[1])+r(-30,-50,16,30,c[3])+r(14,-50,16,30,c[3]),
 (r,c)=>r(-62,-175,124,175,c[3])+[...Array(24)].map((_,i)=>r(-50+(i%4)*27,-160+Math.floor(i/4)*26,18,13,'#fff')).join(''),
 (r,c)=>r(-50,-120,100,120,c[2])+r(-36,-200,72,80,c[2])+r(-22,-250,44,50,c[2])+r(-2,-292,4,42,c[3])+r(-30,-100,60,10,'#fff')+r(-20,-180,40,8,'#fff'),
 (r,c)=>r(-32,-240,64,240,c[1])+`<path d="M-42 -240 L0 -292 L42 -240Z" fill="${c[3]}"/><circle cy="-200" r="20" fill="#fff"/>`+r(-12,-150,24,34,'#fff')+r(-12,-100,24,34,'#fff')+r(-12,-50,24,34,'#fff'),
 (r,c)=>r(-75,-95,150,95,c[2])+`<path d="M-56 -95 A56 56 0 0 1 56 -95Z" fill="${c[2]}"/>`+r(-3,-172,6,24,c[3])+[-50,-15,20].map(x=>`<path d="M${x} -20 L${x} -60 A15 15 0 0 1 ${x+30} -60 L${x+30} -20Z" fill="#fff"/>`).join(''),
 (r,c)=>r(-82,-140,34,140,c[0])+r(48,-140,34,140,c[0])+r(-92,-172,184,34,c[0])+r(-48,-138,96,26,c[0])+r(-60,-162,120,8,'#fff')
];
function campus(u){const R=rng(u.id*7+1);const c=['var(--coral)','var(--yellow)','var(--blue)','var(--desk)'];const rr=(x,y,w,h,f)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  const pick=[...Array(5)].map(()=>Math.floor(R()*SKY.length));const xs=[150,330,520,700,880];
  return `<svg viewBox="0 0 1040 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="830" cy="150" r="120" fill="var(--sun-2)"/><circle cx="830" cy="150" r="80" fill="var(--sun)"/>${pick.map((k,i)=>`<g transform="translate(${xs[i]} 300) scale(${(.75+R()*.25).toFixed(2)})">${SKY[k](rr,c)}</g>`).join('')}<rect x="0" y="296" width="1040" height="40" fill="var(--cloud)"/>
   <g transform="translate(520 200)"><rect x="-150" y="-26" width="300" height="52" rx="12" fill="var(--card)"/><text text-anchor="middle" y="10" font-size="26" font-weight="700" fill="var(--ink)" font-family="var(--fd)">${esc(u.short.length>18?u.short.slice(0,17)+'…':u.short)}</text></g></svg>`}
function uniPage(u){const I=uniInfo(u);const tys=Object.keys(TYN).filter(t=>I.ps.some(x=>x.t===t));
  $('#pageBody').innerHTML=`<a class="back" href="#harita">${_t('← Haritaya dön')}</a>
   <div class="uhero">${campus(u)}</div>
   <span class="plate" style="margin-top:22px">${_t(u.tur)} · ${esc(NAME[u.p])}</span><h1 tabindex="-1">${esc(u.name)}</h1>
   <p class="d">${_t('{p} program ve {k} kişilik kontenjan. Sayılar örnektir.',{p:fmt(I.ps.length),k:fmt(I.kont)})}</p>
   <div class="utiles"><div><b class="num">${fmt(I.ps.length)}</b>${_t('program')}</div><div><b class="num">${fmt(I.kont)}</b>${_t('kişilik yer')}</div><div><b class="num">${fmt(I.stu)}</b>${_t('öğrenci (yaklaşık)')}</div><div><b class="num">${fmt(I.pub)}</b>${_t('yayın (OpenAlex)')}</div><div><b class="num">${I.d<1?'<1':fmt(I.d)} km</b>${_t('il merkezine')}</div></div>
   <div class="ubar"><h2>${_t('Bölümler')}</h2><div class="seg uf" role="group" aria-label="${_t('Puan türü')}" id="uf"><button type="button" data-t="" aria-pressed="true">${_t('Hepsi')}</button>${tys.map(t=>`<button type="button" data-t="${t}" aria-pressed="false">${TYN[t]}</button>`).join('')}</div></div>
   <div class="rows" id="uRows"></div>
   <div class="acts" style="margin-top:22px"><button class="btn alt" type="button" id="uMap">${esc(_t('{il} haritasında gör',{il:NAME[u.p]}))}</button></div>`;
  const draw=t=>{$('#uRows').innerHTML=I.ps.filter(x=>!t||x.t===t).map((x,i)=>rowHTML(x,-2,i,false,true,true)).join('')||`<div class="empty">${_t('Program yok.')}</div>`};draw('');
  $('#uf').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;$$('#uf [data-t]').forEach(x=>x.setAttribute('aria-pressed',x===b));draw(b.dataset.t)};
  $('#uMap').onclick=()=>{location.hash='harita';setTimeout(()=>openCity(u.p),60)}}

/* ---------------- bölüm seçici: etkileşimli küçük harita ---------------- */
let curBol=-1,bmap=null;
$('#icons').innerHTML=BOL.map((b,i)=>`<button type="button" class="ic" data-b="${i}" aria-pressed="false"><span class="disc" style="background:var(${b.c})">${bsvg(b.k)}</span>${esc(b.t)}</button>`).join('');
$('#bpanel').innerHTML=`<div class="bp-hint" id="bpHint"><svg viewBox="0 0 160 120" aria-hidden="true"><circle cx="50" cy="56" r="34" fill="var(--coral-soft)"/><circle cx="104" cy="50" r="30" fill="var(--yellow-soft)"/><circle cx="84" cy="88" r="24" fill="var(--blue-soft)"/><path d="M96 70l30 12-13 4 9 15-6 3-9-15-9 9z" fill="var(--ink)"/></svg><p>${_t('Soldaki resimlerden birine dokun.')}</p></div>
 <div id="bpMain" hidden><div class="bp-top"><span class="disc" id="bpIc"></span><h3 id="bpT"></h3></div><div class="bp-nums" id="bpN"></div>
 <div class="bp-map"><div class="stage" id="bstage"><div class="labels"></div><div class="tip" hidden></div></div><p class="bp-cap">${_t('Şehirler, bu bölümün program sayısı kadar yükselir. Bir şehre dokun, o şehre yaklaşalım.')}</p></div>
 <div class="range" id="bpR"></div><div class="bp-acts"><a class="btn pri" id="bSayfa" href="/bolumler" data-link>${_t('Bu alandaki bölümler')} <span aria-hidden="true">→</span></a><button class="btn alt" type="button" id="bMap">${_t('Büyük haritada göster')}</button><button class="btn alt" type="button" id="bList">${_t('Programları listele')}</button></div></div>`;
$('#icons').addEventListener('click',e=>{const b=e.target.closest('[data-b]');if(!b)return;curBol=+b.dataset.b;$$('#icons .ic').forEach(x=>x.setAttribute('aria-pressed',x===b));renderBol(curBol);
  if(innerWidth<980)$('#bpanel').scrollIntoView({behavior:RM?'auto':'smooth',block:'start'})});
const L10=Math.log10;
function renderBol(i){curBolObj=BOL[i];renderBolObj(BOL[i])}
let curBolObj=null;
function renderBolObj(b){const ps=b.progs;$('#bpHint').hidden=true;$('#bpMain').hidden=false;
  const byP={};ps.forEach(x=>byP[x.p]=(byP[x.p]||0)+1);const nU=new Set(ps.map(x=>x.u)).size;
  $('#bpIc').innerHTML=bsvg(b.k);$('#bpT').textContent=b.t;
  $('#bpN').innerHTML=`<div><b class="num">${fmt(ps.length)}</b>${_t('program')}</div><div><b class="num">${fmt(nU)}</b>${_t('üniversite')}</div><div><b class="num">${fmt(Object.keys(byP).length)}</b>${_t('şehir')}</div>`;
  const ctx={k:'bolum',t:b.t,v:p=>byP[p]||0,u:_t('program'),ps};
  if(!bmap){bmap=MAPS.create($('#bstage'),{mini:true,label:_t('Bölümün okunduğu şehirler haritası'),tip:p=>`<b>${esc(NAME[p])}</b>${esc(curBolObj.t)}: <strong>${_t('{n} program',{n:fmt(bmapCtx.v(p))})}</strong><br><span class="tk">${_t('Dokun: o şehre yaklaş')}</span>`,onPick:p=>bmap.focus(cityInfo(p,bolFilter(bmapCtx))),onUni:(id,el)=>openUni(UNIS[id],el)});allMaps.push(bmap)}
  bmapCtx=ctx;bmap.unfocus();bmap.setData({vals:byP,top:3,bld:u=>ps.some(x=>x.u===u.id)});
  const lo=ps[0].tb,hi=ps[ps.length-1].tb;const d0=L10(Math.max(50,lo/1.6)),d1=L10(hi*1.6);const pos=v=>Math.max(0,Math.min(100,(L10(v)-d0)/(d1-d0)*100));
  $('#bpR').innerHTML=`<span class="lb">${_t('Girmek için gereken başarı sırası')}</span><div class="track"><span class="bar" style="left:${pos(lo).toFixed(1)}%;width:${(pos(hi)-pos(lo)).toFixed(1)}%"></span></div>
    <div class="ends"><span>${_t('En zor:')} <b class="num">${fmt(lo)}</b></span><span>${_t('En kolay:')} <b class="num">${fmt(hi)}</b></span></div><p class="expl">${_t('Çoğunlukla {t} puanla öğrenci alır.',{t:TYN[b.ty]})}</p>`;
  $('#bSayfa').setAttribute('href',b.slug?'/bolum/'+b.slug:'/bolumler?g='+b.k);$('#bSayfa').firstChild.textContent=(b.slug?_t('Bölüm sayfası'):_t('Bu alandaki bölümler'))+' ';
  $('#bMap').onclick=()=>{qIn.value=b.t;setBol(b.n,b.t,true)};
  $('#bList').onclick=()=>listSheet(_t('{b} programları',{b:b.t}),ps,false)}
let bmapCtx=null;
/* Arama kutusundan tek bir bölüm seçilince sağdaki panel o bölümü gösterir (merve, 2 Ara). Veri zaten bellekte: yalnız süzme ve harita. */
function showBolum(ad,slug){const ps=PROGS.filter(x=>x.n===ad).sort((a,c)=>a.tb-c.tb);if(!ps.length)return;
  const tc={};ps.forEach(x=>tc[x.t]=(tc[x.t]||0)+1);const gk=bolumGruplari(ad)[0]||'dig';
  const b={k:SVG[gk]?gk:Object.keys(SVG)[0],t:_isim(ad),n:[ad],progs:ps,slug,ty:Object.keys(tc).sort((a,c)=>tc[c]-tc[a])[0]};
  curBol=-1;curBolObj=b;$$('#icons .ic').forEach(x=>x.setAttribute('aria-pressed','false'));renderBolObj(b);
  if(innerWidth<980)$('#bpanel').scrollIntoView({behavior:RM?'auto':'smooth',block:'start'})}
addEventListener('unirota:bolum',e=>{const d=e.detail||{};if(d.ad)showBolum(d.ad,d.slug)});

/* ---------------- evine yakın okullar: şehrini seç, mesafeyi söyle ---------------- */
const Y={home:6,km:250};let ymap=null;
$('#yHome').innerHTML=ALL.slice().sort((a,b)=>a.n.localeCompare(b.n,'tr')).map(p=>`<option value="${p.p}"${p.p===Y.home?' selected':''}>${esc(p.n)}</option>`).join('');
const YD=p=>Math.round(km(ILM[Y.home],ILM[p]));
function renderYakin(){const R=Y.km,near=ALL.map(p=>({p:p.p,d:YD(p.p)})).filter(x=>x.d<=R).sort((a,b)=>a.d-b.d);
  const vals={};near.forEach(x=>{if(CITY[x.p].uni)vals[x.p]=CITY[x.p].uni});
  const ps=new Set(near.map(x=>x.p)),nu=near.reduce((a,x)=>a+CITY[x.p].uni,0),np=PROGS.reduce((a,x)=>a+(ps.has(x.p)?1:0),0);
  $('#yNums').innerHTML=`<div><b class="num">${fmt(near.length)}</b>${_t('şehir')}</div><div><b class="num">${fmt(nu)}</b>${_t('üniversite')}</div><div><b class="num">${fmt(np)}</b>${_t('program')}</div>`;
  const others=near.filter(x=>x.p!==Y.home).slice(0,5);
  $('#yList').innerHTML=`<li><button type="button" data-p="${Y.home}" class="me"><span class="yn"><b>${esc(NAME[Y.home])}</b><small>${_t('Senin şehrin')}</small></span><span class="yt" aria-hidden="true"><i style="left:0%"></i></span><span class="yk"><b class="num">${CITY[Y.home].uni}</b> ${_t('üni.')}</span></button></li>`+
    others.map(x=>`<li><button type="button" data-p="${x.p}"><span class="yn"><b>${esc(NAME[x.p])}</b><small class="num">${fmt(x.d)} km</small></span><span class="yt" aria-hidden="true"><i style="left:${(x.d/R*100).toFixed(1)}%"></i></span><span class="yk"><b class="num">${CITY[x.p].uni}</b> ${_t('üni.')}</span></button></li>`).join('')+
    (others.length?'':`<li class="ye">${_t('{n} km içinde başka şehir yok. Mesafeyi büyüt.',{n:fmt(R)})}</li>`);
  if(!ymap){ymap=MAPS.create($('#ystage'),{flat:true,label:_t('Şehrine yakın üniversiteler haritası'),tip:p=>`<b>${esc(NAME[p])}</b>${CITY[p].uni} ${_t('üniversite')}<br>${p===Y.home?_t('Senin şehrin'):_t('{n} km uzakta',{n:fmt(YD(p))})}<br><span class="tk">${_t('Dokun: o şehre yaklaş')}</span>`,
    onPick:p=>ymap.focus(cityInfo(p)),onUni:(id,el)=>openUni(UNIS[id],el)});allMaps.push(ymap)}
  ymap.unfocus();ymap.setData({vals,home:Y.home,arcs:true,ring:{km:R},fit:true,top:4,lab:v=>_t('{n} üni.',{n:v})})}
$('#yHome').addEventListener('change',e=>{Y.home=+e.target.value;renderYakin()});
$('#yKm').addEventListener('click',e=>{const b=e.target.closest('[data-km]');if(!b)return;Y.km=+b.dataset.km;$$('#yKm [data-km]').forEach(x=>x.setAttribute('aria-pressed',x===b));renderYakin()});
$('#yList').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b)return;ymap.focus(cityInfo(+b.dataset.p));const r=$('#ystage').getBoundingClientRect();if(r.top<60||r.bottom>innerHeight)$('#ystage').scrollIntoView({behavior:RM?'auto':'smooth',block:'center'})});
renderYakin();

/* ---------------- sıranla bak sayfası ---------------- */
$('#home').innerHTML=ALL.slice().sort((a,b)=>a.n.localeCompare(b.n,'tr')).map(p=>`<option value="${p.p}"${p.p===state.home?' selected':''}>${esc(p.n)}</option>`).join('');
const rankIn=$('#rank');
rankIn.addEventListener('input',()=>{const d=rankIn.value.replace(/\D/g,'').slice(0,7);rankIn.value=d?fmt(+d):''});
$('#tySeg').addEventListener('click',e=>{const b=e.target.closest('[data-ty]');if(!b)return;$$('#tySeg [data-ty]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
let smap=null;
function rankCounts(){const cnt={};G[0].concat(G[1]).forEach(x=>cnt[x.p]=(cnt[x.p]||0)+1);return cnt}
function drawSmap(){if(!smap){smap=MAPS.create($('#sstage'),{flat:true,label:_t('Sıranla girebileceğin programların olduğu şehirler'),tip:p=>`<b>${esc(NAME[p])}</b>${_t('Sıranla açık:')} <strong>${_t('{n} program',{n:fmt(rankCounts()[p]||0)})}</strong>${p===state.home?'<br>'+_t('Senin şehrin'):`<br>${_t('{n} km uzakta',{n:fmt(PD(p))})}`}`,onPick:p=>smap.focus(cityInfo(p)),onUni:(id,el)=>openUni(UNIS[id],el)});allMaps.push(smap)}
  smap.unfocus();smap.setData({vals:rankCounts(),home:state.home,arcs:true,top:5})}
$('#dock').addEventListener('submit',e=>{e.preventDefault();const d=+rankIn.value.replace(/\D/g,'');
  if(!d){toast(_t('Başarı sıranı yaz. Örneğin 85.000'));rankIn.focus();return}
  Object.assign(state,{rank:d,type:$('#tySeg [aria-pressed="true"]').dataset.ty,home:+$('#home').value,shown:8,ranked:true});
  compute();renderRank();$('#smap').scrollIntoView({behavior:RM?'auto':'smooth',block:'center'})});
$('#home').addEventListener('change',e=>{state.home=+e.target.value;if(state.ranked)drawSmap()});
function renderSum(){$('#sum').innerHTML=`<span class="lead">${_t('{n}. sıra ile:',{n:fmt(state.rank)})}</span>`+GROUPS.map((g,i)=>`<button type="button" class="chip c-${g.k}" data-g="${i}">${ico(g.k)}<span class="num">${fmt(G[i].length)}</span> ${g.t}</button>`).join('')}
$('#sum').addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(!b)return;state.group=+b.dataset.g;state.shown=8;renderChance();renderList(true);$('#chance').scrollIntoView({behavior:RM?'auto':'smooth'})});
const PLANE=(x,y,s,r,cls)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><g${cls?` class="${cls}"`:''}><path d="M-26 -12L24 0L-26 12L-16 0Z" fill="#fff"/><path d="M-16 0L24 0L-20 8Z" fill="#D9D3F7"/></g></g>`;
const CART=[
 ()=>`<svg viewBox="0 0 320 200" aria-hidden="true"><path d="M20 40C80 30 120 70 170 92" fill="none" stroke="var(--ink)" stroke-opacity=".3" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>
  <circle cx="226" cy="112" r="62" fill="#fff"/><circle cx="226" cy="112" r="45" fill="var(--green)"/><circle cx="226" cy="112" r="28" fill="#fff"/><circle cx="226" cy="112" r="11" fill="var(--green)"/>
  ${[[150,40,'var(--yellow)'],[296,52,'var(--coral)'],[300,170,'var(--blue)'],[150,178,'var(--yellow)'],[270,24,'var(--blue)'],[178,150,'var(--coral)']].map(([x,y,c],k)=>`<rect class="pop" style="--k:${k}" x="${x}" y="${y}" width="10" height="10" rx="2" fill="${c}" transform="rotate(${k*27} ${x+5} ${y+5})"/>`).join('')}
  <g class="land">${PLANE(214,104,1.25,24,'')}</g></svg>`,
 ()=>`<svg viewBox="0 0 320 200" aria-hidden="true"><path d="M30 186H290" stroke="var(--ink)" stroke-opacity=".25" stroke-width="4" stroke-linecap="round"/><path d="M160 140L184 186H136Z" fill="var(--ink)"/>
  <g class="see"><rect x="40" y="132" width="240" height="11" rx="5.5" fill="var(--yellow)" stroke="var(--ink)" stroke-width="3"/>${PLANE(82,118,1.15,0,'')}
   <rect x="222" y="112" width="44" height="12" rx="3" fill="var(--coral)"/><rect x="226" y="100" width="40" height="12" rx="3" fill="var(--blue)"/><rect x="220" y="88" width="42" height="12" rx="3" fill="var(--green)"/></g></svg>`,
 ()=>`<svg viewBox="0 0 320 200" aria-hidden="true"><path d="M40 196L170 50L300 196Z" fill="var(--coral)" opacity=".85"/><path d="M170 50L200 84L184 80L170 92L156 80L140 84Z" fill="#fff"/>
  <path d="M170 50V18" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><path class="flag" d="M171 18H204L196 27L204 36H171Z" fill="var(--yellow)"/>
  <path d="M70 176C100 150 120 130 150 104" fill="none" stroke="var(--ink)" stroke-opacity=".35" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>
  <g class="climb">${PLANE(78,158,1,-42,'')}</g></svg>`
];
function renderChance(){$('#chance').innerHTML=GROUPS.map((g,i)=>`<button type="button" role="tab" class="cc ${g.k}" id="cc${i}" aria-controls="rows" aria-selected="${i===state.group}" tabindex="${i===state.group?0:-1}"><span class="art">${CART[i]()}</span><span class="tx"><span class="n num" data-n="${G[i].length}">${fmt(G[i].length)}</span><span class="w">${ico(g.k)}${g.t}</span><span class="d">${g.d}</span></span></button>`).join('');
  $('#chance').classList.remove('play');requestAnimationFrame(()=>$('#chance').classList.add('play'));$$('#chance .n').forEach(countUp)}
$('#chance').addEventListener('click',e=>{const b=e.target.closest('.cc');if(!b)return;state.group=+b.id.slice(2);state.shown=8;$$('#chance .cc').forEach((c,i)=>{c.setAttribute('aria-selected',i===state.group);c.tabIndex=i===state.group?0:-1});renderList(true)});
$('#chance').addEventListener('keydown',e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;e.preventDefault();state.group=(state.group+d+3)%3;state.shown=8;renderChance();renderList(true);$('#cc'+state.group).focus()});
function countUp(el){const to=+el.dataset.n;if(RM||!(to>0))return;const t0=performance.now();(function f(t){const k=Math.min(1,(t-t0)/900);el.textContent=fmt(to*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(f)})(t0)}
function renderList(reset){const g=state.group,list=G[g];const n=Math.min(state.shown,list.length);
  $('#lhead').innerHTML=`<h3>${GROUPS[g].h}</h3>`;
  if(!list.length){$('#rows').innerHTML=`<div class="empty">${_t('Bu grupta program yok. Başka bir karta dokun ya da başka bir puan türü dene.')}</div>`;$('#lmore').innerHTML='';return}
  if(reset)$('#rows').innerHTML=list.slice(0,n).map((x,i)=>rowHTML(x,g,i)).join('');
  else{const have=$('#rows').children.length;$('#rows').insertAdjacentHTML('beforeend',list.slice(have,n).map((x,i)=>rowHTML(x,g,i)).join(''))}
  $('#lmore').innerHTML=(n<list.length?`<button class="btn alt" type="button" id="moreBtn">${_t('Daha fazla göster')}</button>`:'')+`<span>${_t('{n} programın {k} tanesi',{n:fmt(list.length),k:fmt(n)})}</span>`;
  const mb=$('#moreBtn');if(mb)mb.onclick=()=>{state.shown+=8;renderList(false)}}
function renderRank(){$('#rRes').hidden=false;renderSum();renderChance();renderList(true);drawSmap()}

/* tanıtım kartı: ana sayfadan sıra sayfasına */
$('#tzArt').innerHTML=GROUPS.map((g,i)=>`<span class="tzt ${g.k}"><span class="art">${CART[i]()}</span><span class="w">${ico(g.k)}${g.t}</span></span>`).join('');
new IntersectionObserver((es,o)=>{if(es[0].isIntersecting){$('#tzArt').classList.add('play');o.disconnect()}},{threshold:.35}).observe($('#tzArt'));

/* ---------------- neler değişti ---------------- */
const HL={
 up:{t:_t('En çok zorlaşanlar'),big:_t('3 kat'),p:_t('Yapay zekâ mühendisliğine girmek 4 yılda 3 kat zorlaştı.'),to:'/taban-siralar',
  rows:[['Yapay Zekâ Mühendisliği','İstanbul Teknik Üniversitesi','9.840 → 3.120'],['Psikoloji','Ankara Üniversitesi','48.700 → 29.400'],['Yazılım Mühendisliği','Fırat Üniversitesi','142.000 → 96.300'],['Diş Hekimliği','Atatürk Üniversitesi','61.200 → 44.900'],['Hemşirelik','Ege Üniversitesi','181.900 → 128.400']]},
 down:{t:_t('Girmesi kolaylaşanlar'),big:_t('%46'),p:_t('Kimyada taban sıra %46 geriledi, girmek kolaylaştı.'),to:'/taban-siralar',
  rows:[['Kimya','Ankara Üniversitesi','268.000 → 391.500'],['Fizik','Ege Üniversitesi','244.100 → 352.800'],['Matematik','Ondokuz Mayıs Üniversitesi','251.300 → 340.900'],['Gıda Mühendisliği','Ondokuz Mayıs Üniversitesi','286.500 → 402.700'],['Felsefe','İstanbul Üniversitesi','21.300 → 34.800']]},
 empty:{t:_t('Boş kalan sıralar'),big:sayiMetni('7.842'),p:_t('Bu yıl 7.842 kişilik yer boş kaldı.'),to:'/panel/talep',
  rows:[['Fizik','Kırşehir Ahi Evran Üniversitesi','31 boş'],['Matematik','Bitlis Eren Üniversitesi','36 boş'],['Biyoloji','Amasya Üniversitesi','34 boş'],['Coğrafya','Bayburt Üniversitesi','38 boş'],['Tarih','Artvin Çoruh Üniversitesi','37 boş']]}
};
// Gerçek modda üç kart veritabanından: dört yıl önce ve bu yıl taban sırası olan, en az 10 kişilik programlar.
const DEG=KAYNAK.gercek?PROGS.filter(x=>x.k>=20).map(x=>{const h=hist(x);return {x,h,a:h[0],b:h[3]}}).filter(o=>o.h.every(v=>v!=null)):[];
const ZOR=DEG.slice().sort((m,n)=>n.a/n.b-m.a/m.b).slice(0,5),KOLAY=DEG.slice().sort((m,n)=>n.b/n.a-m.b/m.a).slice(0,5);
const yuzde=n=>DIL==='en'?n+'%':'%'+n;
if(KAYNAK.gercek){const satir=o=>[o.x.n,UNIS[o.x.u].name,`${fmt(o.a)} → ${fmt(o.b)}`],ad=o=>({u:UNIS[o.x.u].short,b:_isim(o.x.n)});
  if(ZOR.length){const o=ZOR[0],k=o.a/o.b;HL.up={...HL.up,rows:ZOR.map(satir),
    big:k>=1.5?_t('{n} kat',{n:(Math.round(k*10)/10).toLocaleString(YEREL)}):yuzde(fmt((1-o.b/o.a)*100)),
    p:k>=1.5?_t('{u} {b} programına girmek 4 yılda {n} kat zorlaştı.',{...ad(o),n:(Math.round(k*10)/10).toLocaleString(YEREL)}):_t('{u} {b} programına girmek 4 yılda zorlaştı: taban sıra %{n} küçüldü.',{...ad(o),n:fmt((1-o.b/o.a)*100)})}}
  if(KOLAY.length){const o=KOLAY[0],k=o.b/o.a,kn=(Math.round(k*10)/10).toLocaleString(YEREL),n=fmt((k-1)*100);HL.down={...HL.down,rows:KOLAY.map(satir),
    big:k>=2?_t('{n} kat',{n:kn}):yuzde(n),
    p:k>=2?_t('{u} {b} programında taban sıra 4 yılda {n} kat büyüdü, girmek kolaylaştı.',{...ad(o),n:kn}):_t('{u} {b} programında taban sıra 4 yılda %{n} geriledi, girmek kolaylaştı.',{...ad(o),n})}}
  HL.empty={...HL.empty,big:fmt(KAYNAK.bosToplam),p:_t('Bu yıl {n} kişilik yer boş kaldı.',{n:fmt(KAYNAK.bosToplam)}),
    rows:KAYNAK.bosEnCok.map(([b,u,n])=>[b,u,fmt(n)+' boş'])}}
const ART={
 up:()=>`<svg viewBox="0 0 320 220" aria-hidden="true"><path d="M30 210 Q90 170 120 150" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>
  ${[[40,40],[270,60],[230,180],[90,70],[285,150]].map(([x,y],i)=>`<path class="twinkle" style="animation-delay:${i*.3}s" d="M${x} ${y-9}L${x+3} ${y-3}L${x+9} ${y}L${x+3} ${y+3}L${x} ${y+9}L${x-3} ${y+3}L${x-9} ${y}L${x-3} ${y-3}Z" fill="#fff"/>`).join('')}
  <g class="bob"><g transform="rotate(-32 165 112)"><path class="flame" d="M78 112 L40 98 Q52 112 40 126 Z" fill="#FF8A7A"/><path class="flame" d="M78 112 L56 104 Q62 112 56 120Z" fill="#fff"/>
   <rect x="78" y="96" width="22" height="32" rx="6" fill="#FF8A7A"/><rect x="98" y="96" width="12" height="32" fill="#B8C2EE"/><rect x="110" y="96" width="120" height="32" fill="#3448D8"/><rect x="110" y="106" width="120" height="4" fill="#2A3BB8"/><rect x="110" y="116" width="120" height="4" fill="#2A3BB8"/>
   <path d="M230 96 L268 112 L230 128Z" fill="#F3D1A6"/><path d="M256 107 L268 112 L256 117Z" fill="#1D1A3A"/><circle cx="170" cy="112" r="21" fill="#fff"/><circle cx="170" cy="112" r="16" fill="#DCD8FB"/>
   <g transform="rotate(32 170 112)"><circle cx="170" cy="114" r="10" fill="#E8B58F"/><path d="M159 113 Q160 101 170 101 Q181 101 181 113 Q176 106 168 107 Q163 109 159 113Z" fill="#1D1A3A"/><circle cx="166.5" cy="114" r="1.6" fill="#1D1A3A"/><circle cx="173.5" cy="114" r="1.6" fill="#1D1A3A"/><path d="M166 118 Q170 121 174 118" fill="none" stroke="#1D1A3A" stroke-width="1.4" stroke-linecap="round"/></g></g></g></svg>`,
 down:()=>`<svg viewBox="0 0 320 220" aria-hidden="true"><rect x="34" y="38" width="62" height="20" rx="10" fill="#fff" opacity=".85"/><rect x="58" y="28" width="34" height="20" rx="10" fill="#fff" opacity=".85"/><rect x="226" y="58" width="62" height="18" rx="9" fill="#fff" opacity=".7"/>
  ${[0,1,2,3,4].map(i=>`<rect x="${172+i*26}" y="${120+i*14}" width="20" height="${90-i*14}" rx="5" fill="#B4AEF0"/>`).join('')}
  <path id="glide" d="M20 70 C80 60 90 120 150 112 S230 150 300 190" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>
  <g><path d="M-18 -10 L22 0 L-18 10 L-10 0Z" fill="#fff"/><path d="M-10 0 L22 0 L-14 6Z" fill="#E4E0FA"/>${RM?'':'<animateMotion dur="5s" repeatCount="indefinite" rotate="auto"><mpath href="#glide"/></animateMotion>'}</g></svg>`,
 empty:()=>{let h='<svg viewBox="0 0 320 220" aria-hidden="true"><rect x="110" y="16" width="100" height="40" rx="6" fill="#1D1A3A"/><path d="M122 30 h40 M122 42 h60" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>';
  const r=rng(9);let k=0;[[0,5,70],[1,6,110],[2,7,150]].forEach(([q,n,y])=>{const w=n*38,x0=160-w/2;h+=`<rect x="${x0-6}" y="${y+22}" width="${w+12}" height="8" rx="4" fill="#1D1A3A" opacity=".85"/>`;
   for(let i=0;i<n;i++){const x=x0+i*38+5;const f=r()<.6;h+=`<rect class="seat${f?' f':''}" style="--k:${f?k++:0}" x="${x}" y="${y}" width="28" height="24" rx="7" fill="${f?'#fff':'transparent'}" stroke="#fff" stroke-width="3"/>`}});
  h+=`<g><rect x="141" y="168" width="30" height="26" rx="9" fill="#FFC531"/><circle cx="156" cy="158" r="11" fill="#E8B58F"/><path d="M144 157 Q145 145 156 145 Q168 145 168 157 Q162 150 154 151 Q148 152 144 157Z" fill="#1D1A3A"/>
   <g class="wave"><rect x="166" y="150" width="8" height="24" rx="4" fill="#FFC531"/><circle cx="170" cy="148" r="5" fill="#E8B58F"/></g></g></svg>`;return h}
};
$('#hl').innerHTML=Object.entries(HL).map(([k,h],i)=>`<button type="button" class="hc a${i+1}" data-hl="${k}" aria-haspopup="dialog" data-rise style="--dl:${i*.08}s"><span class="art">${ART[k]()}</span><span class="tx"><span class="big num">${h.big}</span><p>${h.p}</p><span class="go">${_t('Listeyi aç →')}</span></span></button>`).join('');
new IntersectionObserver((es,o)=>{if(es[0].isIntersecting){$('#hl').classList.add('play');o.disconnect()}},{threshold:.3}).observe($('#hl'));
$('#hl').addEventListener('click',e=>{const b=e.target.closest('[data-hl]');if(!b)return;const h=HL[b.dataset.hl];
  openDlg(`<h3 id="dlgT">${h.t}</h3><p class="d">${h.p} ${KAYNAK.gercek?(h===HL.empty?_t('Sağdaki sayılar bu yıl boş kalan yer. Kaynak: YÖK Atlas.'):_t('Sağdaki sayılar {a} ve {b}. Kaynak: YÖK Atlas.',{a:Y0,b:KAYNAK.sonYil})):_t('Sağdaki sayılar 2023 ve 2026. Örnek veri.')}</p><ol>${h.rows.map(([a,u,v])=>`<li><b>${esc(_t(a))}</b><span class="v num">${/ boş$/.test(v)?_t('{n} boş',{n:v.replace(/ boş$/,'')}):sayiMetni(v)}</span><small>${esc(u)}</small></li>`).join('')}</ol><a class="btn pri" href="${h.to}" data-link>${_t('Ayrıntılı incele')}</a>`,b)});
// Diyalogdaki bağlantı başka sayfaya götürünce diyalog kapansın.
dlg.addEventListener('click',e=>{if(e.target.closest('a[data-link]'))closeDlg()});

/* ---------------- iki üniversiteyi yan yana koy ---------------- */
const UBN=UNIS.slice().sort((a,b)=>a.name.localeCompare(b.name,'tr'));
const uOpts=id=>UBN.map(u=>`<option value="${u.id}"${u.id===id?' selected':''}>${esc(u.name)}</option>`).join('');
const uFind=s=>UNIS.find(u=>u.name.includes(s));
const CMP={a:(uFind('Orta Doğu')||UNIS[0]).id,b:(uFind('Bilkent')||UNIS[1]).id};
const CM=KAYNAK.gercek?[[_t('Program sayısı'),'',(I)=>I.n],[_t('Kişilik yer'),'',(I)=>I.kont],[_t('Bölüm sayısı'),'',(I)=>I.nb],[_t('Bu yıl boş kalan yer'),'',(I)=>I.bos]]:[[_t('Program sayısı'),'',(I)=>I.ps.length],[_t('Kişilik yer'),'',(I)=>I.kont],[_t('Öğrenci (yaklaşık)'),'',(I)=>I.stu],[_t('Bilimsel yayın'),'',(I)=>I.pub],[_t('İl merkezine uzaklık'),' km',(I)=>Math.max(1,Math.round(I.d))],[_t('Şehirde ev kirası'),' TL',(I,u)=>CITY[u.p].kira]];
function renderCmp(){const A=UNIS[CMP.a],B=UNIS[CMP.b],IA=uniInfo(A),IB=uniInfo(B);
  $('#cA').innerHTML=uOpts(A.id);$('#cB').innerHTML=uOpts(B.id);
  $('#cBanA').innerHTML=campus(A);$('#cBanB').innerHTML=campus(B);
  $('#cMetaA').textContent=`${_t(A.tur)} · ${NAME[A.p]}`;$('#cMetaB').textContent=`${_t(B.tur)} · ${NAME[B.p]}`;
  $('#cBars').innerHTML=CM.map(([t,unit,f])=>{const a=f(IA,A),b=f(IB,B),mx=Math.max(a,b,1),w=v=>Math.max(2,v/mx*100).toFixed(1);
    return `<div class="crow" role="group" aria-label="${esc(t)}: ${esc(A.short)} ${fmt(a)}${unit}, ${esc(B.short)} ${fmt(b)}${unit}"><span class="ct">${esc(t)}</span>
      <span class="cv a num">${fmt(a)}${unit}</span><span class="ctr a" title="${esc(A.short)}: ${fmt(a)}${unit}"><i style="width:${w(a)}%"></i></span><span class="ctr b" title="${esc(B.short)}: ${fmt(b)}${unit}"><i style="width:${w(b)}%"></i></span><span class="cv b num">${fmt(b)}${unit}</span></div>`}).join('');
  const ea=IA.ps[0],eb=IB.ps[0],hard=(x,u)=>x?`<div><span class="cdot ${u}"></span><span>${_t('En zor bölümü')} <b>${esc(_isim(x.n))}</b></span><b class="num">${_t('{n}. sıra',{n:fmt(x.tb)})}</b></div>`:'';
  $('#cFoot').innerHTML=`<div class="chard">${hard(ea,'a')}${hard(eb,'b')}</div><div class="acts"><a class="btn pri" href="/karsilastir?u=${A.rid??A.id},${B.rid??B.id}" data-link>${esc(_t('Daha fazla üniversiteyle karşılaştır'))} <span aria-hidden="true">→</span></a><a class="btn alt" href="#uni-${A.id}">${esc(_t('{u} sayfası',{u:A.short}))}</a><a class="btn alt" href="#uni-${B.id}">${esc(_t('{u} sayfası',{u:B.short}))}</a></div>`}
$('#cA').addEventListener('change',e=>{CMP.a=+e.target.value;renderCmp()});
$('#cB').addEventListener('change',e=>{CMP.b=+e.target.value;renderCmp()});
$('#cSwap').addEventListener('click',()=>{[CMP.a,CMP.b]=[CMP.b,CMP.a];renderCmp();if(!RM)$('#cSwap svg').animate([{transform:'rotate(0)'},{transform:'rotate(180deg)'}],{duration:450,easing:'cubic-bezier(.2,.7,.1,1)'})});
renderCmp();

/* ---------------- panolar: kartpostallar ---------------- */
const IC={bag:'<rect x="7" y="14" width="30" height="21" rx="3"/><path d="M16 14v-4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4M7 23h30"/>',chair:'<path d="M15 7h14v15H15zM11 22h22v5H11zM14 27v10M30 27v10"/>',trophy:'<path d="M14 8h16v8a8 8 0 0 1-16 0zM14 11H8a5 5 0 0 0 6 6M30 11h6a5 5 0 0 1-6 6M22 24v8M15 36h14"/>',chart:'<path d="M6 36h32M9 30l8-9 7 5 11-14"/><circle cx="35" cy="12" r="2.5"/>',coin:'<ellipse cx="22" cy="12" rx="12" ry="5"/><path d="M10 12v8c0 3 5 5 12 5s12-2 12-5v-8M10 20v8c0 3 5 5 12 5s12-2 12-5v-8"/>',search:'<circle cx="19" cy="19" r="10"/><path d="M27 27l9 9"/>',scale:'<path d="M22 6v30M12 36h20M8 12h28M8 12l-5 12h10zM36 12l-5 12h10z"/>',books:'<path d="M8 8h8v28H8zM18 8h8v28h-8zM29 9l7-2 6 27-7 2z"/>',globe:'<circle cx="22" cy="22" r="14"/><path d="M8 22h28M22 8c6 6 6 22 0 28M22 8c-6 6-6 22 0 28"/>',db:'<ellipse cx="22" cy="10" rx="13" ry="5"/><path d="M9 10v24c0 3 6 5 13 5s13-2 13-5V10M9 22c0 3 6 5 13 5s13-2 13-5"/>'};
// Her kart sitenin gerçek sayfasına gider (eski taslak "#pano-..." sayfaları kaldırıldı).
// Liste src/data/analizler.ts'de; üst menüdeki "Analizler" açılır listesi de oradan.
const PANOS=Object.fromEntries(ANALIZLER.map(a=>[a.k,{t:_t(a.ad),l:_t(a.aciklama),ic:a.ikon,c:a.renk,r:a.egim,to:a.yol,giris:a.giris}]));
const PM=`<svg class="pm" viewBox="0 0 70 40" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="none" stroke="var(--muted)" stroke-width="2"/><path d="M30 12c8-4 14 4 22 0s12 4 18 0M30 20c8-4 14 4 22 0s12 4 18 0M30 28c8-4 14 4 22 0s12 4 18 0" fill="none" stroke="var(--muted)" stroke-width="2"/></svg>`;
const KILIT='<svg class="kilit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
$('#pcs').innerHTML=Object.entries(PANOS).map(([id,n])=>`<a class="pc" href="${n.to}" data-link data-pano="${id}" style="--r:${n.r}deg;--c:${n.c}" data-rise><h3>${n.t}</h3><span class="stamp"><svg viewBox="0 0 44 44" aria-hidden="true">${IC[n.ic]}</svg></span>${PM}<span class="ln">${n.l} · ${n.giris?`<span class="gl">${KILIT}${_t('Giriş ister')}</span> · `:''}<b>${_t('Aç →')}</b></span></a>`).join('');
$$('#pcs .pc').forEach((el,i)=>el.style.setProperty('--dl',(i%4*.06)+'s'));

/* ---------------- sayfalar: #sira, #pano-..., #uni-... ---------------- */
let pageBack='#panolar';
function route(){const h=location.hash;const pg=$('#page');const m=h.match(/^#pano-(\w+)$/),mu=h.match(/^#uni-(\d+)$/);
  // Üniversite ve program sayfaları artık React sayfası: /universite/3, /program/12
  const mp=h.match(/^#prog-(\d+)$/),mi=h.match(/^#il-(\d+)$/);
  // "Sıram var" artık React sayfası: /sira (eski #sira bölümü kullanılmıyor)
  if(h==='#sira'){closeDlg();closeSheet();if(!pg.hidden){pg.hidden=true}document.body.style.overflow='';dispatchEvent(new CustomEvent('unirota:git',{detail:'/sira'}));return}
  if(mu||mp){closeDlg();closeSheet();if(!pg.hidden){pg.hidden=true}document.body.style.overflow='';dispatchEvent(new CustomEvent('unirota:git',{detail:mu?'/universite/'+(UNIS[+mu[1]]?.rid??mu[1]):'/program/'+(PROGS[+mp[1]]?.rid??mp[1])}));return}
  if(mi&&P[+mi[1]]){$('#siraPage').hidden=true;$('#main').hidden=false;if(!pg.hidden){pg.hidden=true;document.body.style.overflow=''}history.replaceState(null,'','#harita');requestAnimationFrame(()=>openCity(+mi[1]));return}
  const onSira=h==='#sira';$('#siraPage').hidden=!onSira;$('#main').hidden=onSira;$$('.links a').forEach(a=>a.toggleAttribute('aria-current',a.getAttribute('href')===h));
  if(onSira){if(!pg.hidden){pg.hidden=true;document.body.style.overflow=''}scrollTo(0,0);$('#sT').focus({preventScroll:true});return}
  // Eski "#pano-..." bağlantıları kartın gerçek sayfasına gider.
  if(m&&PANOS[m[1]]){closeDlg();dispatchEvent(new CustomEvent('unirota:git',{detail:PANOS[m[1]].to}));return}
  if(mu&&UNIS[+mu[1]]){
    pageBack='#harita';uniPage(UNIS[+mu[1]]);
    pg.hidden=false;pg.scrollTop=0;document.body.style.overflow='hidden';
    if(!RM)pg.animate([{opacity:0,transform:'translateY(30px)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.7,.1,1)'});pg.querySelector('h1').focus({preventScroll:true});return}
  if(!pg.hidden){pg.hidden=true;if(!anyOpen())document.body.style.overflow=''}
  const t=h.length>1&&document.getElementById(h.slice(1));if(t)requestAnimationFrame(()=>t.scrollIntoView({behavior:'auto'}))}
addEventListener('hashchange',route);
// React tarafındaki başlık temayı değiştirince haritaların renklerini de güncelle.
addEventListener('unirota:tema',()=>{themeUI();requestAnimationFrame(retheme)});

/* ---------------- giriş animasyonları ---------------- */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12,rootMargin:'0px 0px -5% 0px'});
$$('[data-rise]').forEach(e=>io.observe(e));
if(isDark())requestAnimationFrame(retheme);
compute();route();
}
