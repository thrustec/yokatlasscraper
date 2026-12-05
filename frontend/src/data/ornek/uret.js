/*
 * ÜniRota örnek (sahte) veri üreticisi.
 * Tasarım 4 v4'teki üreticinin aynısıdır: her yüklemede aynı sayıları üretir (sabit tohumlu rastgele).
 * Gerçek veri API'den gelmeye başlayınca bu dosya yalnız VITE_API_MODE=ornek iken kullanılacak.
 * Üniversite konumları ve il merkezleri yaklaşıktır; programlar, taban sıraları, kontenjanlar üretilmiştir.
 */
import GEO from '../geo/iller.json';
import { programEkleri } from '../../lib/bolumler';

function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const toRad=d=>d*Math.PI/180;
function km(a,b){const R=6371,dl=toRad(b[0]-a[0]),dn=toRad(b[1]-a[1]);const h=Math.sin(dl/2)**2+Math.cos(toRad(a[0]))*Math.cos(toRad(b[0]))*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
GEO.forEach(g=>{if(g.n==='Afyon')g.n='Afyonkarahisar'});
const NAME={};GEO.forEach(g=>NAME[g.p]=g.n);

/* ---------------- il merkezleri, yaklaşık [enlem, boylam] ---------------- */
const ILM={1:[37.00,35.32],2:[37.76,38.28],3:[38.76,30.54],4:[39.72,43.05],5:[40.65,35.83],6:[39.93,32.85],7:[36.89,30.71],8:[41.18,41.82],9:[37.85,27.85],10:[39.65,27.88],11:[40.14,29.98],12:[38.88,40.50],13:[38.40,42.11],14:[40.74,31.61],15:[37.72,30.29],16:[40.19,29.06],17:[40.15,26.41],18:[40.60,33.62],19:[40.55,34.95],20:[37.78,29.09],21:[37.91,40.24],22:[41.68,26.56],23:[38.68,39.22],24:[39.75,39.49],25:[39.90,41.27],26:[39.78,30.52],27:[37.07,37.38],28:[40.91,38.39],29:[40.46,39.48],30:[37.58,43.74],31:[36.20,36.16],32:[37.76,30.55],33:[36.80,34.63],34:[41.01,28.98],35:[38.42,27.13],36:[40.60,43.10],37:[41.38,33.78],38:[38.72,35.49],39:[41.73,27.22],40:[39.15,34.16],41:[40.77,29.92],42:[37.87,32.48],43:[39.42,29.98],44:[38.35,38.31],45:[38.61,27.43],46:[37.58,36.94],47:[37.31,40.74],48:[37.22,28.36],49:[38.74,41.49],50:[38.62,34.71],51:[37.97,34.68],52:[40.98,37.88],53:[41.02,40.52],54:[40.78,30.40],55:[41.29,36.33],56:[37.93,41.94],57:[42.03,35.15],58:[39.75,37.02],59:[40.98,27.51],60:[40.31,36.55],61:[41.00,39.72],62:[39.11,39.55],63:[37.17,38.79],64:[38.68,29.41],65:[38.49,43.38],66:[39.82,34.81],67:[41.45,31.79],68:[38.37,34.03],69:[40.26,40.23],70:[37.18,33.22],71:[39.85,33.51],72:[37.88,41.13],73:[37.52,42.46],74:[41.64,32.34],75:[41.11,42.70],76:[39.92,44.04],77:[40.66,29.27],78:[41.20,32.62],79:[36.72,37.12],80:[37.07,36.25],81:[40.84,31.16]};

/* ---------------- üniversiteler: [ad, D/V, enlem, boylam, prestij] (konumlar yaklaşık, veriler örnek) ---------------- */
const U2=(a,b,c,d)=>[[a,'D'],[b,c||'D']].concat(d?[d]:[]);
const NM={
34:[['Boğaziçi Üniversitesi','D',41.0839,29.0503,-.34],['İstanbul Teknik Üniversitesi','D',41.1055,29.0250,-.3],['Yıldız Teknik Üniversitesi','D',41.0517,29.0105,-.16],['İstanbul Üniversitesi','D',41.0130,28.9640,-.12],['Marmara Üniversitesi','D',40.9870,29.0560,-.1],['Galatasaray Üniversitesi','D',41.0466,29.0228,-.26],['Koç Üniversitesi','V',41.2050,29.0720,-.32],['Sabancı Üniversitesi','V',40.8910,29.3790,-.3],['Mimar Sinan Güzel Sanatlar Üniversitesi','D',41.0300,28.9850,-.05],['İstanbul Medeniyet Üniversitesi','D',40.9990,29.0620],['Türk-Alman Üniversitesi','D',41.1320,29.0850,-.06],['Sağlık Bilimleri Üniversitesi','D',41.0010,29.0280],['İstanbul Üniversitesi-Cerrahpaşa','D',40.9900,28.7250,-.04],['Bahçeşehir Üniversitesi','V',41.0420,29.0090],['Özyeğin Üniversitesi','V',41.0300,29.2590,-.14],['İstanbul Bilgi Üniversitesi','V',41.0680,28.9460],['Kadir Has Üniversitesi','V',41.0250,28.9590],['Yeditepe Üniversitesi','V',40.9720,29.1520],['İstanbul Medipol Üniversitesi','V',41.0900,29.0910],['Işık Üniversitesi','V',41.1680,29.5600],['Doğuş Üniversitesi','V',41.0010,29.1050],['Maltepe Üniversitesi','V',40.9550,29.2070],['Beykent Üniversitesi','V',41.1100,29.0040],['Altınbaş Üniversitesi','V',41.0560,28.8370],['Bezmialem Vakıf Üniversitesi','V',41.0180,28.9390],['Acıbadem Üniversitesi','V',40.9780,29.1080],['Haliç Üniversitesi','V',41.0700,28.9560],['Üsküdar Üniversitesi','V',41.0250,29.0300],['İstanbul Okan Üniversitesi','V',40.8380,29.3500],['İstanbul Aydın Üniversitesi','V',40.9930,28.7960],['İstanbul Gelişim Üniversitesi','V',40.9990,28.7020],['İstanbul Kültür Üniversitesi','V',40.9920,28.8350],['İstanbul Arel Üniversitesi','V',41.0230,28.6050],['İstanbul Nişantaşı Üniversitesi','V',41.1080,28.9840],['Fenerbahçe Üniversitesi','V',40.9810,29.0920],['Piri Reis Üniversitesi','V',40.8550,29.2950],['MEF Üniversitesi','V',41.1080,29.0090],['İstanbul Ticaret Üniversitesi','V',41.0600,28.9560],['İstanbul Sabahattin Zaim Üniversitesi','V',41.0370,28.7680],['İbn Haldun Üniversitesi','V',41.0720,28.8040],['Biruni Üniversitesi','V',41.0070,28.9170],['Demiroğlu Bilim Üniversitesi','V',41.0640,28.9870],['İstanbul 29 Mayıs Üniversitesi','V',41.0370,29.1000],['İstanbul Atlas Üniversitesi','V',41.0770,28.9900],['İstanbul Esenyurt Üniversitesi','V',41.0340,28.6730],['İstanbul Rumeli Üniversitesi','V',41.0730,28.2520],['İstanbul Topkapı Üniversitesi','V',41.0170,28.9180],['İstanbul Beykoz Üniversitesi','V',41.1310,29.1050],['İstanbul Kent Üniversitesi','V',41.0430,28.9830],['İstanbul Galata Üniversitesi','V',41.0250,28.9750],['İstanbul Gedik Üniversitesi','V',40.8930,29.1910],['İstinye Üniversitesi','V',41.1090,29.0280],['İstanbul Yeni Yüzyıl Üniversitesi','V',41.0110,28.9020],['İstanbul Sağlık ve Teknoloji Üniversitesi','V',41.0640,28.9480],['Fatih Sultan Mehmet Vakıf Üniversitesi','V',41.0190,28.9560],['Milli Savunma Üniversitesi','D',41.0620,28.9940],['İstanbul Ayvansaray Üniversitesi','V',41.0390,28.9470]],
6:[['Orta Doğu Teknik Üniversitesi','D',39.8913,32.7840,-.34],['Hacettepe Üniversitesi','D',39.8667,32.7339,-.2],['Ankara Üniversitesi','D',39.9356,32.8302,-.13],['Gazi Üniversitesi','D',39.9373,32.8226,-.08],['Bilkent Üniversitesi','V',39.8686,32.7485,-.32],['TOBB Ekonomi ve Teknoloji Üniversitesi','V',39.9213,32.7983,-.16],['Atılım Üniversitesi','V',39.8156,32.7240],['Ankara Yıldırım Beyazıt Üniversitesi','D',40.0700,32.9900],['Ankara Hacı Bayram Veli Üniversitesi','D',39.9400,32.8600],['Ankara Sosyal Bilimler Üniversitesi','D',39.9420,32.8560],['Ankara Müzik ve Güzel Sanatlar Üniversitesi','D',39.9300,32.8100],['Başkent Üniversitesi','V',39.8890,32.6520],['Çankaya Üniversitesi','V',39.8180,32.7330],['Ufuk Üniversitesi','V',39.8740,32.7700],['Lokman Hekim Üniversitesi','V',39.9050,32.7600],['Ankara Medipol Üniversitesi','V',39.9450,32.8540],['OSTİM Teknik Üniversitesi','V',39.9680,32.7450],['Yüksek İhtisas Üniversitesi','V',39.9100,32.8000],['Ankara Bilim Üniversitesi','V',39.9200,32.8500],['TED Üniversitesi','V',39.9080,32.8600],['Türk Hava Kurumu Üniversitesi','V',39.8670,32.8670]],
35:[['Ege Üniversitesi','D',38.4560,27.2270,-.12],['Dokuz Eylül Üniversitesi','D',38.3667,27.2047,-.12],['İzmir Yüksek Teknoloji Enstitüsü','D',38.3220,26.6400,-.16],['Yaşar Üniversitesi','V',38.4550,27.2020],['İzmir Ekonomi Üniversitesi','V',38.3880,27.0420],['İzmir Kâtip Çelebi Üniversitesi','D',38.5170,27.0330],['İzmir Bakırçay Üniversitesi','D',38.5810,27.0650],['İzmir Demokrasi Üniversitesi','D',38.4290,27.1430],['İzmir Tınaztepe Üniversitesi','V',38.4650,27.2200]],
26:[['Anadolu Üniversitesi','D',39.7900,30.4990,-.04],['Eskişehir Teknik Üniversitesi','D',39.8140,30.5320,-.04],['Eskişehir Osmangazi Üniversitesi','D',39.7500,30.4830]],
61:[['Karadeniz Teknik Üniversitesi','D',40.9950,39.7720,-.05],['Trabzon Üniversitesi','D',41.0180,39.6170],['Avrasya Üniversitesi','V',40.9890,39.7900]],
25:[['Atatürk Üniversitesi','D',39.9000,41.2420,-.03],['Erzurum Teknik Üniversitesi','D',39.9220,41.2340]],
55:[['Ondokuz Mayıs Üniversitesi','D',41.3656,36.1981,-.03],['Samsun Üniversitesi','D',41.2400,36.4330]],
42:[['Selçuk Üniversitesi','D',38.0270,32.5080],['Necmettin Erbakan Üniversitesi','D',37.8700,32.4200],['Konya Teknik Üniversitesi','D',38.0200,32.5100],['KTO Karatay Üniversitesi','V',37.9110,32.4930],['Konya Gıda ve Tarım Üniversitesi','V',37.9500,32.5000]],
38:[['Erciyes Üniversitesi','D',38.7090,35.5280,-.05],['Abdullah Gül Üniversitesi','D',38.7370,35.4840],['Kayseri Üniversitesi','D',38.7300,35.4700],['Nuh Naci Yazgan Üniversitesi','V',38.8010,35.4310]],
7:[['Akdeniz Üniversitesi','D',36.8960,30.6510,-.05],['Alanya Alaaddin Keykubat Üniversitesi','D',36.5440,32.0000],['Antalya Bilim Üniversitesi','V',36.9100,30.6000],['Alanya Üniversitesi','V',36.5500,32.0300]],
27:[['Gaziantep Üniversitesi','D',37.0390,37.3190],['Gaziantep İslam Bilim ve Teknoloji Üniversitesi','D',37.0620,37.3700],['Hasan Kalyoncu Üniversitesi','V',37.0170,37.3080],['SANKO Üniversitesi','V',37.0490,37.3600]],
33:[['Mersin Üniversitesi','D',36.7880,34.5280],['Tarsus Üniversitesi','D',36.9170,34.8900],['Çağ Üniversitesi','V',36.9300,34.9500]],
16:[['Bursa Uludağ Üniversitesi','D',40.2250,28.8720,-.03],['Bursa Teknik Üniversitesi','D',40.2120,29.0300],['Mudanya Üniversitesi','V',40.3700,28.8800]],
41:[['Kocaeli Üniversitesi','D',40.8230,29.9230],['Gebze Teknik Üniversitesi','D',40.8090,29.3580,-.1],['Kocaeli Sağlık ve Teknoloji Üniversitesi','V',40.7900,29.9400]],
1:U2('Çukurova Üniversitesi','Adana Alparslan Türkeş Bilim ve Teknoloji Üniversitesi'),
44:U2('İnönü Üniversitesi','Malatya Turgut Özal Üniversitesi'),
54:U2('Sakarya Üniversitesi','Sakarya Uygulamalı Bilimler Üniversitesi'),
31:U2('Hatay Mustafa Kemal Üniversitesi','İskenderun Teknik Üniversitesi'),
50:U2('Nevşehir Hacı Bektaş Veli Üniversitesi','Kapadokya Üniversitesi','V'),
3:U2('Afyon Kocatepe Üniversitesi','Afyonkarahisar Sağlık Bilimleri Üniversitesi'),
46:U2('Kahramanmaraş Sütçü İmam Üniversitesi','Kahramanmaraş İstiklal Üniversitesi'),
58:U2('Sivas Cumhuriyet Üniversitesi','Sivas Bilim ve Teknoloji Üniversitesi'),
32:U2('Süleyman Demirel Üniversitesi','Isparta Uygulamalı Bilimler Üniversitesi'),
43:U2('Kütahya Dumlupınar Üniversitesi','Kütahya Sağlık Bilimleri Üniversitesi'),
10:U2('Balıkesir Üniversitesi','Bandırma Onyedi Eylül Üniversitesi')
};
const ONE={2:'Adıyaman Üniversitesi',4:'Ağrı İbrahim Çeçen Üniversitesi',5:'Amasya Üniversitesi',8:'Artvin Çoruh Üniversitesi',9:'Aydın Adnan Menderes Üniversitesi',11:'Bilecik Şeyh Edebali Üniversitesi',12:'Bingöl Üniversitesi',13:'Bitlis Eren Üniversitesi',14:'Bolu Abant İzzet Baysal Üniversitesi',15:'Burdur Mehmet Akif Ersoy Üniversitesi',17:'Çanakkale Onsekiz Mart Üniversitesi',18:'Çankırı Karatekin Üniversitesi',19:'Hitit Üniversitesi',20:'Pamukkale Üniversitesi',21:'Dicle Üniversitesi',22:'Trakya Üniversitesi',23:'Fırat Üniversitesi',24:'Erzincan Binali Yıldırım Üniversitesi',28:'Giresun Üniversitesi',29:'Gümüşhane Üniversitesi',30:'Hakkari Üniversitesi',36:'Kafkas Üniversitesi',37:'Kastamonu Üniversitesi',39:'Kırklareli Üniversitesi',40:'Kırşehir Ahi Evran Üniversitesi',45:'Manisa Celal Bayar Üniversitesi',47:'Mardin Artuklu Üniversitesi',48:'Muğla Sıtkı Koçman Üniversitesi',49:'Muş Alparslan Üniversitesi',51:'Niğde Ömer Halisdemir Üniversitesi',52:'Ordu Üniversitesi',53:'Recep Tayyip Erdoğan Üniversitesi',56:'Siirt Üniversitesi',57:'Sinop Üniversitesi',59:'Tekirdağ Namık Kemal Üniversitesi',60:'Tokat Gaziosmanpaşa Üniversitesi',62:'Munzur Üniversitesi',63:'Harran Üniversitesi',64:'Uşak Üniversitesi',65:'Van Yüzüncü Yıl Üniversitesi',66:'Yozgat Bozok Üniversitesi',67:'Zonguldak Bülent Ecevit Üniversitesi',68:'Aksaray Üniversitesi',69:'Bayburt Üniversitesi',70:'Karamanoğlu Mehmetbey Üniversitesi',71:'Kırıkkale Üniversitesi',72:'Batman Üniversitesi',73:'Şırnak Üniversitesi',74:'Bartın Üniversitesi',75:'Ardahan Üniversitesi',76:'Iğdır Üniversitesi',77:'Yalova Üniversitesi',78:'Karabük Üniversitesi',79:'Kilis 7 Aralık Üniversitesi',80:'Osmaniye Korkut Ata Üniversitesi',81:'Düzce Üniversitesi'};
const SHORT={'Orta Doğu Teknik Üniversitesi':'ODTÜ','İstanbul Teknik Üniversitesi':'İTÜ','Yıldız Teknik Üniversitesi':'YTÜ','Ondokuz Mayıs Üniversitesi':'OMÜ','Karadeniz Teknik Üniversitesi':'KTÜ','Dokuz Eylül Üniversitesi':'DEÜ','İzmir Yüksek Teknoloji Enstitüsü':'İYTE','Galatasaray Üniversitesi':'GSÜ','TOBB Ekonomi ve Teknoloji Üniversitesi':'TOBB ETÜ','Ankara Yıldırım Beyazıt Üniversitesi':'AYBÜ','Eskişehir Teknik Üniversitesi':'ESTÜ','Eskişehir Osmangazi Üniversitesi':'ESOGÜ','Mimar Sinan Güzel Sanatlar Üniversitesi':'MSGSÜ','Gebze Teknik Üniversitesi':'GTÜ'};
const shortOf=n=>SHORT[n]||n.replace(/ Üniversitesi$/,'').replace(/ Enstitüsü$/,'');

const POP={34:1620,6:640,35:445,16:330,7:270,42:270,27:270,63:330,1:250,21:270,33:210,31:200,41:220,55:150,65:200,61:90,26:95,25:110,44:90,45:150,10:115,20:110,46:150,47:130};
const TYPES={'SAY':[.38,1100000],'EA':[.33,1000000],'SÖZ':[.21,620000],'DİL':[.08,140000]};
const PN={
 'SAY':['Tıp','Diş Hekimliği','Yapay Zekâ Mühendisliği','Bilgisayar Mühendisliği','Eczacılık','Elektrik-Elektronik Mühendisliği','Yazılım Mühendisliği','Endüstri Mühendisliği','Moleküler Biyoloji ve Genetik','Makine Mühendisliği','Mimarlık','Fizyoterapi ve Rehabilitasyon','İnşaat Mühendisliği','Beslenme ve Diyetetik','Hemşirelik','Matematik','Gıda Mühendisliği','Çevre Mühendisliği','Fizik','Kimya'],
 'EA':['Hukuk','Psikoloji','Uluslararası İlişkiler','Ekonomi','İşletme','Rehberlik ve Psikolojik Danışmanlık','Yönetim Bilişim Sistemleri','Siyaset Bilimi ve Kamu Yönetimi','Sınıf Öğretmenliği','Matematik Öğretmenliği','Ekonometri','Uluslararası Ticaret','Maliye','Turizm İşletmeciliği'],
 'SÖZ':['Radyo, Televizyon ve Sinema','Halkla İlişkiler ve Tanıtım','Gazetecilik','Türk Dili ve Edebiyatı','Tarih','Türkçe Öğretmenliği','Sosyoloji','Felsefe','Arkeoloji','Sosyal Hizmet','İlahiyat','Coğrafya'],
 'DİL':['Mütercim ve Tercümanlık (İngilizce)','İngilizce Öğretmenliği','İngiliz Dili ve Edebiyatı','Japon Dili ve Edebiyatı','Alman Dili ve Edebiyatı','Fransız Dili ve Edebiyatı','Rus Dili ve Edebiyatı','Arap Dili ve Edebiyatı']
};

/* ---------------- örnek veri üretimi ---------------- */
const UNIS=[],PROGS=[],P={};
GEO.forEach(g=>{const p=g.p,r=rng(p*7919),c=ILM[p];
  let list=NM[p]||[[ONE[p]||(g.n+' Üniversitesi'),'D']];
  const spread=p===34?0:0.05;
  const ids=list.map((u,i)=>{let lat=u[2],lon=u[3];
    if(lat==null){const a=r()*6.283,d=0.015+r()*spread;lat=c[0]+Math.sin(a)*d;lon=c[1]+Math.cos(a)*d*1.3}
    const o={id:UNIS.length,p,name:u[0],short:shortOf(u[0]),tur:u[1]==='V'?'Vakıf':'Devlet',v:u[1]==='V',lat,lon,pre:u[4]||0};UNIS.push(o);return o});
  const nU=ids.length,big=nU>=9?0.55:nU>=3?0.8:1;
  const nProg=Math.round(nU*62+40+r()*70);
  const w=ids.map(u=>(u.v?0.7:1.4)*(u.pre<-.1?1.5:1));const ws=w.reduce((a,b)=>a+b,0);
  const pickU=()=>{let x=r()*ws;for(let i=0;i<nU;i++){x-=w[i];if(x<=0)return ids[i]}return ids[nU-1]};
  const tl=Object.entries(TYPES);
  let cnt=0;const seen=new Set();
  for(let i=0;i<nProg;i++){let x=r(),t='SAY';for(const [k,[sh]] of tl){if(x<sh){t=k;break}x-=sh}
    const u=pickU(),names=PN[t],ni=Math.min(names.length-1,Math.floor(Math.pow(r(),0.8)*names.length));
    const key=u.id+'|'+names[ni];if(seen.has(key))continue;seen.add(key);
    const mx=TYPES[t][1];
    let q=0.25+0.55*ni/names.length+(r()-.5)*0.16+(0.34+u.pre)+(u.v?0.08:0)+(big<1&&u.pre===0?-.08:0);q=Math.max(0.03+r()*0.05,Math.min(0.96+r()*0.04,q));
    let tb=Math.exp(Math.log(300)+q*(Math.log(mx)-Math.log(300)));
    const kont=(u.v?10:30)+Math.round(r()*(u.v?10:16))*5;
    PROGS.push({id:PROGS.length,p,u:u.id,n:names[ni],t,v:u.v,tb:Math.round(tb/10)*10,k:kont});cnt++}
  P[p]={p,n:g.n,uni:nU,nProg:cnt,c};
});
const ALL=Object.values(P);
const T={unis:UNIS.length,prog:PROGS.length};
let GERCEK_HIST=null;
function hist(pr){if(GERCEK_HIST)return GERCEK_HIST(pr);const r=rng(pr.id*31+7);const d=(r()-.45)*0.5;return [3,2,1,0].map(i=>{const v=Math.round(pr.tb*(1+d*i/3+(r()-.5)*0.06)/10)*10;return i?v:pr.tb})}


/* ---------------- gerçek veri (VITE_API_MODE=dosya ya da gercek) ----------------
 * Ana sayfa bu dosyadaki dizilerle (UNIS, PROGS, P, ALL, T) tasarlandı. Gerçek modda gercekVeriyiYerlestir()
 * aynı dizileri veritabanından gelen programlarla doldurur; ana sayfa (initHome) ondan sonra kurulur.
 * Kampüs koordinatı veritabanında henüz yok: yukarıdaki listede konumu olan üniversiteler oraya, diğerleri
 * il merkezinin çevresine yaklaşık konur (yaklasik: true) ve haritada km yazılmaz.
 * Kira, genç nüfus, öğrenci ve yayın sayıları dış veri gelene kadar örnek kalır. */
// il: gerçek il profili (plaka -> {genc, kira (yıllık % artış), yayin}); dış veri yoksa null.
const KAYNAK={gercek:false,sonYil:2026,bosToplam:0,bosEnCok:[],il:null};
const kucuk=s=>String(s).toLocaleLowerCase('tr-TR');
const KONUM={};Object.values(NM).forEach(l=>l.forEach(u=>{if(u[2]!=null)KONUM[kucuk(u[0])]=[u[2],u[3],u[4]||0]}));
function gercekVeriyiYerlestir(ps,us,yillar,iller){
  KAYNAK.gercek=true;
  if(iller&&iller.length&&!iller.some(x=>x.ornek)){KAYNAK.il={};iller.forEach(x=>{KAYNAK.il[x.plaka]={genc:x.genc,kira:x.kiraArtis,yayin:x.yayin}})}UNIS.length=0;PROGS.length=0;
  const ui=new Map();
  us.slice().sort((a,b)=>a.ad.localeCompare(b.ad,'tr')).forEach(u=>{const c=ILM[u.il];if(!c)return;
    // Bilinen konum başka bir ildeyse (üniversitenin merkezi farklı kaydedilmişse) kullanılmaz.
    let k=KONUM[kucuk(u.ad)];if(k&&km(c,[k[0],k[1]])>150)k=null;let lat,lon,yaklasik=false;
    if(Number.isFinite(u.lat)&&Number.isFinite(u.lon)){lat=u.lat;lon=u.lon}
    else if(k){lat=k[0];lon=k[1]}
    else{const r=rng(u.id),a=r()*6.283,d=0.015+r()*(u.il===34?0.14:0.05);lat=c[0]+Math.sin(a)*d;lon=c[1]+Math.cos(a)*d*1.3;yaklasik=true}
    const o={id:UNIS.length,rid:u.id,p:u.il,name:u.ad,short:SHORT[u.ad]||shortOf(u.ad),tur:u.tur,v:u.tur==='Vakıf',lat,lon,pre:k?k[2]:0,yaklasik,kont:0,prog:0,bos:0,bolum:new Set(),pub:u.yayin||0};
    ui.set(u.id,o);UNIS.push(o)});
  const il={};GEO.forEach(g=>il[g.p]={kont:0,bos:0,prog:0});
  let toplam=0,sonYil=0;const bosl=[];
  ps.forEach(x=>{const u=ui.get(x.universiteId);if(!u||!il[x.il])return;
    const yl=yillar.get(x.id)||[];const son=yl[yl.length-1];if(son&&son.yil>sonYil)sonYil=son.yil;
    const yer=son?son.yerlesen:0,bos=Math.max(0,x.kontenjan-yer);
    il[x.il].kont+=x.kontenjan;il[x.il].bos+=bos;il[x.il].prog++;u.kont+=x.kontenjan;u.prog++;u.bos+=bos;u.bolum.add(x.bolum);toplam++;
    if(bos>0)bosl.push([x.bolum,u.name,bos]);
    if(x.tabanSira!=null)PROGS.push({id:PROGS.length,rid:x.id,p:x.il,u:u.id,n:x.bolum,t:x.puanTuru,v:u.v,tb:x.tabanSira,k:x.kontenjan,y:yer,f:x.ucret,
      // aynı okulda aynı bölümün ikizlerini ayırmak için: burs, öğretim dili, kontenjan türü (M.T.O.K., KKTC...)
      ek:[x.puanTuru==='TYT'?'2 yıllık önlisans':null,x.burs,x.ogretimDili&&x.ogretimDili!=='Türkçe'?x.ogretimDili:null,...programEkleri(x.ad)].filter(Boolean)})});
  if(sonYil)KAYNAK.sonYil=sonYil;
  KAYNAK.bosToplam=bosl.reduce((a,x)=>a+x[2],0);
  KAYNAK.bosEnCok=bosl.sort((a,b)=>b[2]-a[2]).slice(0,5);
  GEO.forEach(g=>{const p=g.p;P[p]={p,n:g.n,uni:UNIS.filter(u=>u.p===p).length,nProg:il[p].prog,c:ILM[p],kont:il[p].kont,bos:il[p].bos}});
  ALL.length=0;ALL.push(...Object.values(P));
  T.unis=UNIS.length;T.prog=toplam;
  // Son dört yılın taban sırası (eskiden yeniye); o yıl verisi yoksa null.
  GERCEK_HIST=pr=>{const yl=yillar.get(pr.rid)||[];return [3,2,1,0].map(i=>{const v=yl.find(z=>z.yil===KAYNAK.sonYil-i);return v&&v.tabanSira!=null?v.tabanSira:null})};
}

export { GEO, NAME, ILM, SHORT, shortOf, POP, TYPES, PN, UNIS, PROGS, P, ALL, T, hist, rng, km, toRad, KAYNAK, gercekVeriyiYerlestir };
