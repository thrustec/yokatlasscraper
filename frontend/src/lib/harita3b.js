// @ts-nocheck
/*
 * Ana sayfanın haritası (Tasarım 4): three.js ile 3B il haritası, WebGL yoksa düz SVG haritası.
 * Ana sayfa kodundan (homeLegacy.js) olduğu gibi ayrıldı ki "Sıram var" sayfası da kullanabilsin.
 */
import * as THREE from 'three';
import ILCE from '../data/geo/ilceler.json';
import { t as _t, YEREL } from '../i18n';
import { GEO, NAME, ILM, UNIS, P, rng, km } from '../data/ornek/uret.js';

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (n) => Math.round(n).toLocaleString(YEREL);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------------- haritalar: 3B (three.js) ve düz (SVG) ----------------
   create(stage,o) WebGL varsa 3B, yoksa düz harita kurar. İkisi de aynı arayüzü verir:
   setData({vals:{plaka:değer}, hk:değer→0..1, lab:değer→yazı, top:etiket sayısı, bld:üniversite→göster mi, home, arcs, ring:{km}})
   focus({p,name,center:[lat,lon],pins:[{id,lat,lon,name,short,km,v}]}) haritayı o şehre yaklaştırır, unfocus() geri döner.
   o: {mini, ambient, label, tip:p→html, onPick:p→, onUni:(id,el)→, onBack:→, region:(w,h)→[sol,üst,sağ,alt]} */
export const MAPS=(function(){
  const K=10,C=Math.cos(39*Math.PI/180);const pr=(lon,lat)=>[(lon-35.3)*C*K,(lat-38.95)*K];
  const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const RAMP=['--m-r1','--m-r2','--m-r3','--m-r4','--m-r5'];
  const cl=v=>Math.min(1,Math.max(0,v));
  const binOf=k=>k>0?Math.min(4,Math.floor(k*5)):-1;
  function norm(d){const vals=d.vals,ks=Object.keys(vals).map(Number).filter(p=>vals[p]>0);const vs=ks.map(p=>vals[p]);
    const mx=Math.max(1e-9,...vs),mn=Math.min(...vs);const hk=d.hk==='minmax'?(v=>v>0?.06+.94*Math.pow((v-mn)/Math.max(1e-9,mx-mn),1.25):0):(v=>v>0?Math.sqrt(v/mx):0);
    return {hk,order:ks.sort((a,b)=>vals[b]-vals[a]),mx,mn}}
  let GL=false;try{const c=document.createElement('canvas');GL=!!(!!THREE&&(c.getContext('webgl2')||c.getContext('webgl')))}catch(e){}
  const watch=(els,f)=>{const ro=new ResizeObserver(f);els.forEach(e=>e&&ro.observe(e));if(document.fonts)document.fonts.ready.then(f)};
  function tipAt(stage,tip,e,html){const r=stage.getBoundingClientRect();tip.innerHTML=html;tip.hidden=false;let x=e.clientX-r.left+16,y=e.clientY-r.top+16;
    if(x+270>r.width)x=Math.max(4,x-300);if(y+120>r.height)y=Math.max(4,y-130);tip.style.left=x+'px';tip.style.top=y+'px'}
  // k null: kampüsün konumu yaklaşık (koordinat veritabanında yok), uzaklık yazılmaz.
  const kmTxt=k=>k==null?'':k<1?_t("1 km'den az"):fmt(k)+' km';

  /* ---------- şehir görünümü katmanı: il merkezi, kampüs iğneleri, uzaklık çizgileri ve etiketler ---------- */
  const STAR='<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-11l3.2 7 7.8.8-5.9 5.2 1.7 7.6L0 5.8l-6.8 3.8 1.7-7.6-5.9-5.2 7.8-.8z"/></svg>';
  function mkOverlay(stage,o,proj,back,zoom){
    const ov=document.createElement('div');ov.className='cov';ov.hidden=true;
    ov.innerHTML='<svg class="cov-l" aria-hidden="true"></svg><div class="cov-il" aria-hidden="true"></div><div class="cov-in"></div><div class="cov-top"><button type="button" class="cov-back">'+_t('← Türkiye')+'</button><span class="cov-t"></span></div>'+
      '<div class="cov-z" role="group" aria-label="'+_t('Yakınlık')+'"><button type="button" data-z="il" aria-pressed="true">'+_t('Tüm il')+'</button><button type="button" data-z="m" aria-pressed="false">'+_t('Merkez')+'</button></div>';
    stage.appendChild(ov);const LS=ov.querySelector('.cov-l'),IN=ov.querySelector('.cov-in'),IL=ov.querySelector('.cov-il');let info=null,IW=[];
    ov.querySelector('.cov-back').onclick=back;
    const zb=[...ov.querySelectorAll('.cov-z button')];const zset=m=>zb.forEach(b=>b.setAttribute('aria-pressed',b.dataset.z===m));
    zb.forEach(b=>b.onclick=()=>{if(b.getAttribute('aria-pressed')==='true')return;zset(b.dataset.z);if(zoom)zoom(b.dataset.z)});
    ov.addEventListener('click',e=>{const b=e.target.closest('[data-u]');if(b&&o.onUni)o.onUni(+b.dataset.u,b)});
    const hl=u=>ov.querySelectorAll('.uhl').forEach(x=>x.classList.remove('uhl'))||(u!=null&&ov.querySelectorAll(`[data-u="${u}"]`).forEach(x=>x.classList.add('uhl')));
    ov.addEventListener('pointerover',e=>{const b=e.target.closest('[data-u]');hl(b?b.dataset.u:null)});
    ov.addEventListener('focusin',e=>{const b=e.target.closest('[data-u]');hl(b?b.dataset.u:null)});
    function set(i){info=i;zset(i.mode||'il');ov.querySelector('.cov-t').textContent=i.name;const NL=Math.min(i.pins.length,stage.clientWidth<600||o.mini?4:8);
      // ilçe adları (nüfusa göre sıralı) ve komşu iller; çakışanlar gizlenir
      const D=(typeof ILCE!=='undefined'&&ILCE[i.p])||{n:[]};
      info.names=D.n.map(n=>({t:n[0],lat:n[2]/1000,lon:n[1]/1000})).concat(GEO.filter(g=>g.p!==i.p).map(g=>({t:g.n,lat:ILM[g.p][0],lon:ILM[g.p][1],nb:1})));
      IL.innerHTML=info.names.map(n=>`<span class="ilc${n.nb?' nb':''}">${esc(n.t)}</span>`).join('');IW=[];
      IN.innerHTML=`<div class="cstar">${STAR}<span>${_t('İl merkezi')}</span></div>`+
        i.pins.map((q,k)=>`<button type="button" class="cpin${q.v?' v':''}" data-u="${q.id}" style="--k:${Math.min(k,14)}" aria-label="${esc(q.km==null?q.name:_t('{ad}, il merkezine {km}',{ad:q.name,km:kmTxt(q.km)}))}" title="${esc(q.short)}${q.km==null?'':' · '+kmTxt(q.km)}"></button>`).join('')+
        i.pins.slice(0,NL).map(q=>`<button type="button" class="clab${q.v?' v':''}" data-u="${q.id}" tabindex="-1" aria-hidden="true"><b>${esc(q.short)}</b>${q.km==null?'':`<span class="num">${q.km<1?'<1':fmt(q.km)} km</span>`}</button>`).join('')}
    function layout(){if(!info)return;const w=stage.clientWidth,h=stage.clientHeight;const c=proj(info.center[0],info.center[1]);
      IN.querySelector('.cstar').style.transform=`translate(${c[0].toFixed(1)}px,${c[1].toFixed(1)}px)`;
      const pins=IN.querySelectorAll('.cpin'),labs=IN.querySelectorAll('.clab');
      const P=info.pins.map((q,k)=>{const s=proj(q.lat,q.lon);pins[k].style.transform=`translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`;return {q,x:s[0],y:s[1]}});
      let svg=P.map(p=>`<path class="d" data-u="${p.q.id}" d="M${c[0].toFixed(1)} ${c[1].toFixed(1)}L${p.x.toFixed(1)} ${p.y.toFixed(1)}"/>`).join('');
      const LB=P.slice(0,labs.length);LB.forEach((p,k)=>p.el=labs[k]);
      const xs=P.map(p=>p.x).concat(c[0]);const mid=(Math.min(...xs)+Math.max(...xs))/2;
      const A=LB.filter(p=>p.x<mid),B=LB.filter(p=>p.x>=mid);
      while(A.length>B.length+1){A.sort((a,b)=>a.x-b.x);B.push(A.pop())}
      while(B.length>A.length+1){B.sort((a,b)=>b.x-a.x);A.push(B.pop())}
      const gap=o.mini?30:36,top=52,bot=h-54;
      [[A,-1],[B,1]].forEach(([G,side])=>{if(!G.length)return;G.sort((a,b)=>a.y-b.y);const ys=G.map(p=>p.y);
        for(let k=1;k<ys.length;k++)ys[k]=Math.max(ys[k],ys[k-1]+gap);
        const over=ys[ys.length-1]-(bot-gap/2);if(over>0)for(let k=0;k<ys.length;k++)ys[k]-=over;
        for(let k=0;k<ys.length;k++)ys[k]=Math.max(ys[k],top+gap/2+k*gap);
        const ex=side<0?Math.min(...G.map(p=>p.x))-(o.mini?22:34):Math.max(...G.map(p=>p.x))+(o.mini?22:34);
        G.forEach((p,k)=>{const lw=p.el.offsetWidth,lh=p.el.offsetHeight;let x=side<0?ex-lw:ex;x=Math.max(4,Math.min(w-lw-4,x));const y=ys[k];
          p.el.style.transform=`translate(${x.toFixed(1)}px,${(y-lh/2).toFixed(1)}px)`;const ax=side<0?x+lw:x;
          svg+=`<path class="ld" data-u="${p.q.id}" d="M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${(ax-side*10).toFixed(1)} ${y.toFixed(1)}L${ax.toFixed(1)} ${y.toFixed(1)}"/>`})});
      LS.innerHTML=svg;names(w,h,c,P,LB)}
    function names(w,h,c,P,LB){const els=IL.children;if(!els.length)return;
      if(!IW.length||!IW[0][0])IW=[...els].map(e=>[e.offsetWidth,e.offsetHeight]);
      const B=[[c[0]-16,c[1]-16,c[0]+16,c[1]+34]].concat(P.map(p=>[p.x-12,p.y-12,p.x+12,p.y+12]));
      LB.forEach(p=>{const r=p.el.getBoundingClientRect(),s=stage.getBoundingClientRect();B.push([r.left-s.left-4,r.top-s.top-4,r.right-s.left+4,r.bottom-s.top+4])});
      const tb=ov.querySelector('.cov-top').getBoundingClientRect(),zr=ov.querySelector('.cov-z').getBoundingClientRect(),sr=stage.getBoundingClientRect();
      [tb,zr].forEach(r=>B.push([r.left-sr.left-6,r.top-sr.top-6,r.right-sr.left+6,r.bottom-sr.top+6]));
      let shown=0,nbs=0;const max=o.mini||w<600?7:16;
      info.names.forEach((n,k)=>{const el=els[k],[ew,eh]=IW[k];let vis=false;
        if(shown<max&&!(n.nb&&nbs>=6)){const s=proj(n.lat,n.lon),b=[s[0]-ew/2-3,s[1]-eh/2-2,s[0]+ew/2+3,s[1]+eh/2+2];
          if(b[0]>4&&b[2]<w-4&&b[1]>4&&b[3]<h-4&&!B.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1])){vis=true;B.push(b);shown++;if(n.nb)nbs++;el.style.transform=`translate(${(s[0]-ew/2).toFixed(1)}px,${(s[1]-eh/2).toFixed(1)}px)`}}
        el.classList.toggle('on',vis)})}
    return {set,layout,show(){if(!info)return;ov.hidden=false;requestAnimationFrame(()=>ov.classList.add('on'))},hide(){ov.classList.remove('on');ov.hidden=true},clear(){info=null;IN.innerHTML='';LS.innerHTML='';IL.innerHTML='';IW=[]},get info(){return info}}}
  // ilçe sınırları: [başlangıç boylam·1000, enlem·1000, farklar...] dizilerini [[lon,lat],...] çizgilerine çevir
  const ilceLines=p=>{const D=typeof ILCE!=='undefined'&&ILCE[p];if(!D)return [];return D.l.map(a=>{let x=a[0],y=a[1];const q=[[x/1000,y/1000]];for(let i=2;i<a.length;i+=2){x+=a[i];y+=a[i+1];q.push([x/1000,y/1000])}return q})};
  // merkez görünümü: il merkezi ve ona 40 km'den yakın kampüsleri saran daire (birim: harita birimi)
  function cluster(I){const pts=[I.center].concat(I.pins.filter(q=>!(q.km>40)).map(q=>[q.lat,q.lon])).map(([la,lo])=>pr(lo,la));
    let b=[1e9,-1e9,1e9,-1e9];pts.forEach(([x,y])=>{b=[Math.min(b[0],x),Math.max(b[1],x),Math.min(b[2],y),Math.max(b[3],y)]});const cx=(b[0]+b[1])/2,cy=(b[2]+b[3])/2;
    const rad=Math.max(...pts.map(([x,y])=>Math.hypot(x-cx,y-cy)));return {cx,cy,vr:Math.max(rad*1.18+.12,(I.r||6)*.09*1.15,.6)}}

  /* ---------- düz harita ---------- */
  function make2D(stage,o){const NS='http://www.w3.org/2000/svg';const tip=stage.querySelector('.tip');
    const svg=document.createElementNS(NS,'svg');const VB0=[-80,-36,160,72];let VB=VB0.slice();
    svg.setAttribute('viewBox',VB.join(' '));svg.setAttribute('role','img');svg.setAttribute('aria-label',o.label||_t('Türkiye haritası'));svg.classList.add('flat');
    const P2=(lon,lat)=>{const [x,y]=pr(lon,lat);return [x,-y]};
    svg.innerHTML=`<g class="pv2">${GEO.map(g=>`<path data-p="${g.p}" d="${g.g.map(r=>{let s='';for(let i=0;i<r.length;i+=2){const [x,y]=P2(r[i],r[i+1]);s+=(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)}return s+'Z'}).join('')}"/>`).join('')}</g><g class="ilc2"></g><g class="arcs2"></g><g class="lab2"></g>`;
    stage.insertBefore(svg,stage.firstChild);
    let FC=null;
    svg.addEventListener('click',e=>{const t=e.target.closest('[data-p]');if(t&&o.onPick&&!(FC&&+t.dataset.p===FC.p))o.onPick(+t.dataset.p)});
    svg.addEventListener('mousemove',e=>{const t=e.target.closest('[data-p]');if(t&&o.tip&&!(FC&&+t.dataset.p===FC.p))tipAt(stage,tip,e,o.tip(+t.dataset.p));else tip.hidden=true});
    svg.addEventListener('mouseleave',()=>tip.hidden=true);
    const proj=(lat,lon)=>{const [x,y]=P2(lon,lat);const m=svg.getScreenCTM(),s=stage.getBoundingClientRect();return m?[m.a*x+m.c*y+m.e-s.left,m.b*x+m.d*y+m.f-s.top]:[0,0]};
    const ov=mkOverlay(stage,o,proj,()=>{if(o.onBack)o.onBack();else api.unfocus()},m=>{if(!FC)return;FC.mode=m;animVB(target(),()=>ov.layout(),true)});
    watch([stage],()=>{if(o.region){const [L,T,R,B]=o.region(stage.clientWidth,stage.clientHeight);Object.assign(svg.style,{left:L+'px',top:T+'px',width:(R-L)+'px',height:(B-T)+'px'})}if(FC){refit(true)}});
    let D=null;const mob=()=>stage.clientWidth<600;
    let base=VB0;
    function setData(d){D=d;const {hk,order}=norm(d);
      const prev=base;base=VB0;
      if(d.fit&&d.home!=null&&d.ring){const [hx,hy]=P2(ILM[d.home][1],ILM[d.home][0]),rr=d.ring.km/11.1*1.3;let W=Math.max(44,2*rr),H=2*rr;const rc=svg.getBoundingClientRect(),asp=(rc.width||4)/(rc.height||2);if(W/H<asp)W=H*asp;else H=W/asp;
        if(W<VB0[2]&&H<VB0[3])base=[hx-W/2,hy-H/2,W,H]}
      const k=base[2]/VB0[2];if(!FC&&prev.join()!==base.join())animVB(base);
      svg.querySelectorAll('.pv2 path').forEach(el=>{const p=+el.dataset.p,b=binOf(hk(d.vals[p]||0));el.style.fill=p===d.home?'var(--blue)':d.yok&&d.yok.has(p)?'var(--m-yok)':b<0?'var(--m-top)':`var(${RAMP[b]})`});
      const A=svg.querySelector('.arcs2');A.innerHTML='';
      if(d.home!=null&&d.ring){const [hx,hy]=P2(ILM[d.home][1],ILM[d.home][0]);A.innerHTML=`<circle class="ring2" cx="${hx.toFixed(2)}" cy="${hy.toFixed(2)}" r="${(d.ring.km/11.1).toFixed(2)}"/>`}
      if(d.home!=null&&d.arcs){const [hx,hy]=P2(ILM[d.home][1],ILM[d.home][0]);
        A.innerHTML+=order.filter(p=>p!==d.home).slice(0,24).map((p,i)=>{const [x,y]=P2(ILM[p][1],ILM[p][0]);const mxp=(hx+x)/2,myp=(hy+y)/2-Math.hypot(x-hx,y-hy)*0.3;
          return `<path id="a2_${o.uid}_${i}" d="M${hx} ${hy} Q${mxp.toFixed(1)} ${myp.toFixed(1)} ${x} ${y}" class="arc2" style="stroke-width:${(.3*k).toFixed(3)};stroke-dasharray:${(.6*k).toFixed(3)} ${(1.2*k).toFixed(3)}"/>`+(i<12&&!RM?`<path d="M${-1.8*k} ${-.9*k}L${1.8*k} 0L${-1.8*k} ${.9*k}L${-1.1*k} 0Z" class="pl2"><animateMotion dur="${(3+i*.35).toFixed(1)}s" repeatCount="indefinite" rotate="auto"><mpath href="#a2_${o.uid}_${i}"/></animateMotion></path>`:'')}).join('')}
      const lab=(d.home!=null?[d.home]:[]).concat(order.filter(p=>p!==d.home).slice(0,mob()?3:(d.top||5)));
      svg.querySelector('.lab2').innerHTML=lab.map(p=>{const [x,y]=P2(ILM[p][1],ILM[p][0]);return `<text x="${x}" y="${y-2*k}" text-anchor="middle" font-size="${(mob()?5:3.2)*k}" style="stroke-width:${(.8*k).toFixed(3)}px">${esc(NAME[p])}${p===d.home?'':' '+(d.lab?d.lab(d.vals[p]):fmt(d.vals[p]))}</text>`}).join('')}
    let anim=0;
    function animVB(to,done,live){const from=VB.slice(),t0=performance.now(),dur=RM?0:950,id=++anim;
      (function f(now){if(id!==anim)return;const k=dur?Math.min(1,(now-t0)/dur):1,e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;VB=from.map((a,i)=>a+(to[i]-a)*e);svg.setAttribute('viewBox',VB.map(n=>n.toFixed(3)).join(' '));
        if(live)ov.layout();if(k<1)requestAnimationFrame(f);else if(done)done()})(performance.now())}
    // hedef görünüm: ilin tamamı ya da kampüslerin toplandığı merkez; üstteki düğmeler ve alttaki seçici için kenar payı bırakılır
    function target(){let b=[1e9,-1e9,1e9,-1e9];
      if(FC.mode==='m'){const k=cluster(FC);b=[k.cx-k.vr,k.cx+k.vr,-k.cy-k.vr,-k.cy+k.vr]}
      else GEO.find(q=>q.p===FC.p).g.forEach(r=>{for(let i=0;i<r.length;i+=2){const [x,y]=P2(r[i],r[i+1]);b=[Math.min(b[0],x),Math.max(b[1],x),Math.min(b[2],y),Math.max(b[3],y)]}});
      const rc=svg.getBoundingClientRect(),rw=rc.width||400,rh=rc.height||200,pd=[14,56,14,48],aw=rw-pd[0]-pd[2],ah=rh-pd[1]-pd[3];
      const s=Math.max((b[1]-b[0])/aw,(b[3]-b[2])/ah)*1.04,cx=(b[0]+b[1])/2,cy=(b[2]+b[3])/2;
      return [cx-(pd[0]+aw/2)*s,cy-(pd[1]+ah/2)*s,rw*s,rh*s]}
    function refit(quick){if(!FC)return;const t=target();if(quick){anim++;VB=t;svg.setAttribute('viewBox',t.map(n=>n.toFixed(3)).join(' '));ov.layout()}else animVB(t,()=>{ov.show();ov.layout()})}
    const api={setData,retheme(){if(D)setData(D)},webgl:false,
      focus(info){FC=info;FC.mode=info.mode||'il';tip.hidden=true;svg.classList.add('foc');svg.querySelectorAll('.pv2 path').forEach(el=>{const s=+el.dataset.p===info.p;el.classList.toggle('sel',s);if(s)el.parentNode.appendChild(el)});
        svg.querySelector('.ilc2').innerHTML=`<path d="${ilceLines(info.p).map(q=>q.map(([lo,la],i)=>{const [x,y]=P2(lo,la);return (i?'L':'M')+x.toFixed(3)+' '+y.toFixed(3)}).join('')).join('')}"/>`;
        ov.hide();ov.set(info);refit(false)},
      unfocus(){if(!FC)return;FC=null;ov.hide();ov.clear();svg.classList.remove('foc');svg.querySelector('.ilc2').innerHTML='';animVB(base)},get focused(){return FC?FC.p:null}};
    return api}

  /* ---------- 3B harita ---------- */
  const SLAB=1.1;let GEOM=null;
  function geom(){if(GEOM)return GEOM;GEOM={};
    GEO.forEach(g=>{const shapes=g.g.map(r=>{const pts=[];for(let i=0;i<r.length;i+=2){const [x,y]=pr(r[i],r[i+1]);pts.push(new THREE.Vector2(x,y))}return new THREE.Shape(pts)});
      const a=[];g.g.forEach(r=>{for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length;const [x1,y1]=pr(r[i],r[i+1]),[x2,y2]=pr(r[j],r[j+1]);a.push(x1,y1,SLAB+.02,x2,y2,SLAB+.02)}});
      const ln=new THREE.BufferGeometry();ln.setAttribute('position',new THREE.Float32BufferAttribute(a,3));
      GEOM[g.p]={ex:new THREE.ExtrudeGeometry(shapes,{depth:SLAB,bevelEnabled:false}),ln,cx:pr(ILM[g.p][1],ILM[g.p][0])[0]}});
    const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute([1,0,0,-1,.78,.14,-.78,0,0, 1,0,0,-.78,0,0,-1,-.78,.14, 1,0,0,-.78,0,0,-.92,0,-.36],3));pg.computeVertexNormals();
    const bg=new THREE.BoxGeometry(.42,.42,1);bg.translate(0,0,.5);
    GEOM.plane=pg;GEOM.box=bg;
    let BX=[1e9,-1e9,1e9,-1e9];GEO.forEach(g=>g.g.forEach(r=>{for(let i=0;i<r.length;i+=2){const [x,y]=pr(r[i],r[i+1]);BX=[Math.min(BX[0],x),Math.max(BX[1],x),Math.min(BX[2],-y),Math.max(BX[3],-y)]}}));GEOM.BX=BX;
    const HP=[];GEO.forEach(g=>g.g.forEach(r=>{for(let i=0;i<r.length;i+=8){const [x,y]=pr(r[i],r[i+1]);HP.push([x,-y])}}));GEOM.HP=HP;
    return GEOM}
  const ease=k=>1-Math.pow(1-k,3),back=k=>{const c=1.5;return 1+(c+1)*Math.pow(k-1,3)+c*Math.pow(k-1,2)};
  function make3D(stage,o){const G=geom();const labels=stage.querySelector('.labels'),tip=stage.querySelector('.tip');
    const canvas=document.createElement('canvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label',o.label||_t('Türkiye haritası'));stage.insertBefore(canvas,stage.firstChild);
    const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0x000000,0);
    const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(30,1,.2,4000);
    const amb=new THREE.AmbientLight(0xffffff,.8);const dl=new THREE.DirectionalLight(0xffffff,.5);dl.position.set(-60,140,90);scene.add(amb,dl);
    const grp=new THREE.Group();grp.rotation.x=-Math.PI/2;scene.add(grp);
    const col=n=>new THREE.Color(css(n));let CTOP,CSIDE,CHOV,CR,PCOL,CSEL,CDIM,CYOK;
    const readCols=()=>{CTOP=col('--m-top');CSIDE=col('--m-side');CHOV=col('--m-hover');CR=RAMP.map(col);PCOL=col('--plane');CSEL=col('--m-sel');CDIM=col('--m-dim');CYOK=col('--m-yok')};readCols();
    const lineMat=new THREE.LineBasicMaterial({color:col('--m-line')});
    const meshes={},list=[];
    GEO.forEach(g=>{const s=G[g.p];const m=new THREE.Mesh(s.ex,[new THREE.MeshLambertMaterial({color:CTOP.clone()}),new THREE.MeshLambertMaterial({color:CSIDE.clone()})]);
      m.add(new THREE.LineSegments(s.ln,lineMat));m.userData={p:g.p,x:s.cx,col:CTOP.clone(),h:RM?1:.02,a:null};m.scale.z=m.userData.h;grp.add(m);meshes[g.p]=m;list.push(m)});
    // kampüsler: her üniversite küçük bir bina, ilin tepesinde durur
    const bmat=new THREE.MeshLambertMaterial({color:0xffffff});const bld=new THREE.InstancedMesh(G.box,bmat,UNIS.length);grp.add(bld);
    const BI=UNIS.map((u,i)=>{const [x,y]=pr(u.lon,u.lat);const r=rng(u.id*17+3);return {i,p:u.p,x,y,h:(o.mini?.5:.8)+(u.pre<-.1?.9:0)+r()*.6,v:u.v,s:0,sT:0}});
    const paintB=()=>{const a=col('--bld'),b=col('--bld-v');BI.forEach((q,i)=>bld.setColorAt(i,q.v?b:a));bld.instanceColor.needsUpdate=true};paintB();
    const M4=new THREE.Matrix4(),Q0=new THREE.Quaternion(),S=new THREE.Vector3(),T=new THREE.Vector3();
    function placeB(dt){let busy=false;const kk=RM?1:1-Math.exp(-dt*8);BI.forEach((q,i)=>{const d=q.sT-q.s;if(Math.abs(d)>.002){q.s+=d*kk;busy=true}else q.s=q.sT;
      const vs=q.s<.01?0:1;S.set(vs,vs,Math.max(.001,q.h*q.s));T.set(q.x,q.y,SLAB*meshes[q.p].userData.h);M4.compose(T,Q0,S);bld.setMatrixAt(i,M4)});bld.instanceMatrix.needsUpdate=true;return busy}
    // kâğıt uçaklar: iniş yapanlar ve (büyük haritada) etrafta dolaşanlar
    const pm=()=>new THREE.MeshLambertMaterial({color:PCOL,side:THREE.DoubleSide,transparent:true,opacity:0});
    const landers=[...Array(8)].map(()=>{const m=new THREE.Mesh(G.plane,pm());m.scale.setScalar(o.mini?1.1:1.5);grp.add(m);m.userData.f=null;return m});
    const flyers=o.ambient&&!RM?[[-34,8,40,14,9,.045,0],[30,-6,46,18,11,-.035,2],[4,4,70,26,15,.025,4]].map(a=>{const m=new THREE.Mesh(G.plane,pm());m.scale.setScalar(1.3);grp.add(m);m.userData.o=a;return m}):[];
    const X1=new THREE.Vector3(1,0,0),TG=new THREE.Vector3(),PV=new THREE.Vector3();
    // şehir dokusu (temsilî): il merkezinin çevresinde küçük bloklar, yollar, kampüs binaları
    const TN=900,KM=.09;const town=new THREE.InstancedMesh(G.box,new THREE.MeshLambertMaterial({color:0xffffff}),TN);town.setColorAt(0,new THREE.Color(1,1,1));town.count=0;town.frustumCulled=false;grp.add(town);
    const urbanMat=new THREE.MeshLambertMaterial({color:col('--urban')}),roadMat=new THREE.LineBasicMaterial({color:col('--road')});
    let urban=null,roads=null,TB=[],tg=0,tgT=0;
    // il sınırının içinde mi (deniz ve komşu iller şehir dokusuna girmesin)
    function inProv(p){const RG=GEO.find(g=>g.p===p).g.map(r=>{const a=[];for(let i=0;i<r.length;i+=2)a.push(pr(r[i],r[i+1]));return a});
      return (x,y)=>{let c=false;RG.forEach(a=>{for(let i=0,j=a.length-1;i<a.length;j=i++){const [xi,yi]=a[i],[xj,yj]=a[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}});return c}}
    function buildTown(info){clearTown();const r=rng(info.p*131+7);const [cx,cy]=pr(info.center[1],info.center[0]);const z0=SLAB+.004,R=Math.max(3,info.r||6)*KM;const IN=inProv(info.p);
      // kentsel alan: düzensiz bir leke, il sınırında kesilir
      const sh=new THREE.Shape();for(let i=0;i<=40;i++){const a=i/40*Math.PI*2,rr0=R*(1.05+.18*Math.sin(a*3+info.p)+.1*Math.sin(a*5+info.p*2));let rr=.22*R;for(let k=12;k>=1;k--){const q=rr0*k/12;if(IN(cx+Math.cos(a)*q,cy+Math.sin(a)*q)){rr=Math.max(rr,q);break}}
        const x=cx+Math.cos(a)*rr,y=cy+Math.sin(a)*rr;i?sh.lineTo(x,y):sh.moveTo(x,y)}
      urban=new THREE.Mesh(new THREE.ShapeGeometry(sh),urbanMat);urban.position.z=z0-.003;grp.add(urban);
      // yollar: merkezden dışarı ve bir çevre yolu
      const a=[];const N=6+Math.floor(r()*3);for(let k=0;k<N;k++){let ang=k/N*Math.PI*2+r()*.5,x=cx,y=cy;for(let s=1;s<=6;s++){ang+=(r()-.5)*.35;const nx=x+Math.cos(ang)*R*.3,ny=y+Math.sin(ang)*R*.3;if(!IN(nx,ny))break;a.push(x,y,z0,nx,ny,z0);x=nx;y=ny}}
      for(let i=0;i<36;i++){const a1=i/36*Math.PI*2,a2=(i+1)/36*Math.PI*2,rr=R*.62;const x1=cx+Math.cos(a1)*rr,y1=cy+Math.sin(a1)*rr*.9,x2=cx+Math.cos(a2)*rr,y2=cy+Math.sin(a2)*rr*.9;if(IN(x1,y1)&&IN(x2,y2))a.push(x1,y1,z0,x2,y2,z0)}
      const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(a,3));roads=new THREE.LineSegments(lg,roadMat);grp.add(roads);
      // bloklar: merkeze yakın daha sık ve daha yüksek
      TB=[];const cw=col('--town'),cy2=col('--urban'),cb=col('--bld'),cv=col('--bld-v');
      for(let i=0;i<320;i++){const ang=r()*Math.PI*2,d=Math.pow(r(),.75)*R,k=1-d/R;TB.push({x:cx+Math.cos(ang)*d,y:cy+Math.sin(ang)*d*.92,w:(.32+r()*.42)*KM*(1+.5*k)*Math.max(1,R/(8*KM))**.5,h:(.1+r()*.22+k*k*r()*.75)*KM*Math.max(1,R/(8*KM))**.5,d:d/R,c:r()<.15?cy2:cw})}
      info.pins.slice(0,60).forEach(q=>{const [px,py]=pr(q.lon,q.lat);for(let j=0;j<5;j++){const ang=r()*Math.PI*2,d=r()*.28*KM;TB.push({x:px+Math.cos(ang)*d,y:py+Math.sin(ang)*d,w:(.3+r()*.2)*KM,h:(.3+r()*.4)*KM,d:Math.hypot(px-cx,py-cy)/R*.6,c:q.v?cv:cb})}});
      TB=TB.filter(b=>IN(b.x,b.y)).slice(0,TN);town.count=TB.length;TB.forEach((b,i)=>town.setColorAt(i,b.c));town.instanceColor.needsUpdate=true;tg=0;tgT=1;placeTown()}
    function placeTown(){TB.forEach((b,i)=>{const k=RM?1:cl((tg-b.d*.45)/.55);S.set(k>0?b.w/.42:0,k>0?b.w/.42:0,Math.max(.0005,b.h*back(k)));T.set(b.x,b.y,SLAB+.004);M4.compose(T,Q0,S);town.setMatrixAt(i,M4)});town.instanceMatrix.needsUpdate=true}
    function clearTown(){town.count=0;TB=[];tg=tgT=0;if(urban){grp.remove(urban);urban.geometry.dispose();urban=null}if(roads){grp.remove(roads);roads.geometry.dispose();roads=null}}
    // etiketler
    let labs=[];
    function buildLabels(order,d){labels.innerHTML='';labs=[];
      order.slice(0,stage.clientWidth<600?3:(d.top||5)).forEach(p=>{const el=document.createElement('div');el.className='ml';el.innerHTML=`${esc(NAME[p])}<i class="num">${d.lab?d.lab(d.vals[p]):fmt(d.vals[p])}</i>`;el.style.opacity=0;labels.appendChild(el);
        const [x,y]=pr(ILM[p][1],ILM[p][0]);labs.push({el,p,v:new THREE.Vector3(x,y,0)})})}
    const V=new THREE.Vector3();let labShow=0;
    function placeLabels(now){const w=stage.clientWidth,h=stage.clientHeight;const boxes=[];const show=now>labShow&&!FC;
      labs.forEach(l=>{if(!l.w){l.w=l.el.offsetWidth;l.h=l.el.offsetHeight}
        V.copy(l.v);V.z=SLAB*meshes[l.p].userData.h+.9;grp.localToWorld(V);V.project(cam);const x=(V.x*.5+.5)*w,y=(-V.y*.5+.5)*h;
        let vis=V.z<1&&x>l.w/2&&x<w-l.w/2&&y>l.h+6&&y<h;const b=[x-l.w/2-4,y-l.h-12,x+l.w/2+4,y];
        if(vis&&boxes.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1]))vis=false;if(vis)boxes.push(b);
        l.el.style.opacity=vis&&show?1:0;l.el.style.transform=`translate(${(x-l.w/2).toFixed(1)}px,${(y-l.h-10).toFixed(1)}px)`})}
    // kamera: haritayı (ya da seçilen şehri) verilen alana sığdır
    let yawPtr=0,yawA=0,tgt=new THREE.Vector3(),tgtT=new THREE.Vector3(),dist=200,distT=200;const EL=52*Math.PI/180;const BX=G.BX;
    const CN=[];G.HP.forEach(([x,z])=>[0,o.mini?2.6:3.6].forEach(y=>CN.push(new THREE.Vector3(x,y,z))));
    const fc=new THREE.PerspectiveCamera(30,1,.2,4000);
    function resize(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return false;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();fc.aspect=w/h;fc.updateProjectionMatrix();return true}
    function fitPts(pts,t,it,foc){const w=stage.clientWidth,h=stage.clientHeight,tv=Math.tan(fc.fov*Math.PI/360);let [L,Tp,R,B]=o.region?o.region(w,h):[10,30,w-10,h-10];let d=200;
      if(foc){L=Math.max(L,14);R=Math.min(R,w-14);Tp=Math.max(Tp,58);B=Math.min(B,h-50)}
      for(let k=0;k<it;k++){fc.position.set(t.x,t.y+d*Math.sin(EL),t.z+d*Math.cos(EL));fc.lookAt(t);fc.updateMatrixWorld();
        let a=[1e9,-1e9,1e9,-1e9];pts.forEach(c=>{PV.copy(c).project(fc);const x=(PV.x*.5+.5)*w,y=(-PV.y*.5+.5)*h;a=[Math.min(a[0],x),Math.max(a[1],x),Math.min(a[2],y),Math.max(a[3],y)]});
        const sc=Math.max((a[1]-a[0])/(R-L),(a[3]-a[2])/(B-Tp))*1.02;const ppu=h/(2*tv*d);
        t.x-=((L+R)/2-(a[0]+a[1])/2)/ppu;t.z-=((Tp+B)/2-(a[2]+a[3])/2)/(ppu*Math.sin(EL));d*=sc}
      return {t,d,ppu:h/(2*tv*d)}}
    // şehir görünümü: ilin tamamı (sınır noktaları) ya da kampüslerin toplandığı merkez
    function cityFit(){const I=FC.info,top=SLAB;const cs=[];
      if(FC.mode==='m'){const {cx,cy,vr}=cluster(I);for(let k=0;k<32;k++){const a=k/32*Math.PI*2;cs.push(new THREE.Vector3(cx+Math.cos(a)*vr,top,-(cy+Math.sin(a)*vr)))}}
      else GEO.find(g=>g.p===FC.p).g.forEach(r=>{for(let i=0;i<r.length;i+=4){const [x,y]=pr(r[i],r[i+1]);cs.push(new THREE.Vector3(x,top,-y),new THREE.Vector3(x,0,-y))}});
      let c=[0,0,0];cs.forEach(v=>{c[0]+=v.x/cs.length;c[2]+=v.z/cs.length});
      return fitPts(cs,new THREE.Vector3(c[0],top,c[2]),9,true)}
    function fit(keep){if(!resize())return;const f=FC?cityFit():fitPts(CN,new THREE.Vector3((BX[0]+BX[1])/2,0,(BX[2]+BX[3])/2),5);tgtT.copy(f.t);distT=f.d;if(FC&&!keep){FC.ready=false;FC.t0=performance.now()}}
    function placeCam(t,dt){yawA+=(((FC?0:yawPtr)+(RM||o.mini||FC?0:Math.sin(t*.12)*1.8))-yawA)*(RM?1:1-Math.exp(-dt*5));const yw=yawA*Math.PI/180;
      cam.position.set(tgt.x+Math.sin(yw)*dist*Math.cos(EL),tgt.y+dist*Math.sin(EL),tgt.z+Math.cos(yw)*dist*Math.cos(EL));cam.lookAt(tgt)}
    let started=false,FC=null;
    // şehir görünümü
    const PJ=new THREE.Vector3();
    const proj=(lat,lon)=>{const [x,y]=pr(lon,lat);PJ.set(x,y,SLAB*(FC?meshes[FC.p].userData.h:1)+.03);grp.updateMatrixWorld();grp.localToWorld(PJ);PJ.project(cam);return [(PJ.x*.5+.5)*stage.clientWidth,(-PJ.y*.5+.5)*stage.clientHeight]};
    const ov=mkOverlay(stage,o,proj,()=>{if(o.onBack)o.onBack();else api.unfocus()},m=>{if(!FC)return;FC.mode=m;stage.classList.toggle('zin',m==='m');fit(FC.ready);kick(2500)});
    watch([stage],()=>{fit();if(!started){tgt.copy(tgtT);dist=distT}labs.forEach(l=>l.w=0);kick(1200)});
    // seçim
    const ray=new THREE.Raycaster(),mv=new THREE.Vector2();let hover=null;
    function pickAt(e){const r=canvas.getBoundingClientRect();mv.x=((e.clientX-r.left)/r.width)*2-1;mv.y=-((e.clientY-r.top)/r.height)*2+1;ray.setFromCamera(mv,cam);const hit=ray.intersectObjects(list,false)[0];return hit?hit.object.userData.p:null}
    canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;if(!o.mini)yawPtr=((e.clientX/innerWidth)-.5)*5;let p=pickAt(e);if(FC&&p===FC.p)p=null;hover=p;
      if(p&&o.tip)tipAt(stage,tip,e,o.tip(p));else tip.hidden=true;canvas.style.cursor=p?'pointer':'default';kick(600)});
    canvas.addEventListener('pointerleave',()=>{hover=null;tip.hidden=true;kick(600)});
    canvas.addEventListener('click',e=>{const p=pickAt(e);if(p&&o.onPick&&!(FC&&p===FC.p)){tip.hidden=true;o.onPick(p)}});
    // veri
    let D=null,first=true;
    function apply(now){const d=D;const {hk,order}=norm(d);const rank={};order.forEach((p,i)=>rank[p]=i);
      const H=o.mini?4.2:6.5,NL=Math.min(landers.length,order.length,o.mini?4:8);const intro=first;first=false;
      const base=intro?1500:250;
      // önce kâğıt uçaklar en yüksek şehirlere iner, ardından o şehir yükselir
      landers.forEach((m,i)=>{const p=order[i];if(i>=NL||RM){m.userData.f=null;m.material.opacity=0;return}
        const [x,y]=pr(ILM[p][1],ILM[p][0]);const sx=x-26-i*3,sy=y+30+(i%3)*6;
        m.userData.f={a:new THREE.Vector3(sx,sy,30),c:new THREE.Vector3((sx+x)/2+8,(sy+y)/2+6,24),b:new THREE.Vector3(x,y,0),p,t0:now+base+i*140,dur:1100}});
      list.forEach(m=>{const u=m.userData,p=u.p,k=hk(d.vals[p]||0);const b=binOf(k);u.col.copy(d.yok&&d.yok.has(p)?CYOK:b<0?CTOP:CR[b]);
        const to=1+H*k;let delay=intro?(u.x+75)*7:120+(u.x+75)*2.5;
        if(rank[p]!=null&&rank[p]<NL&&!RM)delay=base+rank[p]*140+950;
        u.a={f:u.h,t:to,t0:now+delay,dur:760}});
      BI.forEach(q=>q.sT=d.bld?(d.bld(UNIS[q.i])?1:0):0);
      buildLabels(order,d);labShow=RM?0:now+(intro?base+1200:base+900);kick(base+NL*140+2600)}
    function setData(d){D=d;if(started&&!FC)apply(performance.now())}
    const ilMat=new THREE.LineBasicMaterial({color:col('--ink'),transparent:true,opacity:.32}),edgeMat=new THREE.LineBasicMaterial({color:col('--ink'),transparent:true,opacity:.75});let ilc=[];
    function clearIlce(){ilc.forEach(l=>{l.parent&&l.parent.remove(l);if(l.userData.own)l.geometry.dispose()});ilc=[]}
    function buildIlce(p){clearIlce();const m=meshes[p],a=[];
      ilceLines(p).forEach(q=>{for(let i=1;i<q.length;i++){const [x1,y1]=pr(q[i-1][0],q[i-1][1]),[x2,y2]=pr(q[i][0],q[i][1]);a.push(x1,y1,SLAB+.03,x2,y2,SLAB+.03)}});
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));const l=new THREE.LineSegments(g,ilMat);l.userData.own=1;
      const e=new THREE.LineSegments(G[p].ln,edgeMat);e.position.z=.015;m.add(l,e);ilc=[l,e]}
    function focus(info){FC={p:info.p,info,mode:info.mode||'il',ready:false,t0:performance.now()};stage.classList.add('foc');stage.classList.toggle('zin',FC.mode==='m');buildIlce(info.p);const now=performance.now();hover=null;tip.hidden=true;yawPtr=0;
      list.forEach(m=>{const u=m.userData,sel=u.p===info.p;u.col.copy(sel?CSEL:CDIM);u.a={f:u.h,t:sel?1:.3,t0:now+(sel?150:0),dur:650}});
      BI.forEach(q=>q.sT=0);landers.forEach(m=>{m.userData.f=null;m.material.opacity=0});labels.classList.add('off');buildTown(info);tg=-1.1;
      ov.hide();ov.set(info);canvas.setAttribute('aria-label',_t('{il} haritası: il merkezi ve üniversiteler',{il:info.name}));fit();kick(3000)}
    function unfocus(){if(!FC)return;FC=null;stage.classList.remove('foc','zin');clearTown();clearIlce();ov.hide();ov.clear();labels.classList.remove('off');canvas.setAttribute('aria-label',o.label||_t('Türkiye haritası'));fit();if(D&&started)apply(performance.now());kick(3000)}
    // döngü
    let visible=false,running=false,until=0,last=0;
    function frame(now){running=false;const t=now/1000;let busy=false;const dt=Math.min(.1,Math.max(.001,(now-(last||now-16))/1000));last=now;const kc=RM?1:1-Math.exp(-dt*9);
      list.forEach(m=>{const u=m.userData;if(u.a){const k=RM?1:cl((now-u.a.t0)/u.a.dur);u.h=k<=0?u.a.f:u.a.f+(u.a.t-u.a.f)*back(k);if(k>=1){u.h=u.a.t;u.a=null}else busy=true}
        m.scale.z=Math.max(.02,u.h);TC.copy(u.col);if(u.p===hover)TC.lerp(CHOV,.5);m.material[0].color.lerp(TC,kc)});
      if(placeB(dt))busy=true;
      if(TB.length&&tg<tgT){tg=Math.min(tgT,tg+dt*(RM?99:1.1));placeTown();busy=true}
      landers.forEach(m=>{const f=m.userData.f;if(!f){m.material.opacity=0;return}const k=(now-f.t0)/f.dur;if(k<0||k>1.15){m.material.opacity=0;if(k>1.15)m.userData.f=null;else busy=true;return}busy=true;
        const q=ease(Math.min(1,k));f.b.z=SLAB*meshes[f.p].userData.h+.5;const a=f.a,c=f.c,b=f.b,u=1-q;
        m.position.set(u*u*a.x+2*u*q*c.x+q*q*b.x,u*u*a.y+2*u*q*c.y+q*q*b.y,u*u*a.z+2*u*q*c.z+q*q*b.z);
        TG.set(2*u*(c.x-a.x)+2*q*(b.x-c.x),2*u*(c.y-a.y)+2*q*(b.y-c.y),2*u*(c.z-a.z)+2*q*(b.z-c.z)).normalize();if(TG.lengthSq()>0)m.quaternion.setFromUnitVectors(X1,TG);
        m.material.opacity=Math.min(1,k*5,(1.15-k)*7)});
      flyers.forEach(m=>{const [cx,cy,rx,ry,z,sp,ph]=m.userData.o;const a=t*sp*6+ph;
        m.position.set(cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,z+Math.sin(a*2)*1.2);TG.set(-Math.sin(a)*rx*Math.sign(sp),Math.cos(a)*ry*Math.sign(sp),Math.cos(a*2)*.6).normalize();m.quaternion.setFromUnitVectors(X1,TG);
        m.material.opacity=started&&!FC?Math.min(.95,m.material.opacity+.02):Math.max(0,m.material.opacity-.06);m.visible=m.material.opacity>0});
      const kz=RM?1:1-Math.exp(-dt*4.2);tgt.lerp(tgtT,kz);dist+=(distT-dist)*kz;placeCam(t,dt);renderer.render(scene,cam);placeLabels(now);
      if(FC){const conv=Math.abs(dist-distT)<distT*.004&&tgt.distanceTo(tgtT)<distT*.003;if(!FC.ready){if(!meshes[FC.p].userData.a&&(conv||now-FC.t0>1700)){FC.ready=true;ov.show();ov.layout()}else busy=true}else if(!conv){ov.layout();busy=true}}
      if(visible&&!RM&&(busy||(flyers.length&&!FC)||now<until))kick()}
    const TC=new THREE.Color();
    function kick(ms){if(ms)until=Math.max(until,performance.now()+ms);if(!running){running=true;if(performance.now()-last>200)last=0;requestAnimationFrame(frame)}}
    new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible){if(!started){started=true;if(D&&!FC)apply(performance.now())}kick(800)}},{threshold:.15}).observe(stage);
    function retheme(){readCols();lineMat.color.copy(col('--m-line'));list.forEach(m=>m.material[1].color.copy(CSIDE));landers.concat(flyers).forEach(m=>m.material.color.copy(PCOL));paintB();
      const dark=CTOP.getHSL({}).l<.4;amb.intensity=dark?.95:.8;dl.intensity=dark?.35:.5;
      urbanMat.color.copy(col('--urban'));roadMat.color.copy(col('--road'));ilMat.color.copy(col('--ink'));edgeMat.color.copy(col('--ink'));if(FC){list.forEach(m=>m.userData.col.copy(m.userData.p===FC.p?CSEL:CDIM));buildTown(FC.info);tg=tgT;placeTown()}else if(D&&started){const {hk}=norm(D);list.forEach(m=>{const b=binOf(hk(D.vals[m.userData.p]||0));m.userData.col.copy(b<0?CTOP:CR[b])})}kick(1500)}
    fit();tgt.copy(tgtT);dist=distT;
    const api={setData,retheme,webgl:true,focus,unfocus,get focused(){return FC?FC.p:null}};
    return api}

  let uid=0;
  return {create(stage,o){o.uid=++uid;return GL&&!o.flat?make3D(stage,o):make2D(stage,o)},GL}
})();
