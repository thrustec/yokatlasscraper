/*
 * Açılış sahnesi ve gökyüzü (Tasarım 4 v4). Veriye ihtiyacı yok, bu yüzden ana sayfa açılır açılmaz başlar;
 * harita ve sayılar (homeLegacy.js) veri gelince kurulur.
 *
 * İlk gelişte kaydırdıkça oynayan tam sahne ve köşede "Atla" düğmesi. Sahneyi bir kez sonuna kadar izleyen
 * ya da atlayan ziyaretçi sonraki gelişlerinde kısa hâli görür: sahnenin son karesi (perdede harita, inmiş
 * uçaklar) tek ekranda, köşede "Tanıtımı oynat" düğmesi. Hatırlama tarayıcıda (localStorage) tutulur.
 */
import { t as _t } from '../../i18n';
import { GEO, ILM, rng } from '../../data/ornek/uret.js';

const ANAHTAR = 'unirota-sahne-goruldu';
let basladi = false;

export function sahneyiBaslat() {
if (basladi) return;
basladi = true;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- gökyüzü: bulutlar ve yıldızlar ---------------- */
(function(){const r=rng(7);const CL='<path d="M30 70a24 24 0 0 1 5-47 32 32 0 0 1 60-9 27 27 0 0 1 48 15 23 23 0 0 1 21 41z"/>';
  let h='';for(let i=0;i<10;i++){const w=120+r()*190,top=3+i*9.4+r()*4,dur=80+r()*90;h+=`<svg class="cloud" viewBox="0 0 170 72" style="width:${w.toFixed(0)}px;top:${top.toFixed(1)}%;opacity:${(.5+r()*.45).toFixed(2)};animation-duration:${dur.toFixed(0)}s;animation-delay:-${(r()*dur).toFixed(0)}s">${CL}</svg>`}
  let s='';for(let i=0;i<170;i++)s+=`<circle cx="${(r()*100).toFixed(2)}%" cy="${(r()*96).toFixed(2)}%" r="${(.5+r()*1.3).toFixed(2)}" style="animation-delay:-${(r()*3).toFixed(2)}s"/>`;
  $('#skybg').innerHTML=`<svg class="stars" width="100%" height="100%">${s}</svg>`+h;
  if(RM)$$('.cloud').forEach((c,i)=>{c.style.animation='none';c.style.left=((i*37+8)%86)+'%'})})();

/* ---------------- açılış sahnesi: lise sırasında uyuyakalmış öğrenci; sınıf amfiye dönüşür, kâğıtlar uçağa dönüp perdedeki haritaya uçar ---------------- */
const scene=(function(){
  const svg=$('#sceneSvg'),sec=$('#sahne'),stick=$('#stick');
  const st=c=>`style="fill:${c}"`;
  const SCR={x:340,y:30,w:520,h:236},BRD={x:458,y:76,w:284,h:150};
  const MAPV={x:358,y:46,w:484,h:204};const MS=Math.min(MAPV.w/160,MAPV.h/72),MX=MAPV.x+(MAPV.w-160*MS)/2,MY=MAPV.y+(MAPV.h-72*MS)/2;
  const C39=Math.cos(39*Math.PI/180);const onScr=(lat,lon)=>[MX+((lon-35.3)*C39*10+80)*MS,MY+(-(lat-38.95)*10+36)*MS];
  const DEST=[34,6,35,7,25,61,21,38,55].map(p=>onScr(ILM[p][0],ILM[p][1]));
  // amfi sıraları: uzaktan yakına
  const ROWS=[{y:318,hw:350,c:26,t:20,n:6,r:12},{y:386,hw:420,c:34,t:25,n:7,r:15},{y:464,hw:500,c:42,t:30,n:7,r:19}];
  const FR={y:556,hw:600,c:48,t:42};
  const HAIR=['#3B2A20','#8A5A3C','#2B2340','#C98E52','#5B3A29','#6B4A8A','#A0522D'];
  const SHIRT=['var(--coral)','var(--yellow)','var(--green)','#B4AEF0','#7FC8F8'];
  let portrait=false,parts={},papers=[],rows=[],dots=[],zs=[],t0=performance.now(),DX=0,SUNX=960;
  let SP=null;const scrPaths=()=>SP||(SP=GEO.map(g=>{const r=g.g.reduce((a,b)=>b.length>a.length?b:a);let s='';for(let i=0;i<r.length;i+=8){const x=(r[i]-35.3)*C39*10,y=-(r[i+1]-38.95)*10;s+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)}return `<path d="${s}Z"/>`}).join(''));
  const arcY=(row,x)=>{const k=(x-600)/row.hw;return row.y-row.c*k*k};
  function band(row){const {y,hw,c,t}=row,a=600-hw,b=600+hw,m=t*.42;
    return `<path d="M${a} ${y-c}Q600 ${y+c} ${b} ${y-c}L${b} ${y-c+m}Q600 ${y+c+m} ${a} ${y-c+m}Z" ${st('var(--wood)')}/><path d="M${a} ${y-c+m}Q600 ${y+c+m} ${b} ${y-c+m}L${b} ${y-c+t}Q600 ${y+c+t} ${a} ${y-c+t}Z" ${st('var(--wood-2)')}/>`}
  function pupils(row,i){let h='';const n=row.n;for(let k=0;k<n;k++){const x=600-row.hw*.84+k*(row.hw*1.68/(n-1))+((k*37+i*11)%13-6);if(i===2&&Math.abs(x-600)<70)continue;
      const y=arcY(row,x)+row.t*.55,r=row.r;
      h+=`<g class="pu"><path d="M${x-r*1.7} ${y+r*2.8}Q${x-r*1.7} ${y+r*.7} ${x} ${y+r*.7}Q${x+r*1.7} ${y+r*.7} ${x+r*1.7} ${y+r*2.8}Z" ${st(SHIRT[(k+i*2)%5])}/><circle cx="${x}" cy="${y}" r="${r}" ${st(HAIR[(k*3+i)%HAIR.length])}/></g>`}return h}
  const liseDesk=()=>`<path d="M-128 -22H128L150 18H-150Z" ${st('var(--wood)')}/><rect x="-150" y="18" width="300" height="14" ${st('var(--wood-2)')}/><rect x="-140" y="32" width="11" height="84" ${st('var(--desk)')}/><rect x="129" y="32" width="11" height="84" ${st('var(--desk)')}/><rect x="-156" y="80" width="312" height="16" rx="5" ${st('var(--wood-2)')}/>`;
  function build(){portrait=innerWidth/innerHeight<0.95;stick.classList.toggle('pt',portrait);
    // yatay ekranda sahnenin tamamı dikeyde sığar (tahta üstteki menünün altında kalmaz); yazıya yer açmak için oda sağa kayar
    const sc=Math.min(innerWidth/1200,innerHeight/780),VW=innerWidth/sc,tx=$('.stext');const tr=(tx.offsetLeft+tx.offsetWidth)/sc+600-VW/2;
    DX=portrait?0:Math.round(Math.max(60,Math.min(VW/2-290,tr+30-340)));SUNX=portrait?820:Math.min(1050+DX,600+VW/2-170);
    svg.setAttribute('viewBox',portrait?'300 0 600 790':'0 -60 1200 780');svg.setAttribute('preserveAspectRatio',portrait?'xMidYMax meet':'xMidYMax meet');
    const RF=`<defs><linearGradient id="rowFade" gradientUnits="userSpaceOnUse" x1="-40" x2="1240" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".16" stop-color="#fff"/><stop offset=".84" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="rowMask" maskUnits="userSpaceOnUse" x="-3000" y="-2000" width="7200" height="5000"><rect x="-3000" y="-2000" width="7200" height="5000" fill="url(#rowFade)"/></mask></defs>`;
    let h=RF+`<g id="sun"><circle r="230" ${st('var(--sun-3)')}/><circle r="165" ${st('var(--sun-2)')}/><circle r="112" ${st('var(--sun)')}/><circle cx="-36" cy="-22" r="17" ${st('var(--crater)')}/><circle cx="30" cy="28" r="22" ${st('var(--crater)')}/><circle cx="40" cy="-40" r="9" ${st('var(--crater)')}/></g>`;
    h+=`<path d="M-1400 800V640Q-1300 560 -1180 600Q-1100 545 -980 580Q-900 530 -800 570Q-700 520 -600 562Q-520 590 -440 610Q-360 560 -260 590Q-200 560 -140 600Q-100 590 -40 625Q0 570 110 600Q170 550 260 585Q330 535 420 570Q520 525 610 560Q700 525 780 565Q870 530 940 575Q1040 545 1100 595Q1200 565 1280 620Q1360 570 1460 590Q1540 545 1640 585Q1720 540 1820 575Q1900 535 2000 572Q2100 540 2200 590Q2300 560 2400 610Q2500 590 2600 640V800Z" ${st('var(--cloud-2)')}/>`;
    h+=`<g id="room">`;
    // tahta → perde
    h+=`<g id="board"><rect id="fA" rx="12" ${st('var(--wood-2)')}/><rect id="fB" rx="12" ${st('var(--desk)')} opacity="0"/><rect id="sA" rx="6" ${st('var(--board)')}/><rect id="sB" rx="6" ${st('var(--screen)')} opacity="0"/>
      <g id="chalk" font-family="Caveat, cursive" font-weight="600" ${st('var(--chalk)')}><text x="600" y="136" text-anchor="middle" font-size="40">${_t('Hedef: üniversite!')}</text><text x="484" y="190" font-size="25">f(x) = x² + 2x</text><text x="632" y="192" font-size="25">√144 = 12</text><path d="M486 205Q530 197 574 205" stroke="var(--chalk)" stroke-width="3" fill="none" stroke-linecap="round"/></g>
      <svg id="scrMap" x="${MAPV.x}" y="${MAPV.y}" width="${MAPV.w}" height="${MAPV.h}" viewBox="-80 -36 160 72" opacity="0" style="fill:#A9B6F7;stroke:#fff;stroke-width:.35;stroke-linejoin:round">${scrPaths()}</svg>
      <g id="dots">${DEST.map(([x,y])=>`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(0)"><circle r="11" ${st('var(--coral)')} opacity=".3"/><circle r="5.5" ${st('var(--coral)')}/></g>`).join('')}</g>
      <rect id="tray" height="8" rx="4" ${st('var(--wood-2)')}/></g>`;
    // boş lise sıraları
    h+=`<g id="lise">${[[318,372,.6],[882,372,.6],[600,318,.46]].map(([x,y,s])=>`<g transform="translate(${x} ${y}) scale(${s})">${liseDesk()}</g>`).join('')}</g>`;
    // amfi sıraları ve öğrenciler
    h+=`<g mask="url(#rowMask)">`+ROWS.map((row,i)=>`<g class="arow">${band(row)}${pupils(row,i)}</g>`).join('');
    h+=`<g id="front">${band(FR)}</g></g>`;
    h+=`<g id="myDesk" transform="translate(600 540)">${liseDesk()}</g>`;
    h+=`<g id="pile" transform="translate(706 530)">${[0,1,2,3].map(i=>`<path d="M${-30+i*2} ${-4-i*4}l50 0l-10 -12l-50 0z" fill="#fff" stroke="var(--line)" stroke-width="1.5"/>`).join('')}</g>`;
    // öğrenci (arkadan): kollar, gövde, kapüşon, baş, kulaklık
    h+=`<g id="me">
      <path id="armL" fill="none" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--hood)"/>
      <path id="armR" fill="none" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--hood)"/>
      <circle id="handL" r="13" ${st('var(--skin)')}/><circle id="handR" r="13" ${st('var(--skin)')}/>
      <path d="M488 740Q488 616 600 604Q712 616 712 740Z" ${st('var(--hood)')}/>
      <path d="M546 610Q600 660 654 610Q640 592 600 590Q560 592 546 610Z" ${st('var(--hood-2)')}/>
      <path d="M598 640V700M606 640V694" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>
      <g id="headG"><circle cx="-49" cy="8" r="12" ${st('var(--skin-2)')}/><circle cx="49" cy="8" r="12" ${st('var(--skin-2)')}/><circle r="50" ${st('var(--hair-b)')}/>
        <path d="M-30 -30Q-8 -44 14 -34M-38 -10Q-10 -22 22 -14M-20 16Q6 8 30 14" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="4" stroke-linecap="round"/>
        <path d="M-6 -50Q2 -64 14 -58Q4 -54 4 -48Z" ${st('var(--hair-b)')}/>
        <path d="M-56 2A56 56 0 0 1 56 2" fill="none" stroke-width="9" stroke-linecap="round" style="stroke:var(--coral)"/><rect x="-64" y="-6" width="16" height="28" rx="7" ${st('var(--coral)')}/><rect x="48" y="-6" width="16" height="28" rx="7" ${st('var(--coral)')}/></g>
    </g>`;
    h+=`<g id="zzz" font-family="Unbounded, sans-serif" font-weight="700" ${st('var(--ink)')}>${[0,1,2].map(i=>`<text font-size="${22+i*8}">z</text>`).join('')}</g>`;
    // kâğıtlar: önce kâğıt, sonra katlanıp uçak olur
    const sheet=`<g class="sh"><rect x="-27" y="-36" width="54" height="72" fill="#fff"/>`+[0,1,2].map(i=>`<rect x="-18" y="${-27+i*9}" width="36" height="4" fill="#C9C3F2"/>`).join('')+[...Array(12)].map((_,i)=>`<circle cx="${-15+(i%4)*10}" cy="${4+Math.floor(i/4)*10}" r="3" ${((i*7)%5===0)?'fill="#3448D8"':'fill="none" stroke="#3448D8" stroke-width="1.2"'}/>`).join('')+'</g>';
    const plane=`<g class="pl"><path d="M-34 -16L32 0L-34 16L-20 0Z" fill="#fff"/><path d="M-20 0L32 0L-26 10Z" ${st('var(--plane-2)')}/></g>`;
    h+=`<g id="papers">${[...Array(9)].map(()=>`<g class="pp">${sheet}${plane}</g>`).join('')}</g></g>`;
    h+=`<path d="M-1400 800V700Q-1300 664 -1180 684Q-1080 650 -980 678Q-880 648 -780 680Q-680 652 -580 684Q-480 650 -380 678Q-290 648 -200 680Q-120 668 0 686Q90 650 200 680Q290 646 380 676Q470 650 560 682Q660 652 760 684Q860 650 960 680Q1060 652 1160 688Q1260 662 1360 690Q1460 652 1560 682Q1660 650 1760 684Q1860 654 1960 680Q2060 650 2160 686Q2260 656 2360 684Q2480 660 2600 700V800Z" ${st('var(--cloud)')}/>`;
    svg.innerHTML=h;
    ['sun','room','fA','fB','sA','sB','chalk','scrMap','tray','lise','front','myDesk','pile','armL','armR','handL','handR','headG','zzz'].forEach(id=>parts[id]=svg.querySelector('#'+id));
    rows=[...svg.querySelectorAll('.arow')];dots=[...svg.querySelectorAll('#dots>g')];zs=[...svg.querySelectorAll('#zzz text')];
    papers=[...svg.querySelectorAll('.pp')].map((el,i)=>({el,sh:el.querySelector('.sh'),pl:el.querySelector('.pl'),
      sx:704+((i*13)%26)-12,sy:520-i*1.4,r0:((i*29)%16)-8,
      mx:400+i*50+((i*37)%30),my:262+((i*71)%170),spin:(i%2?1:-1)*(200+i*25),tx:DEST[i][0],ty:DEST[i][1],side:i%2?1:-1}));
  }
  const cl=v=>Math.min(1,Math.max(0,v)),lerp=(a,b,t)=>a+(b-a)*t,eo=t=>1-Math.pow(1-t,3),ei=t=>t*t;
  const f1=v=>v.toFixed(1);
  function setR(el,x,y,w,h){el.setAttribute('x',f1(x));el.setAttribute('y',f1(y));el.setAttribute('width',f1(w));el.setAttribute('height',f1(h))}
  const P=(a,b)=>`${f1(a[0])} ${f1(a[1])}`+(b?'':'');
  let s=0,visible=true,running=false,lastText=-1,sabit=null,indi=false;
  function progress(){if(sabit!==null)return sabit;const rc=sec.getBoundingClientRect();return cl(-rc.top/Math.max(1,sec.offsetHeight-innerHeight))}
  function frame(now){running=false;if(!papers.length)return;const t=RM?0:(now-t0)/1000;s=progress();
    const sl=1-eo(cl((s-.1)/.14));                     // 1: başı sırada uyuyor
    const m=eo(cl((s-.26)/.24));                        // sınıf → amfi
    const zoom=cl((s-.84)/.16),S=1+2.6*ei(zoom);
    parts.room.setAttribute('transform',`translate(${f1(DX+600*(1-S))} ${f1(150*(1-S))}) scale(${S.toFixed(3)})`);
    parts.room.style.opacity=1-cl((zoom-.3)/.7);
    parts.sun.setAttribute('transform',`translate(${f1(SUNX)},${f1(lerp(portrait?150:190,portrait?220:250,s)+ei(cl((s-.78)/.22))*(portrait?340:290))})`);
    // tahta büyüyüp perdeye dönüşür
    const bx=lerp(BRD.x,SCR.x,m),by=lerp(BRD.y,SCR.y,m),bw=lerp(BRD.w,SCR.w,m),bh=lerp(BRD.h,SCR.h,m);
    setR(parts.fA,bx-12,by-12,bw+24,bh+24);setR(parts.fB,bx-12,by-12,bw+24,bh+24);setR(parts.sA,bx,by,bw,bh);setR(parts.sB,bx,by,bw,bh);setR(parts.tray,bx+bw*.18,by+bh+12,bw*.64,8);
    parts.fB.setAttribute('opacity',m.toFixed(3));parts.sB.setAttribute('opacity',m.toFixed(3));parts.tray.setAttribute('opacity',(1-m).toFixed(3));
    parts.chalk.style.opacity=1-cl(m*2.4);parts.scrMap.setAttribute('opacity',cl((s-.4)/.12).toFixed(3));
    // lise sıraları gider, amfi sıraları yükselir
    parts.lise.style.opacity=1-cl(m*1.7);parts.lise.setAttribute('transform',`translate(0 ${f1(m*46)})`);
    rows.forEach((g,i)=>{const k=eo(cl((s-.3-(2-i)*.045)/.16));g.style.opacity=k;g.setAttribute('transform',`translate(0 ${f1((1-k)*60)})`)});
    parts.front.style.opacity=cl(m*1.5);parts.front.setAttribute('transform',`translate(600 0) scale(${lerp(.5,1,m).toFixed(3)} 1) translate(-600 0)`);
    parts.myDesk.style.opacity=1-cl((m-.15)/.45);parts.pile.style.opacity=1-cl((s-.15)/.08);
    // öğrenci: önce uyuyor, sonra doğrulup perdeyi gösteriyor
    const point=eo(cl((s-.56)/.12)),hy=lerp(554,596,sl)+Math.sin(t*1.6)*1.8*sl;
    parts.headG.setAttribute('transform',`translate(600 ${f1(hy)}) rotate(${f1(lerp(0,-11,sl)+Math.sin(t*.9)*1.2*(1-sl))}) scale(1 ${lerp(1,.9,sl).toFixed(3)})`);
    const LS=[548,636],RS=[652,636];
    const LE=[lerp(482,468,sl),lerp(652,584,sl)],LH=[lerp(540,586,sl),lerp(628,578,sl)];
    const RE=[lerp(lerp(718,732,sl),712,point),lerp(lerp(652,584,sl),566,point)],RH=[lerp(lerp(660,614,sl),752,point),lerp(lerp(628,578,sl),470,point)];
    parts.armL.setAttribute('d',`M${P(LS)}L${P(LE)}L${P(LH)}`);parts.armR.setAttribute('d',`M${P(RS)}L${P(RE)}L${P(RH)}`);
    parts.handL.setAttribute('cx',f1(LH[0]));parts.handL.setAttribute('cy',f1(LH[1]));parts.handR.setAttribute('cx',f1(RH[0]));parts.handR.setAttribute('cy',f1(RH[1]));
    parts.zzz.style.opacity=(1-cl((s-.06)/.08)).toFixed(3);
    zs.forEach((z,i)=>{const k=(t*.45+i*.33)%1;z.setAttribute('x',f1(656+i*16+k*14));z.setAttribute('y',f1(536-i*26-k*30));z.style.opacity=(RM?1:Math.sin(k*Math.PI)).toFixed(2)});
    // kâğıtlar havalanır, uçağa döner, perdedeki şehirlere uçar
    papers.forEach((p,i)=>{
      const u=eo(cl((s-.13-i*.012)/.2)),f=cl((s-.46-i*.012)/.08),d=indi?1:cl((s-.57-i*.022)/.2);
      let x,y,rot,sc=1;
      if(d<=0){const cx=lerp(p.sx,p.mx,.3),cy=p.sy-220;const a=1-u;
        x=a*a*p.sx+2*a*u*cx+u*u*p.mx;y=a*a*p.sy+2*a*u*cy+u*u*p.my;
        rot=p.r0+u*p.spin*(1-f)+Math.sin(t*2+i)*6*u*(1-f);y+=Math.sin(t*1.7+i*1.3)*6*u;
        if(f>0)rot=lerp(p.r0+p.spin,-28,eo(f))}
      else{const e=eo(d),cx=(p.mx+p.tx)/2+p.side*90,cy=Math.min(p.my,p.ty)-60,a=1-e;
        x=a*a*p.mx+2*a*e*cx+e*e*p.tx;y=a*a*p.my+2*a*e*cy+e*e*p.ty;
        const dx=2*a*(cx-p.mx)+2*e*(p.tx-cx),dy=2*a*(cy-p.my)+2*e*(p.ty-cy);rot=Math.atan2(dy,dx)*180/Math.PI;sc=lerp(1,.3,e)}
      const sy0=d>0?1:lerp(.16,1,u);
      p.el.setAttribute('transform',`translate(${f1(x)},${f1(y)}) rotate(${f1(rot)}) scale(${sc.toFixed(3)})`);
      p.sh.setAttribute('transform',`scale(${(1-f).toFixed(3)},${sy0.toFixed(3)})`);p.pl.setAttribute('transform',`scale(${eo(f).toFixed(3)})`);
      p.pl.style.opacity=f>0?1:0;p.el.style.opacity=d>=1?0:u>0||d>0?1:0;
      const ds=eo(cl((d-.92)/.08));const [tx,ty]=DEST[i];dots[i].setAttribute('transform',`translate(${f1(tx)} ${f1(ty)}) scale(${(ds*(1+.15*Math.sin(t*3+i))).toFixed(3)})`)});
    const ti=s<.3?0:s<.62?1:2;
    if(ti!==lastText){lastText=ti;$$('.stx').forEach(e=>{const k=+e.dataset.s;e.classList.toggle('on',k===ti);e.classList.toggle('past',k<ti)})}
    $('#hint').style.opacity=s>.04?0:1;
    if(visible&&!RM)kick()}
  function kick(){if(!running){running=true;requestAnimationFrame(frame)}}
  build();
  new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible)kick()}).observe(sec);
  addEventListener('scroll',kick,{passive:true});
  let pw=portrait,lastW=innerWidth;addEventListener('resize',()=>{if((innerWidth/innerHeight<0.95)!==pw||Math.abs(innerWidth-lastW)>80){pw=innerWidth/innerHeight<0.95;lastW=innerWidth;build()}kick()});
  kick();
  return {kick,progress,
    // Kısa hâl: sahne sabit bir karede durur, kâğıt uçaklar perdedeki şehirlere inmiş olur.
    sabitle(v){sabit=v;indi=v!==null;lastText=-1;kick()}};
})();

const sec=$('#sahne'),atla=$('#sahneAtla'),oynat=$('#sahneOynat');
const goruldu=()=>{try{return localStorage.getItem(ANAHTAR)==='1'}catch(e){return false}};
const isaretle=()=>{try{localStorage.setItem(ANAHTAR,'1')}catch(e){/* depolama kapalı: her seferinde tam sahne */}};
let kisa=false,otomatik=0;
function kisaHal(on){kisa=on;sec.classList.toggle('kisa',on);scene.sabitle(on?.8:null);oynat.hidden=!on;atla.hidden=on}
// Sahne sonuna kadar izlenince bir dahaki gelişte kısa hâl.
addEventListener('scroll',()=>{if(kisa)return;const s=scene.progress();atla.hidden=s>.92;if(s>.9)isaretle()},{passive:true});
atla.addEventListener('click',()=>{isaretle();durdur();$('#harita').scrollIntoView({behavior:'auto'})});
// "Tanıtımı oynat": tam sahneye dön ve sayfayı yavaşça kendisi kaydırsın; kullanıcı dokunursa durur.
function durdur(){if(otomatik){cancelAnimationFrame(otomatik);otomatik=0}}
['wheel','touchstart','keydown','pointerdown'].forEach(ev=>addEventListener(ev,e=>{if(!oynat.contains(e.target))durdur()},{passive:true}));
oynat.addEventListener('click',()=>{kisaHal(false);const bas=sec.offsetTop,git=y=>scrollTo({top:y,behavior:'instant'});git(bas);if(RM)return;
  const son=bas+sec.offsetHeight-innerHeight,sure=9000;let t0=null;
  const adim=now=>{if(t0===null)t0=now;const k=Math.min(1,(now-t0)/sure);git(bas+(son-bas)*(k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2));otomatik=k<1?requestAnimationFrame(adim):0};
  otomatik=requestAnimationFrame(adim)});
kisaHal(goruldu());
}
