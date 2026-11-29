// @ts-nocheck
/*
 * Üniversite sayfasının kampüs silüeti çizimi. Ana sayfadaki campus() fonksiyonunun aynısı
 * (binalar Tasarım 1'den), React sayfaları da kullanabilsin diye buraya alındı.
 * Döndürdüğü SVG metni yalnız sabit şekiller ve kaçışlanmış kısa ad içerir.
 */
import { rng } from '../data/ornek/uret.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const SKY=[ // kampüs silüeti için binalar (Tasarım 1'den)
 (r,c)=>r(-85,-110,170,110,c[0])+`<path d="M-95 -110 L0 -160 L95 -110Z" fill="${c[0]}"/>`+[0,1,2,3,4].map(i=>r(-70+i*32,-98,12,86,'#fff')).join('')+r(-95,-12,190,12,c[3]),
 (r,c)=>r(-55,-80,110,80,c[1])+`<path d="M-45 -80 A45 45 0 0 1 45 -80Z" fill="${c[3]}"/>`+r(-5,-124,10,40,c[1])+r(-30,-50,16,30,c[3])+r(14,-50,16,30,c[3]),
 (r,c)=>r(-62,-175,124,175,c[3])+[...Array(24)].map((_,i)=>r(-50+(i%4)*27,-160+Math.floor(i/4)*26,18,13,'#fff')).join(''),
 (r,c)=>r(-50,-120,100,120,c[2])+r(-36,-200,72,80,c[2])+r(-22,-250,44,50,c[2])+r(-2,-292,4,42,c[3])+r(-30,-100,60,10,'#fff')+r(-20,-180,40,8,'#fff'),
 (r,c)=>r(-32,-240,64,240,c[1])+`<path d="M-42 -240 L0 -292 L42 -240Z" fill="${c[3]}"/><circle cy="-200" r="20" fill="#fff"/>`+r(-12,-150,24,34,'#fff')+r(-12,-100,24,34,'#fff')+r(-12,-50,24,34,'#fff'),
 (r,c)=>r(-75,-95,150,95,c[2])+`<path d="M-56 -95 A56 56 0 0 1 56 -95Z" fill="${c[2]}"/>`+r(-3,-172,6,24,c[3])+[-50,-15,20].map(x=>`<path d="M${x} -20 L${x} -60 A15 15 0 0 1 ${x+30} -60 L${x+30} -20Z" fill="#fff"/>`).join(''),
 (r,c)=>r(-82,-140,34,140,c[0])+r(48,-140,34,140,c[0])+r(-92,-172,184,34,c[0])+r(-48,-138,96,26,c[0])+r(-60,-162,120,8,'#fff')
];
export function kampusSvg(u,etiketsiz=false){const R=rng(u.id*7+1);const c=['var(--coral)','var(--yellow)','var(--blue)','var(--desk)'];const rr=(x,y,w,h,f)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  const pick=[...Array(5)].map(()=>Math.floor(R()*SKY.length));const xs=[150,330,520,700,880];
  return `<svg viewBox="0 0 1040 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="830" cy="150" r="120" fill="var(--sun-2)"/><circle cx="830" cy="150" r="80" fill="var(--sun)"/>${pick.map((k,i)=>`<g transform="translate(${xs[i]} 300) scale(${(.75+R()*.25).toFixed(2)})">${SKY[k](rr,c)}</g>`).join('')}<rect x="0" y="296" width="1040" height="40" fill="var(--cloud)"/>
   ${etiketsiz?'':`<g transform="translate(520 200)"><rect x="-150" y="-26" width="300" height="52" rx="12" fill="var(--card)"/><text text-anchor="middle" y="10" font-size="26" font-weight="700" fill="var(--ink)" font-family="var(--fd)">${esc(u.short.length>18?u.short.slice(0,17)+'…':u.short)}</text></g>`}</svg>`}
