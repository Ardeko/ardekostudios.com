import { PROJECT_LINKS, storeUrl } from '../lib/projects';
import { motion, useInView } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import KoncolosFeature from './KoncolosFeature';
import MetropolFeature from './MetropolFeature';
import NumberTicker from './NumberTicker';
import ArdioScene from './ArdioScene';
import ApexScene from './ApexScene';
import DecoyScene from './DecoyScene';
import KafaScene from './KafaScene';
import RushvilleScene from './RushvilleScene';
import SkylineScene from './SkylineScene';
import SwitchScene from './SwitchScene';
import { SplitWords } from './Reveal';
import Spotlight from './Spotlight';
import Folder from './Folder';
import StoreIcon from './StoreIcons';
import ScrambleText from './ScrambleText';
import { useLang } from '../lib/i18n';

// Gizli proje klasöründen çıkan üç "karartılmış belge". Metin YOK — ne
// yazsak uydurma olurdu; satırlar sadece belge dokusu. İlk satır indigo
// (başlık), gerisi soluk. Modül seviyesinde sabit: her render'da yeniden
// üretilmesinin anlamı yok.
const REDACTED_SHEETS = [
  ['70%', '92%', '55%'],
  ['85%', '60%', '78%'],
  ['66%', '84%', '48%'],
].map((widths, sheet) => (
  <div key={sheet} className="flex h-full w-full flex-col justify-center gap-[5px] p-2.5">
    {widths.map((w, line) => (
      <span
        key={line}
        className="h-[3px] rounded-full"
        style={{
          width: w,
          background: line === 0 ? 'rgba(129,140,248,0.5)' : 'rgba(255,255,255,0.13)',
        }}
      />
    ))}
  </div>
));

// Kartın imleç ışığı, o projenin kendi vurgu rengini alsın — Ardio'nun
// aurora moru, Decoy'un kırmızısı vs. Listede olmayan proje varsayılan indigoya
// düşer. Buradaki alfa bilerek düşük: ışık camsı zemini aydınlatmalı,
// kartı boyamamalı.
const SPOTLIGHT_COLORS = {
  ardio: 'rgba(143, 125, 255, 0.45)',
  decoy: 'rgba(244, 63, 94, 0.38)',
  lore: 'rgba(167, 139, 250, 0.45)',
  // Oyunun "galeri sarısı" (--sari #f7bd3f) — gece galerisinin sodyum lambası.
  torpidodan: 'rgba(247, 189, 63, 0.38)',
  kafa: 'rgba(52, 211, 153, 0.42)',
  // Beyaz diğer renklerle aynı alfada gözü alıyor — koyu zeminde doygunluğu
  // olmayan tek renk o, bu yüzden bilerek daha kısık.
  rushville: 'rgba(255, 255, 255, 0.26)',
  apex: 'rgba(251, 191, 36, 0.40)',
};

// Kartın mağaza butonları bu sırayla dizilir; oyunda hangi alan varsa o
// buton çıkar. İlk çıkan beyaz dolgulu (birincil), gerisi çerçeveli.
// Etiketler marka adı, iki dilde aynı — bu yüzden i18n'de değil.
const STORES = [
  { key: 'appStore', label: 'App Store' },
  { key: 'googlePlay', label: 'Google Play' },
  { key: 'itch', label: 'itch.io' },
];

const cardVariants = {
  hidden: { opacity: 0, y: 60 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, type: 'spring', bounce: 0.2 },
  },
};



/* ------------------------------------------------------------------
   Sahneler ekran dışındayken dursun.

   Bu kural CSS sahneleri için (Forza, Torpidodan, Lore, Ardio). Canvas
   sahneleri (`SwitchScene`, `SkylineScene`...) kendi duraklatmasını
   `lib/useSceneCanvas.js` ile yapıyor. İlk hâlinde 85 adet CSS `infinite`
   animasyon vardı: her kartta elle çizilmiş, sürekli oynayan bir sahne. Hepsi aynı anda
   dönüyordu: sayfanın en altındaki kartın közleri, kullanıcı hero'ya
   bakarken de yanıyordu. Compositor işi olsa bile bedava değil ve
   `Journey.jsx`'te zaten "sürekli çalışan animasyon bilerek yok"
   kuralını koymuştuk (bkz. CLAUDE.md, "Görsel bütçesi").

   Çözüm tek CSS kuralı: kart görünür alandan çıkınca üstüne `gc-idle`
   geliyor ve altındaki bütün animasyonlar `paused` oluyor. Durdurmak
   sıfırlamak değil — kart geri geldiğinde sahne kaldığı yerden devam
   ediyor, yani bakarken hiçbir fark yok.

   framer-motion animasyonlarını etkilemez (bu dosyada sadece 4 tane var,
   hepsi tek seferlik/küçük). rootMargin payı sayesinde kart ekrana
   girmeden önce sahne çoktan oynuyor oluyor.
------------------------------------------------------------------- */
// `.gc-idle` kuralı artık index.css'te (About'un İstanbul döşemesi de kullanıyor).

function useSceneIdle() {
  const ref = useRef(null);
  // Varsayılan false: IntersectionObserver yoksa ya da ilk callback daha
  // gelmediyse sahneler oynasın. Durdurmak gözlemcinin işi.
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setIdle(!entry.isIntersecting), {
      rootMargin: '300px 0px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return [ref, idle];
}

/* ------------------------------------------------------------------
   3B tilt KALDIRILDI (2026-09-23) — geri koyma.

   Kartlar imlece göre ±6° dönüyordu (`useTilt`). Sorun abartı değildi,
   değerler zaten ölçülüydü; sorun şuydu:

   · **Çerçeve, içindeki işi sallıyordu.** Kartların içinde stüdyonun
     asıl zanaatı var — elle çizilmiş sahneler. Tilt onların çerçevesini
     döndürünce izleyici sanat eserine değil kutuya bakıyordu.
   · **Tek imlece üç tepki.** Spotlight imleci takip ediyor, sahne kendi
     animasyonunu oynuyor, kart da dönüyordu.
   · **Jenerik.** Sayfadaki diğer her hareket bu stüdyoya ait (Viewport
     canvas'ı, sahneler, GooeyTabs). Tilt, herhangi bir portföy
     şablonundan kopyalanmış olabilecek tek parçaydı — üstelik en
     önemli içeriğin üstünde duruyordu.
   · Ayrıca implementasyon "lastik" hissi veriyordu: her mousemove'da
     `transition: transform .1s` yazıldığı için kart imleci TAKİP
     etmiyor, KOVALIYORDU.

   Yerine gelen: saf CSS hover — 4px kalkma, kenar bir tık aydınlanıyor,
   altına indigo bir glow düşüyor. Transform yok denecek kadar küçük,
   `will-change` kalıcı değil (eskiden 11 kart sayfa boyunca ayrı
   compositor katmanındaydı), reduced-motion'da 4px anında oluyor ki o
   da zararsız — 6°'lik anlık bir dönmenin aksine.
------------------------------------------------------------------- */

const FS_CSS = `
@keyframes fsOrbit{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}
@keyframes fsOrbitR{0%{transform:rotate(0)}100%{transform:rotate(-360deg)}}
@keyframes fsRing{0%,100%{transform:scale(1);opacity:.55}50%{transform:scale(1.05);opacity:.9}}
@keyframes fsLaunch{0%{transform:translate(0,0);opacity:0}10%{opacity:1}55%{opacity:1}70%{transform:translate(var(--lx),var(--ly));opacity:0}100%{transform:translate(var(--lx),var(--ly));opacity:0}}
@keyframes fsPerfect{0%,58%{transform:scale(0);opacity:0}66%{transform:scale(1.3);opacity:1}82%{transform:scale(1);opacity:.9}100%{transform:scale(1.4);opacity:0}}
@keyframes fsStar{0%,100%{opacity:.15}50%{opacity:.8}}

.fs { position:relative; width:100%; height:190px; background:radial-gradient(ellipse at 50% 50%, rgba(0,229,255,.06), #060810 70%); border-radius:14px; overflow:hidden; }
.fs-star { position:absolute;width:2px;height:2px;background:#cdeffd;border-radius:50%;animation:fsStar 3s ease-in-out infinite }
.fs-ring { position:absolute;border-radius:50%;border:2px solid;animation:fsRing 3s ease-in-out infinite }
.fs-orbit { position:absolute;width:0;height:0 }
.fs-dot { position:absolute;border-radius:50% }
.fs-launch { position:absolute;width:9px;height:9px;border-radius:50%;animation:fsLaunch 3.4s ease-in-out infinite }
.fs-perfect { position:absolute;font-weight:900;font-size:13px;letter-spacing:1px;animation:fsPerfect 3.4s ease-in-out infinite }
`;

function ForzaShiftScene() {
  const rings = [
    { left: '26%', top: 96, r: 24, color: '#00E5FF', dur: '4s', rev: false },
    { left: '52%', top: 70, r: 18, color: '#FF00E5', dur: '3s', rev: true },
    { left: '76%', top: 112, r: 28, color: '#FF6600', dur: '5s', rev: false },
  ];
  const stars = [[30, 28], [90, 120], [150, 40], [210, 150], [300, 30], [360, 130], [420, 60]];
  return (
    <div className="fs">
      <style>{FS_CSS}</style>
      {stars.map(([l, t], i) => (<div key={i} className="fs-star" style={{ left: `${l}px`, top: `${t}px`, animationDelay: `${i * 0.45}s` }} />))}

      {rings.map((rg, i) => (
        <div key={i}>
          <div className="fs-ring" style={{ left: rg.left, top: `${rg.top}px`, width: `${rg.r * 2}px`, height: `${rg.r * 2}px`, marginLeft: `-${rg.r}px`, marginTop: `-${rg.r}px`, borderColor: rg.color, boxShadow: `0 0 10px ${rg.color}55, inset 0 0 8px ${rg.color}33`, animationDelay: `${i * 0.5}s` }} />
          <div className="fs-orbit" style={{ left: rg.left, top: `${rg.top}px`, animation: `${rg.rev ? 'fsOrbitR' : 'fsOrbit'} ${rg.dur} linear infinite` }}>
            <div className="fs-dot" style={{ left: '0', top: '0', width: '8px', height: '8px', margin: '-4px 0 0 -4px', transform: `translateX(${rg.r}px)`, background: rg.color, boxShadow: `0 0 8px ${rg.color}, 0 0 14px ${rg.color}aa` }} />
          </div>
        </div>
      ))}

      <div style={{ position: 'absolute', left: '50%', top: '72px' }}>
        <div className="fs-launch" style={{ left: '-4px', top: '-4px', background: '#FF00E5', boxShadow: '0 0 8px #FF00E5, 0 0 16px #FF00E5', '--lx': '78px', '--ly': '40px' }} />
        <div className="fs-perfect" style={{ left: '66px', top: '32px', color: '#FF6600', textShadow: '0 0 8px #FF6600' }}>PERFECT</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   Torpidodan — gece galerisinde ekspertiz (2026-09-27).

   Oyun (~/Desktop/projects/torpidodan) koyu "gece galerisi" + galeri
   sarısı + TR evrak estetiği kullanıyor ve tek cümlesi şu: gerçek değeri
   asla göremezsin, ekspertize para verdikçe tahminin belirsizlik bandı
   daralır. Sahne o döngünün 12 sn'lik hâli; her tur başka bir ilan:

     göz kararı (±%51) → tarama → temel (±%22) → tarama → tam (±%7)
     → gizli kusur → "pahalı duruyor" → pazarlık → el sıkışma
     → ışıklar söner, galeriye sıradaki araç gelir

   · Renkler oyunun `src/styles/tokens.css`'inden birebir: ink zemin,
     --sari #f7bd3f, plaka mavisi, kaporta skalası (orijinal/lokal/
     boyalı/değişen), --kar, --zarar, --amber.
   · Araçlar oyunun kendi çizimleri (`public/arac/*.webp`, 640×427,
     şeffaf) → `public/games/torpidodan/`. Kullanıcının isteğiyle üç
     grup: Klior gibiler, Fulanya gibiler, Porsen gibiler. Klior'un
     kırmızısı mercan turuncuya, Fulanya'nın gümüşü beyaza çevrildi
     (yalnız bu sitedeki kopyalar; oyunun dosyaları aynı).
   · SAYILAR UYDURMA DEĞİL. Her araç, oyunun domain koduyla üretilmiş
     gerçek bir ilan: `generateListing` + üç seviyede `inspect()` +
     `estimateHint()`, bütün beceriler 0. Pazarlık da oyunun
     `openNegotiation` + `makeOffer`'ıyla oynandı: oyuncu tam ekspertiz
     tahmininin %3 altından yuvarlak bir teklif veriyor, satıcı kabul
     ediyor (teklif gerçek değere bağlı gizli tabanın üstünde). Klior
     2020, Fulanya 2012 ve beyaz olacak şekilde arandı. `seed` alanı
     `createRng` tohumu — tekrar üretmek için bkz. src/CLAUDE.md.
   · Bant oyundaki `UncertaintyBar`/`NegoEstimate` ile aynı: eksen sabit
     (göz kararı bandı), altın iğne tahmin, mavi iğne masadaki fiyat.
     `mark` = `estimateHint().priceMark` (son eleman anlaşılan fiyat),
     `delta` = (fiyat − tahmin) / tahmin → alt yazılardaki yüzdeler.
   · Hasar lekeleri oyundaki `ArtWear` dili (dolgu .36, çerçeve, 38°
     tarama, harf) ama kutu değil, her görselin panellerine elle
     oturtulmuş çokgenler (640×427 görsel koordinatı). Tarama çizgisi
     geçerken boyanıyorlar: boyalı/lokal birinci taramada (temel),
     değişen ikincide (tam). Hangi parçanın ne olduğu simülasyondan;
     iki kapılılarda (Porsen, M8.5) arka kapısı hasarsız ilan seçildi.
   · Görselin üstündeki rozet oyundaki `art__marks` kuralıyla: boyalı
     varsa B, değişen bulununca D. Lokal boya B saymaz (`isRepainted`).

   Zaman çizelgesi CSS'te (tek 12 sn'lik döngü, yalnız transform/
   opacity). Araç değişimi React'te: `tdDim` her tur bittiğinde
   `animationiteration` atıyor, o an ışık tamamen sönük ve bütün yazılar
   gizli — değişim görünmüyor. Ekran dışında `.gc-idle` animasyonu
   durdurduğu için tur da ilerlemiyor. Hareket azaltmada animasyon
   kalkar, ilk araç ve TABAN stiller (el sıkışma karesi) kalır; yeni bir
   öğe eklerken taban stilini de "anlaşma" hâline göre yaz.
------------------------------------------------------------------- */
const TD_DIR = '/games/torpidodan/';

// panels: [durum, çokgen, harfX, harfY] — koordinatlar 640×427 görselde.
const TD_CARS = [
  {
    img: 'klior', brand: 'Renohut', model: 'Klior', year: 2020, km: 119110, seed: 1404595,
    ask: 552233, deal: 454000, delta: [0.0821, 0.1839, 0.1792], mark: [0.581, 0.68, 0.676, 0.47],
    flag: 'tramerHidden', tramer: 115470,
    panels: [
      ['degisen', 'M157 140L343 152L338 170L320 183L297 191L243 207L173 227L90 215L42 206L42 192L60 173L103 152Z', 185, 192],
      ['boyali', 'M297 191L320 183L338 170L343 153L378 158L382 200L385 245L384 270L372 256L356 244L336 237L314 237L294 243L278 254L266 268L256 262L262 240L280 214Z', 334, 224],
    ],
  },
  {
    img: 'fulanya', brand: 'Renohut', model: 'Fulanya', year: 2012, km: 269819, seed: 1241903,
    ask: 151783, deal: 123000, delta: [0.3572, 0.1714, 0.192], mark: [0.85, 0.668, 0.688, 0.467],
    flag: 'tramerHidden', tramer: 112796,
    panels: [
      ['boyali', 'M165 150L350 161L325 180L300 201L235 214L172 226L110 219L52 209L50 197L90 176L125 160Z', 193, 199],
      ['degisen', 'M300 202L325 180L347 162L372 168L376 210L378 250L377 283L370 252L356 236L331 230L302 236L282 248L284 232L291 218Z', 340, 221],
      ['lokalBoyali', 'M374 173L486 161L487 220L483 279L381 292L377 232Z', 431, 237],
    ],
  },
  {
    img: 'porsen', brand: 'Porsen', model: 'Dokuzbirlik', year: 2012, km: 291986, seed: 1845784,
    ask: 1757282, deal: 1293000, delta: [0.2134, 0.0564, 0.3175], mark: [0.709, 0.555, 0.811, 0.47],
    flag: 'tramerHidden', tramer: 958932,
    panels: [
      ['degisen', 'M228 222L236 196L282 174L322 165L380 163L402 170L405 225L406 282L398 262L386 240L368 227L350 220L330 221L312 228L302 238L266 245L231 240Z', 324, 217],
      ['boyali', 'M406 173L525 155L531 190L529 235L524 268L408 293L405 230Z', 467, 234],
    ],
  },
  {
    img: 'yarisir', brand: 'Yota', model: 'Yarışır', year: 2010, km: 239205, seed: 228680,
    ask: 328964, deal: 240000, delta: [0.2565, 0.1526, 0.3248], mark: [0.751, 0.65, 0.818, 0.467],
    flag: 'tramerHidden', tramer: 160390,
    panels: [
      ['degisen', 'M380 191L500 166L502 230L500 296L396 315L388 250Z', 445, 252],
      ['boyali', 'M502 166L575 146L583 180L576 213L558 235L545 265L541 288L502 296Z', 536, 226],
      ['lokalBoyali', 'M578 146L598 149L603 180L620 195L623 215L618 235L600 223L580 220L560 231L576 213L583 180Z', 597, 207],
    ],
  },
  {
    img: 'degea', brand: 'Fiyat', model: 'DeGea', year: 2018, km: 107647, seed: 16730,
    ask: 512101, deal: 433000, delta: [-0.1566, 0.0936, 0.1455], mark: [0.346, 0.592, 0.643, 0.469],
    flag: 'tramerHidden', tramer: 108520,
    panels: [
      ['degisen', 'M500 154L580 138L586 165L581 199L566 220L555 241L550 265L498 278L499 215Z', 537, 214],
      ['boyali', 'M581 138L608 143L611 170L629 185L634 210L631 234L615 225L595 222L570 226L566 220L581 199L586 165Z', 603, 204],
    ],
  },
  {
    img: 'm85', brand: 'BMB', model: 'M8.5', year: 2020, km: 90822, seed: 1695625,
    ask: 2564126, deal: 1967000, delta: [-0.086, 0.0149, 0.2639], mark: [0.416, 0.515, 0.759, 0.47],
    flag: 'kmRollback', tramer: 0,
    panels: [
      ['degisen', 'M334 203L370 185L415 168L429 168L431 210L433 260L425 235L408 215L380 208L350 210L328 225L323 223L330 213Z', 394, 212],
      ['boyali', 'M433 161L540 150L546 190L543 235L538 245L434 261L431 210Z', 487, 216],
    ],
  },
  {
    img: 'kroket', brand: 'DasVolk', model: 'Kroket', year: 2025, km: 8817, seed: 57705,
    ask: 1923628, deal: 1544000, delta: [0.463, 0.2091, 0.2084], mark: [0.954, 0.705, 0.704, 0.471],
    flag: 'tramerHidden', tramer: 167019,
    panels: [
      ['degisen', 'M503 161L580 153L585 180L580 210L566 234L556 260L551 279L508 286L505 225Z', 539, 225],
      ['lokalBoyali', 'M581 153L616 158L620 185L631 198L633 220L629 238L613 228L598 223L580 225L566 234L580 210L585 180Z', 604, 208],
    ],
  },
  {
    img: 'kolalara', brand: 'Yota', model: 'Kolalara', year: 2017, km: 215909, seed: 143893,
    ask: 763789, deal: 667000, delta: [0.3628, 0.1304, 0.1101], mark: [0.856, 0.628, 0.608, 0.47],
    flag: 'tramerHidden', tramer: 107237,
    panels: [
      ['degisen', 'M155 158L345 168L335 183L313 206L250 219L185 230L128 225L73 219L55 203L85 180L120 166Z', 196, 205],
      ['boyali', 'M313 206L335 183L345 168L395 176L398 240L400 298L392 265L376 245L350 236L322 238L300 250L287 268L293 240L304 221Z', 356, 227],
      ['lokalBoyali', 'M500 165L580 150L588 180L583 210L568 233L556 260L550 280L505 289L502 230Z', 539, 226],
    ],
  },
  {
    img: 'sivil-r', brand: 'Honto', model: 'Sivil R', year: 2017, km: 122080, seed: 138673,
    ask: 1192829, deal: 1041000, delta: [0.3094, 0.104, 0.1105], mark: [0.803, 0.602, 0.608, 0.47],
    flag: 'tramerHidden', tramer: 150674,
    panels: [
      ['degisen', 'M175 150L362 161L345 178L305 199L250 210L203 220L136 215L70 210L55 197L85 170L128 157Z', 200, 196],
      ['boyali', 'M305 199L345 178L362 161L392 165L396 230L400 293L395 262L382 240L360 228L335 227L315 236L302 250L300 228Z', 356, 219],
    ],
  },
];

const TD_HARF = { boyali: 'B', lokalBoyali: 'L', degisen: 'D' };

/** Oyundaki NegoEstimate alt yazısının aynısı, simülasyonun sayılarıyla. */
function tdCaptions(car, w, fmt) {
  const tl = (n) => `${fmt.format(n)} TL`;
  const pct = (d) => w.pct.replace('{n}', Math.abs(Math.round(d * 100)));
  const inside = (d) =>
    Math.round(d * 100) === 0 ? w.same : w.inside.replace('{p}', pct(d)).replace('{dir}', d > 0 ? w.up : w.down);
  return [
    inside(car.delta[0]),
    inside(car.delta[1]),
    w.flags[car.flag].replace('{tl}', tl(car.tramer)),
    w.above.replace('{p}', pct(car.delta[2])),
    w.dealLine.replace('{tl}', tl(car.deal)),
  ];
}

const TD_CSS = `
/* Zaman çizelgesi (12 sn, %1 = 0,12 sn):
   0–3      ışık titreyip yanar, yazılar belirir | 20,5–29,5  1. tarama (boyalı, lokal)
   30       TEMEL: bant ±%22                     | 43,5–52,5  2. tarama (değişen)
   53       TAM: bant ±%7, gizli kusur           | 63         "pahalı duruyor", iğne yanıp söner
   73,5–76  pazarlık: iğne banda girer           | 95,5–100   yazılar söner, ışık titreyip kararır
   100 = 0  React sıradaki aracı koyar (tdDim'in animationiteration'ı) */
@keyframes tdBar{0%{opacity:.15}1.2%{opacity:1}2%{opacity:.4}3.2%,95.4%{opacity:1}96.2%{opacity:.3}97%{opacity:.9}97.8%{opacity:.2}98.6%,100%{opacity:.15}}
@keyframes tdDim{0%{opacity:.82}1.2%{opacity:.45}2%{opacity:.7}3.2%,95.4%{opacity:0}96.2%{opacity:.5}97%{opacity:.2}97.8%{opacity:.6}98.6%,100%{opacity:.82}}
@keyframes tdHold{0%,.6%{opacity:0}3%,95.4%{opacity:1}96.8%,100%{opacity:0}}
@keyframes tdScan{0%,20%{transform:translateX(-6%);opacity:0}20.8%,29.2%{opacity:1}30%{transform:translateX(106%);opacity:0}30.1%,43%{transform:translateX(-6%);opacity:0}43.8%,52.2%{opacity:1}53%,100%{transform:translateX(106%);opacity:0}}
@keyframes tdWipeA{0%,20.54%{transform:translateX(-100%)}29.46%,97%{transform:translateX(0)}97.5%,100%{transform:translateX(-100%)}}
@keyframes tdWipeAIn{0%,20.54%{transform:translateX(100%)}29.46%,97%{transform:translateX(0)}97.5%,100%{transform:translateX(100%)}}
@keyframes tdWipeB{0%,43.54%{transform:translateX(-100%)}52.46%,97%{transform:translateX(0)}97.5%,100%{transform:translateX(-100%)}}
@keyframes tdWipeBIn{0%,43.54%{transform:translateX(100%)}52.46%,97%{transform:translateX(0)}97.5%,100%{transform:translateX(100%)}}
@keyframes tdMarkB{0%,29.4%{opacity:0;transform:scale(.5)}30.2%{opacity:1;transform:scale(1.18)}31%,52.6%{opacity:1;transform:scale(1)}53.2%,100%{opacity:0;transform:scale(1)}}
@keyframes tdMarkD{0%,52.4%{opacity:0;transform:scale(.5)}53.2%{opacity:1;transform:scale(1.18)}54%,100%{opacity:1;transform:scale(1)}}
@keyframes tdPip2{0%,29.8%{opacity:0;transform:scale(.4)}30.6%{opacity:1;transform:scale(1.35)}31.4%,100%{opacity:1;transform:scale(1)}}
@keyframes tdPip3{0%,52.8%{opacity:0;transform:scale(.4)}53.6%{opacity:1;transform:scale(1.35)}54.4%,100%{opacity:1;transform:scale(1)}}
@keyframes tdT1{0%,29.8%{opacity:1;transform:translateY(0)}30.6%,100%{opacity:0;transform:translateY(-3px)}}
@keyframes tdT2{0%,29.8%{opacity:0;transform:translateY(3px)}30.6%,52.8%{opacity:1;transform:translateY(0)}53.6%,100%{opacity:0;transform:translateY(-3px)}}
@keyframes tdT3{0%,52.8%{opacity:0;transform:translateY(3px)}53.6%,100%{opacity:1;transform:translateY(0)}}
@keyframes tdC3{0%,52.8%{opacity:0;transform:translateY(3px)}53.6%,62.8%{opacity:1;transform:translateY(0)}63.6%,100%{opacity:0;transform:translateY(-3px)}}
@keyframes tdC4{0%,62.8%{opacity:0;transform:translateY(3px)}63.6%,72.8%{opacity:1;transform:translateY(0)}73.6%,100%{opacity:0;transform:translateY(-3px)}}
@keyframes tdC5{0%,73.4%{opacity:0;transform:translateY(3px)}74.4%,100%{opacity:1;transform:translateY(0)}}
@keyframes tdZone{0%{transform:scaleX(1)}7%{transform:scaleX(.965)}14%{transform:scaleX(1)}21%{transform:scaleX(.965)}29.8%{transform:scaleX(1);animation-timing-function:cubic-bezier(.22,1.15,.36,1)}33%{transform:scaleX(.4235)}52.8%{transform:scaleX(.4235);animation-timing-function:cubic-bezier(.22,1.15,.36,1)}56%,100%{transform:scaleX(.1353)}}
@keyframes tdAsk{0%,29.8%{transform:translateX(var(--td-m0));animation-timing-function:cubic-bezier(.22,1.15,.36,1)}33%{transform:translateX(var(--td-m1))}52.8%{transform:translateX(var(--td-m1));animation-timing-function:cubic-bezier(.22,1.15,.36,1)}56%{transform:translateX(var(--td-m2))}73.4%{transform:translateX(var(--td-m2));animation-timing-function:cubic-bezier(.65,0,.35,1)}76.4%,100%{transform:translateX(var(--td-m3))}}
@keyframes tdBlink{0%,63.6%{opacity:1}65%{opacity:.25}66.4%{opacity:1}67.8%{opacity:.25}69.2%{opacity:1}70.6%{opacity:.25}72%,100%{opacity:1}}
@keyframes tdV1{0%,73.6%{opacity:1;transform:translateY(0)}74.6%,100%{opacity:0;transform:translateY(-7px)}}
@keyframes tdV2{0%,73.8%{opacity:0;transform:translateY(7px)}74.8%,100%{opacity:1;transform:translateY(0)}}
@keyframes tdOld{0%,74.6%{opacity:0;transform:translateY(-3px)}75.8%,100%{opacity:1;transform:translateY(0)}}
@keyframes tdDeal{0%,73.8%{opacity:0}74.8%{opacity:1}80%,95.4%{opacity:.45}96.8%,100%{opacity:0}}

/* Sahne: oyunun gece galerisi — ink rampası, tavandan sodyum ışığı. */
.td { position:relative;width:100%;height:190px;border-radius:14px;overflow:hidden;isolation:isolate;container-type:inline-size;
  background:radial-gradient(58% 70% at 50% -6%,rgba(247,189,63,.16),transparent 72%),linear-gradient(180deg,#111821 0%,#0d131a 58%,#090d12 100%) }
.td-mono { font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-variant-numeric:tabular-nums }
/* Tek araçlık içerik: tur sonunda söner, yeni araçla belirir. */
.td-hold { animation:tdHold 12s linear infinite }

/* Tavandaki LED çubuğu + ışık konisi: oyunun menü görselindeki showroom. */
.td-bar { position:absolute;left:33%;right:33%;top:4px;height:2px;border-radius:2px;
  background:linear-gradient(90deg,transparent,#ffd166 18%,#fff0c4 50%,#ffd166 82%,transparent);
  box-shadow:0 0 10px rgba(247,189,63,.7),0 0 22px rgba(247,189,63,.35);animation:tdBar 12s linear infinite }
.td-cone { position:absolute;left:11%;right:11%;top:5px;height:118px;pointer-events:none;
  background:linear-gradient(180deg,rgba(255,209,102,.12),rgba(247,189,63,.035) 60%,transparent);
  clip-path:polygon(28% 0,72% 0,100% 100%,0 100%) }
.td-floor { position:absolute;left:0;right:0;top:86px;bottom:0;pointer-events:none;
  background:repeating-linear-gradient(90deg,transparent 0 22px,rgba(255,255,255,.03) 22px 23px);
  -webkit-mask-image:linear-gradient(180deg,transparent,#000 30%,transparent 90%);mask-image:linear-gradient(180deg,transparent,#000 30%,transparent 90%) }
.td-pool { position:absolute;left:50%;top:92px;width:250px;height:34px;margin-left:-125px;pointer-events:none;
  background:radial-gradient(closest-side,rgba(247,189,63,.2),rgba(247,189,63,.06) 60%,transparent) }
.td-shadow { position:absolute;left:50%;top:104px;width:176px;height:12px;margin-left:-88px;pointer-events:none;
  background:radial-gradient(closest-side,rgba(0,0,0,.6),transparent) }
/* Islak beton yansıması: aynı görsel, lastik hizasından ters çevrilmiş. */
.td-refl { position:absolute;left:50%;top:94px;width:174px;height:116px;margin-left:-87px;opacity:.13;transform:scaleY(-1);pointer-events:none;
  -webkit-mask-image:linear-gradient(to top,#000,transparent 32%);mask-image:linear-gradient(to top,#000,transparent 32%) }

/* Araç kutusu görselin oranında (640×427); çokgenler aynı koordinatta. */
.td-car { position:absolute;left:50%;top:12px;width:174px;height:116px;margin-left:-87px }
.td-img { position:absolute;inset:0;width:100%;height:100%;z-index:2 }

/* Hasar lekeleri — oyundaki ArtWear dili. Tarama çizgisiyle birlikte
   soldan sağa "boyanır": dış kutu açılırken iç kutu ters yönde kayıyor,
   içerik yerinde duruyor (yalnız transform, kompozitörde). */
.td-wear-all { position:absolute;inset:0;z-index:3;pointer-events:none }
.td-wipe { position:absolute;inset:0;overflow:hidden }
.td-wipe > div { position:absolute;inset:0 }
.td-wipe--a { animation:tdWipeA 12s linear infinite }
.td-wipe--a > div { animation:tdWipeAIn 12s linear infinite }
.td-wipe--b { animation:tdWipeB 12s linear infinite }
.td-wipe--b > div { animation:tdWipeBIn 12s linear infinite }
.td-wear { position:absolute;inset:0;width:100%;height:100%;overflow:visible }
.td-p .td-p-fill { fill-opacity:.36;stroke-opacity:.9;stroke-width:2.4;stroke-linejoin:round }
.td-p--boyali { fill:#e8b13c;stroke:#e8b13c }
.td-p--degisen { fill:#d8503f;stroke:#d8503f }
.td-p--lokalBoyali { fill:#4a90d9;stroke:#4a90d9 }
.td-hatch { fill:none;stroke:#090d12;stroke-opacity:.42;stroke-width:5 }
.td-harf { fill:#090d12;stroke:#eef1f3;stroke-width:7px;stroke-linejoin:round;paint-order:stroke;font-size:34px;font-weight:800 }

/* Tarama: gövdeye maskelenmiş ışık şeridi + üstünde ince ışın.
   Maske görseli satır içi stilden (araca göre değişiyor). */
.td-sheen { position:absolute;inset:0;z-index:4;pointer-events:none;
  -webkit-mask-position:0 0;-webkit-mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-position:0 0;mask-size:100% 100%;mask-repeat:no-repeat }
.td-sweep { position:absolute;inset:0;z-index:4;pointer-events:none;opacity:0;animation:tdScan 12s linear infinite }
.td-sheen .td-sweep i { position:absolute;top:0;bottom:0;left:-40px;width:42px;
  background:linear-gradient(90deg,transparent,rgba(255,240,196,.12) 55%,rgba(255,240,196,.55) 92%,rgba(255,255,255,.85)) }
.td-beam i { position:absolute;top:-4px;bottom:-8px;left:-1px;width:2px;border-radius:2px;
  background:linear-gradient(180deg,transparent,#fff0c4 18%,#f7bd3f 50%,#fff0c4 82%,transparent);
  box-shadow:0 0 8px rgba(247,189,63,.85),0 0 18px rgba(247,189,63,.4) }

/* Işık titremesi — araç değişimi bunun altında oluyor. */
.td-dim { position:absolute;inset:0;z-index:5;background:#090d12;opacity:0;pointer-events:none;animation:tdDim 12s linear infinite }

/* Görselin üstündeki durum işareti (oyundaki art__marks): boyalı varsa
   önce B, değişen bulununca yerini D alır — oyundaki kural da bu. Tarama
   bitip rapor çıktığı an belirir (seviye değiştiği an); panelin nerede
   olduğundan bağımsız, her araçta aynı zamanlama. */
.td-marks { position:absolute;left:20px;top:32px;z-index:6;width:14px;height:14px }
.td-mark { position:absolute;inset:0;display:grid;place-items:center;border-radius:4px;font-size:8.5px;font-weight:800;line-height:1;color:#090d12;box-shadow:0 2px 6px rgba(0,0,0,.45) }
.td-mark--b { background:#e8b13c;opacity:0;animation:tdMarkB 12s linear infinite }
.td-mark--d { background:#d8503f;animation:tdMarkD 12s linear infinite }

/* Plaka — oyundaki TR plakası: mavi şerit, açık yüz, mono rakam. Altında
   ilanın adı, yılı ve kilometresi (oyundaki pazarlık başlığı gibi). */
.td-plate { position:absolute;left:10px;top:10px;z-index:7;display:flex;height:16px;border-radius:3px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,.45) }
.td-plate-tr { display:grid;place-items:center;width:12px;background:#1450a8;color:#fff;font-size:5.5px;font-weight:800 }
.td-plate-no { display:flex;align-items:center;padding:0 5px;background:#eceff1;color:#14181c;font-size:9.5px;font-weight:700;letter-spacing:.06em;white-space:nowrap }
.td-info { position:absolute;left:10px;top:30px;z-index:7;text-shadow:0 1px 4px rgba(0,0,0,.7) }
.td-info b { display:block;font-size:8.5px;line-height:10px;font-weight:800;color:#eef1f3;white-space:nowrap }
.td-info span { display:block;margin-top:2px;font-size:7.5px;line-height:9px;color:#8d9aa6;white-space:nowrap }

/* Masadaki fiyat — galeri sarısı mono rakam; anlaşınca yuvarlanıp değişir. */
.td-price { position:absolute;right:10px;top:7px;z-index:7;text-align:right }
.td-price-lbl { display:block;font-size:6.5px;line-height:8px;font-weight:800;letter-spacing:.12em;color:#6fa8ff;white-space:nowrap }
.td-price-val { position:relative;display:block;height:15px;margin-top:1px;overflow:hidden }
.td-price-val span { display:block;font-size:12.5px;line-height:15px;font-weight:700;color:#f7bd3f;white-space:nowrap;text-shadow:0 0 12px rgba(247,189,63,.3) }
/* v1 akışta kalıp kutunun genişliğini verir; v2 üstüne biner. İkisi de
   mutlak olsaydı kutu etiket kadar daralır, rakamın solu kırpılırdı.
   İstenen ve anlaşılan fiyat aynı uzunlukta değilse kutu v1'e göre. */
.td-v1 { opacity:0;animation:tdV1 12s linear infinite }
.td-v2 { position:absolute;right:0;top:0;animation:tdV2 12s linear infinite }
.td-price-old { display:block;margin-top:1px;font-size:7.5px;line-height:9px;color:#63707c;text-decoration:line-through;animation:tdOld 12s linear infinite }

/* Tahmin paneli — oyundaki NegoEstimate'in küçük hâli: pip + seviye + ±%,
   belirsizlik bandı, alt satırda karar. */
.td-hud { position:absolute;left:10px;right:10px;bottom:8px;z-index:7;padding:7px 10px;border-radius:11px;border:1px solid #1d2833;
  background:radial-gradient(120% 90% at 0% 0%,rgba(247,189,63,.14),transparent 50%),linear-gradient(168deg,rgba(23,33,44,.94),rgba(13,19,26,.94) 64%);
  box-shadow:0 10px 26px -12px rgba(0,0,0,.75),inset 0 1px 0 rgba(255,255,255,.07) }
.td-hud::after { content:'';position:absolute;inset:-1px;border-radius:inherit;border:1px solid rgba(52,185,120,.8);box-shadow:0 0 16px -3px rgba(52,185,120,.5);opacity:.45;pointer-events:none;animation:tdDeal 12s linear infinite }
.td-head { display:flex;align-items:center;gap:6px;height:11px }
.td-pips { display:flex;gap:3px;flex-shrink:0 }
.td-pip { position:relative;width:6px;height:6px;border-radius:50%;background:#2e3f50 }
.td-pip::after { content:'';position:absolute;inset:0;border-radius:50%;background:#f7bd3f;box-shadow:0 0 6px rgba(247,189,63,.65) }
.td-pip:nth-child(2)::after { animation:tdPip2 12s linear infinite }
.td-pip:nth-child(3)::after { animation:tdPip3 12s linear infinite }
.td-title,.td-pct,.td-cap { position:relative;height:11px }
.td-title { flex:1;min-width:0 }
.td-pct { width:40px;flex-shrink:0 }
.td-title span,.td-pct span,.td-cap span { position:absolute;top:0;white-space:nowrap;line-height:11px }
.td-title span { left:0;font-size:8px;font-weight:800;letter-spacing:.08em;color:#8d9aa6 }
.td-pct span { right:0;font-size:8.5px;font-weight:700;color:#8d9aa6 }
.td-pct .td-s3 { color:#34b978 }
.td-s1 { opacity:0;animation:tdT1 12s linear infinite }
.td-s2 { opacity:0;animation:tdT2 12s linear infinite }
.td-s3 { animation:tdT3 12s linear infinite }
.td-track { position:relative;height:10px;margin-top:6px;border-radius:999px;border:1px solid #1d2833;background:linear-gradient(180deg,#090d12,#0d131a);box-shadow:inset 0 1px 3px rgba(0,0,0,.5) }
.td-zone { position:absolute;inset:2px;border-radius:999px;transform:scaleX(.1353);animation:tdZone 12s linear infinite;
  background:linear-gradient(90deg,transparent,rgba(247,189,63,.36) 22%,rgba(247,189,63,.36) 78%,transparent) }
.td-est { position:absolute;top:1px;bottom:1px;left:50%;width:2px;margin-left:-1px;border-radius:2px;background:#f7bd3f;box-shadow:0 0 6px rgba(247,189,63,.6) }
.td-ask { position:absolute;inset:0;transform:translateX(var(--td-m3));animation:tdAsk 12s linear infinite }
.td-ask i { position:absolute;top:-3px;bottom:-3px;left:50%;width:2px;margin-left:-1px;border-radius:2px;background:#1c63c9;box-shadow:0 0 8px rgba(28,99,201,.75);animation:tdBlink 12s linear infinite }
.td-ask i::after { content:'';position:absolute;top:-5px;left:50%;margin-left:-3.5px;border-left:3.5px solid transparent;border-right:3.5px solid transparent;border-top:5px solid #1c63c9 }
.td-cap { margin-top:6px }
.td-cap span { left:0;font-size:8.5px;font-weight:600;color:#8d9aa6 }
.td-cap .td-c3 { color:#e0783a;opacity:0;animation:tdC3 12s linear infinite }
.td-cap .td-c4 { color:#e6493c;opacity:0;animation:tdC4 12s linear infinite }
.td-cap .td-c5 { color:#34b978;animation:tdC5 12s linear infinite }

/* Geniş kartta (masaüstü iki sütun) araç sahnede küçük kalıyordu: kutuyu
   büyüt, lastik hizası panelin üstünde kalsın. Yansıma yine lastik
   hizasından (4 + 131 × 0,853 ≈ 116) ters çevriliyor. */
@container (min-width:440px) {
  .td-car { top:4px;width:196px;height:131px;margin-left:-98px }
  .td-refl { top:97px;width:196px;height:131px;margin-left:-98px }
  .td-shadow { top:110px;width:198px;margin-left:-99px }
  .td-pool { top:98px;width:280px;margin-left:-140px }
}

@media (prefers-reduced-motion: reduce) { .td, .td *, .td *::before, .td *::after { animation:none !important } }
`;

function TorpidodanScene() {
  const { t, lang } = useLang();
  const w = t.games.scenes.torpidodan;
  const [index, setIndex] = useState(0);
  const car = TD_CARS[index];
  const src = `${TD_DIR}${car.img}.webp`;
  const nextSrc = `${TD_DIR}${TD_CARS[(index + 1) % TD_CARS.length].img}.webp`;
  const fmt = new Intl.NumberFormat(lang === 'tr' ? 'tr-TR' : 'en-US');
  const captions = tdCaptions(car, w, fmt);
  const price = `${fmt.format(car.ask)} TL`;
  const hasB = car.panels.some(([state]) => state === 'boyali');

  // Sıradaki aracın görselini bir tur önceden indirip çöz: değişim anında
  // boş kare kalmasın. Hepsini baştan yüklemiyoruz — iOS bellek bütçesi
  // (bkz. CLAUDE.md "Görsel bütçesi"), aynı anda en fazla iki araç.
  useEffect(() => {
    const img = new Image();
    img.src = nextSrc;
    img.decode?.().catch(() => {});
  }, [nextSrc]);

  // Işık tamamen sönükken (tdDim'in tur sonu) sıradaki araç.
  const onIteration = (e) => {
    if (e.animationName === 'tdDim') setIndex((n) => (n + 1) % TD_CARS.length);
  };

  // İğnenin yeri: 0.5 bandın ortası; kutu genişliğinin yüzdesi olarak kaydırılıyor.
  const needle = Object.fromEntries(car.mark.map((m, i) => [`--td-m${i}`, `${((m - 0.5) * 100).toFixed(1)}%`]));
  const mask = `url(${src})`;

  const wear = (pass) => (
    <div className={`td-wipe td-wipe--${pass}`}>
      <div>
        <svg className="td-wear" viewBox="0 0 640 427" aria-hidden="true" focusable="false">
          {car.panels
            .filter(([state]) => (pass === 'b') === (state === 'degisen'))
            .map(([state, d, x, y]) => (
              <g key={state} className={`td-p td-p--${state}`}>
                <path className="td-p-fill" d={d} />
                <path d={d} fill="url(#tdHatch)" stroke="none" />
                <text className="td-harf" x={x} y={y} textAnchor="middle">{TD_HARF[state]}</text>
              </g>
            ))}
        </svg>
      </div>
    </div>
  );

  return (
    <div className="td" aria-hidden="true" style={needle} onAnimationIteration={onIteration}>
      <style>{TD_CSS}</style>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
        <defs>
          <pattern id="tdHatch" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
            <path className="td-hatch" d="M0 0H22" />
          </pattern>
        </defs>
      </svg>
      <div className="td-cone" />
      <div className="td-bar" />
      <div className="td-floor" />
      <div className="td-pool" />
      <div className="td-shadow" />
      {/* loading="lazy" şart: Preloader ekrandaki eager görselleri sayıyor (bkz. LoreScene). */}
      <img className="td-refl" src={src} alt="" loading="lazy" decoding="async" width={640} height={427} />

      <div className="td-car">
        <img className="td-img" src={src} alt="" loading="lazy" decoding="async" width={640} height={427} />
        <div className="td-wear-all td-hold">
          {wear('a')}
          {wear('b')}
        </div>
        <div className="td-sheen" style={{ WebkitMaskImage: mask, maskImage: mask }}>
          <div className="td-sweep"><i /></div>
        </div>
        <div className="td-sweep td-beam"><i /></div>
        <div className="td-marks td-hold">
          {hasB && <span className="td-mark td-mark--b">B</span>}
          <span className="td-mark td-mark--d">D</span>
        </div>
      </div>
      <div className="td-dim" />

      <div className="td-plate">
        <span className="td-plate-tr">TR</span>
        <span className="td-plate-no td-mono">34 ARDO 95</span>
      </div>
      <div className="td-info td-hold">
        <b>{car.brand} {car.model}</b>
        <span className="td-mono">{car.year} · {fmt.format(car.km)} km</span>
      </div>

      <div className="td-price td-hold">
        <span className="td-price-lbl">{w.ask}</span>
        <span className="td-price-val td-mono">
          <span className="td-v1">{price}</span>
          <span className="td-v2">{fmt.format(car.deal)} TL</span>
        </span>
        <span className="td-price-old td-mono">{price}</span>
      </div>

      <div className="td-hud">
        <div className="td-hold">
          <div className="td-head">
            <span className="td-pips"><i className="td-pip" /><i className="td-pip" /><i className="td-pip" /></span>
            <span className="td-title">
              {w.levels.map((l, i) => <span key={l} className={`td-s${i + 1}`}>{l}</span>)}
            </span>
            <span className="td-pct td-mono">
              {w.bands.map((b, i) => <span key={b} className={`td-s${i + 1}`}>{b}</span>)}
            </span>
          </div>
          <div className="td-track">
            <span className="td-zone" />
            <span className="td-est" />
            <span className="td-ask"><i /></span>
          </div>
          <div className="td-cap">
            {captions.map((c, i) => (
              <span key={i} className={i < 2 ? `td-s${i + 1}` : `td-c${i + 1}`}>{c}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}


function StatusBadge({ status, label }) {
  const { t } = useLang();
  if (status === 'live') {
    // i18n metni "● Yayında" — nokta metnin içinde. Canlı halka onun
    // yerine geçiyor, metindeki noktayı göstermiyoruz (iki nokta olmasın).
    const text = t.games.statusLive.replace(/^●\s*/, '');
    return (
      <span className="inline-flex items-center gap-2 text-[10px] font-black tracking-widest bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1 rounded-full uppercase">
        <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
          <span className="adk-ping absolute inset-0 rounded-full bg-emerald-400" />
          <span className="relative h-1.5 w-1.5 rounded-full bg-emerald-400" />
        </span>
        {text}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center text-[10px] font-black tracking-widest bg-amber-500/10 text-amber-400 border border-amber-500/20 px-3 py-1 rounded-full uppercase">
      {/* Ortak rozet "Çok Yakında" diyor; tarihi belirsizleşen yapımlar
          i18n'den kendi `statusLabel`'ını verip bunu yumuşatabilir. */}
      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mr-1.5 animate-pulse" />
      {label || t.games.statusSoon}
    </span>
  );
}

const LORE_CSS = `
@keyframes lrCam{0%,100%{transform:translate(-50%,-50%) scale(1)}50%{transform:translate(calc(-50% - 9px),calc(-50% + 4px)) scale(1.045)}}
@keyframes lrHalo{0%,100%{opacity:.3;transform:translate(-50%,-50%) scale(1)}22%{opacity:.58;transform:translate(-50%,-50%) scale(1.12)}46%{opacity:.36;transform:translate(-50%,-50%) scale(.94)}72%{opacity:.66;transform:translate(-50%,-50%) scale(1.06)}}
@keyframes lrFlame{0%,100%{opacity:.32;transform:translate(-50%,-50%) scale(1,1)}28%{opacity:.68;transform:translate(-50%,-50%) scale(.87,1.2)}58%{opacity:.42;transform:translate(-50%,-50%) scale(1.12,.9)}}
@keyframes lrEmber{0%{opacity:0;transform:translate(0,0)}14%{opacity:.9}100%{opacity:0;transform:translate(var(--dx,0px),-54px)}}
@keyframes lrMist{0%{transform:translateX(-6%)}100%{transform:translateX(0)}}
@keyframes lrSpark{0%,100%{opacity:.06}50%{opacity:.8}}
@keyframes lrSky{0%,100%{opacity:.16}50%{opacity:.4}}
@keyframes lrGlint{0%,56%{opacity:0;transform:translateX(-70%) rotate(41deg)}64%{opacity:.5}80%,100%{opacity:0;transform:translateX(470%) rotate(41deg)}}

/* Görselin cover geometrisini birebir yeniden üretir: en az kutu kadar geniş,
   en boy oranı 1536/486 sabit, taşan kısmı .lr kırpıyor. 601px = 190px × 3.1605
   (kutu yüksekliğinde cover için gereken genişlik). aspect-ratio desteklemeyen
   eski Safari'de height:100%'e düşer — hizalama bozulur ama sahne çalışır. */
.lr-stage { position:absolute;left:50%;top:50%;width:max(100%,601px);height:100%;transform:translate(-50%,-50%);animation:lrCam 26s ease-in-out infinite }
@supports (aspect-ratio:1/1){ .lr-stage { height:auto;aspect-ratio:1536/486 } }
.lr-art { position:absolute;inset:0;width:100%;height:100%;object-fit:cover }

/* Meşaleler — halo geniş ve yumuşak, alev dili dar ve parlak; ikisi farklı
   sürede titreyince mekanik senkron hissi kayboluyor. */
.lr-halo { position:absolute;width:11%;height:34%;transform:translate(-50%,-50%);border-radius:50%;pointer-events:none;mix-blend-mode:screen;background:radial-gradient(circle,rgba(186,142,255,.3),rgba(139,92,246,.11) 45%,transparent 70%) }
.lr-flame { position:absolute;width:3.6%;height:21%;transform:translate(-50%,-50%);border-radius:50% 50% 44% 44%;pointer-events:none;mix-blend-mode:screen;background:radial-gradient(ellipse at 50% 62%,rgba(236,224,255,.42),rgba(178,124,255,.2) 48%,transparent 76%) }

/* Köz ve parıltılar 2px kare — görsel pixel art, yuvarlak parçacık sırıtırdı. */
.lr-ember { position:absolute;width:2px;height:2px;pointer-events:none;background:#d9b8ff;box-shadow:0 0 4px rgba(186,142,255,.8);animation:lrEmber 5s linear infinite }
.lr-spark { position:absolute;width:2px;height:2px;pointer-events:none;background:#e3ccff;animation:lrSpark 5.4s ease-in-out infinite }

.lr-mist { position:absolute;left:-3%;top:38%;width:112%;height:44%;pointer-events:none;background:radial-gradient(ellipse 20% 55% at 16% 52%,rgba(163,146,214,.11),transparent 72%),radial-gradient(ellipse 16% 48% at 46% 62%,rgba(163,146,214,.09),transparent 72%),radial-gradient(ellipse 24% 60% at 76% 48%,rgba(163,146,214,.1),transparent 72%);animation:lrMist 34s ease-in-out infinite alternate }
.lr-sky { position:absolute;left:55%;top:0;width:36%;height:42%;transform:translateX(-50%);pointer-events:none;mix-blend-mode:screen;background:radial-gradient(ellipse at 50% 0%,rgba(198,206,255,.26),transparent 68%);animation:lrSky 9.5s ease-in-out infinite }

/* Kılıç parıltısı: kutu kılıcın sınırlayıcı dikdörtgeni, maske de o kutunun
   sol-üst → sağ-alt köşegeni (41°, namlunun eğimi). Parıltı çubuğu namluya
   dik duruyor, maske sayesinde yalnızca bıçağın üstünde görünüyor. */
.lr-blade { position:absolute;left:50.2%;top:57.5%;width:10.6%;height:28%;overflow:hidden;pointer-events:none;mix-blend-mode:screen;-webkit-mask-image:linear-gradient(41deg,transparent 43%,#000 48.5%,#000 53.5%,transparent 59%);mask-image:linear-gradient(41deg,transparent 43%,#000 48.5%,#000 53.5%,transparent 59%) }
.lr-glint { position:absolute;left:0;top:-40%;width:15%;height:180%;background:linear-gradient(90deg,transparent,rgba(226,234,255,.75),transparent);animation:lrGlint 7.2s ease-in-out infinite }

@media (prefers-reduced-motion: reduce) { .lr, .lr * { animation: none !important } }
`;

/* Köz kaynakları meşale alevlerinin tepesi; sıçrama yönü ve süre elle
   dağıtıldı ki altı köz ritmik bir sıra gibi görünmesin. */
const LORE_EMBERS = [
  { left: '16.3%', top: '43%', dx: '-6px', delay: '0s', dur: '5.2s' },
  { left: '17.4%', top: '41%', dx: '5px', delay: '1.7s', dur: '4.4s' },
  { left: '18.2%', top: '44%', dx: '-3px', delay: '3.2s', dur: '5.8s' },
  { left: '79.6%', top: '51%', dx: '5px', delay: '.9s', dur: '4.8s' },
  { left: '80.6%', top: '49%', dx: '-5px', delay: '2.4s', dur: '5.5s' },
  { left: '81.5%', top: '52%', dx: '4px', delay: '3.9s', dur: '4.2s' },
];

/* Görselde zaten mor toz zerreleri var; bunlar onların üstünde yanıp sönüyor. */
const LORE_SPARKS = [
  { left: '30%', top: '22%', delay: '0s' },
  { left: '44%', top: '64%', delay: '1.3s' },
  { left: '66%', top: '30%', delay: '2.6s' },
  { left: '93%', top: '46%', delay: '3.4s' },
  { left: '7%', top: '76%', delay: '4.1s' },
];

/**
 * LORE — diğer sahnelerden farklı olarak elle çizilmiş SVG değil, hazır
 * anahtar görsel. Diğer kartların sahne kutusuyla aynı ölçüde durması için
 * çerçeve birebir aynı (h-190, rounded-card, alt kenar çizgisi).
 *
 * Görsel hazır olduğu için canlandırma da diğerlerinden farklı: çizimin kendisi
 * animasyonlu değil, görselin ÜSTÜNE ışık ve parçacık katmanları biniyor — iki
 * meşale alevi, yükselen közler, sürüklenen sis, gökyüzü nefesi, kılıcın
 * üzerinden geçen parıltı ve çok yavaş bir kamera kayması. Hepsi CSS.
 * `filter: blur()` BİLEREK yok (iOS'ta geniş alanlı blur pahalı); ışıklar
 * radial-gradient + `mix-blend-mode: screen` ile yapılıyor, animasyonlar
 * yalnızca transform/opacity sürüyor.
 *
 * ⚠️ Katmanlar görselin belirli PİKSELLERİNE çivili (alevler 17.1%/48% ve
 * 80.3%/55%, kılıç 50-60% × 58-85%). Kart genişliği 327px–975px arasında
 * değişiyor ve `object-cover` bu aralıkta kâh yanları kâh alt/üstü kırpıyor;
 * yüzdeler sahne kutusuna göre verilseydi hizalama her ekranda kayardı.
 * `.lr-stage` bu yüzden cover geometrisini yeniden üretiyor ve katmanlar
 * onun çocuğu. Yeni katman eklerken konumu görselin 1536×486 koordinatından
 * yüzdeye çevir.
 *
 * `image-rendering: pixelated` BİLEREK yok: görsel 1536px genişliğinde ve karta
 * ~600px olarak küçülüyor. pixelated yalnızca BÜYÜTÜRKEN doğru sonuç verir;
 * küçültmede en-yakın-komşu piksel atlar ve pixel art titreşir. Tarayıcının
 * varsayılan yumuşak küçültmesi burada doğru olan.
 *
 * loading="lazy" şart: Preloader ekrandaki eager görselleri sayıyor, bu kart
 * ekranın çok altında ve sayaca girmemeli.
 */
function LoreScene() {
  return (
    <div
      className="lr relative h-[190px] overflow-hidden rounded-card border-b border-white/5"
      style={{ background: '#0A0714' }}
    >
      <style>{LORE_CSS}</style>
      <div className="lr-stage">
        <img
          src="/games/lore-wide.webp"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          width={1536}
          height={486}
          className="lr-art"
        />

        <div className="lr-sky" />
        <div className="lr-mist" />

        {/* Sol meşale */}
        <div className="lr-halo" style={{ left: '17.1%', top: '48%', animation: 'lrHalo 3.4s ease-in-out infinite' }} />
        <div className="lr-flame" style={{ left: '17.1%', top: '46%', animation: 'lrFlame 1.9s ease-in-out infinite' }} />
        {/* Sağ meşale — aynı animasyon, farklı süre; ikisi asla senkron olmuyor */}
        <div className="lr-halo" style={{ left: '80.3%', top: '55%', animation: 'lrHalo 4.1s ease-in-out infinite .6s' }} />
        <div className="lr-flame" style={{ left: '80.3%', top: '54%', animation: 'lrFlame 2.3s ease-in-out infinite .4s' }} />

        {LORE_EMBERS.map((e, i) => (
          <div
            key={i}
            className="lr-ember"
            style={{ left: e.left, top: e.top, '--dx': e.dx, animationDelay: e.delay, animationDuration: e.dur }}
          />
        ))}
        {LORE_SPARKS.map((s, i) => (
          <div key={i} className="lr-spark" style={{ left: s.left, top: s.top, animationDelay: s.delay }} />
        ))}

        <div className="lr-blade">
          <div className="lr-glint" />
        </div>
      </div>

      {/* Alt kenarı kart zeminine bağlayan geçiş — sert kesim olmasın */}
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#05070F]/80 to-transparent pointer-events-none" />
    </div>
  );
}

/* ------------------------------------------------------------------
   Hover: kart değil, YÜZEYİ kalkar (2026-11-25).

   Eskiden `hover:-translate-y-1.5` tıklanan elemanın kendisindeydi:
   imleç kartın alt kenarına yakınken kart 6px yukarı kayınca imleç
   artık kartın dışında kalıyor, hover düşüyor, kart iniyor, imleç yine
   üstünde... alt kenarda titreme. Artık dıştaki `group` kutusu (isabet
   alanı) yerinde duruyor, içindeki `.gc-surface` kalkıyor. Görüntü
   aynı, titreme yok.

   Sahne de hover'da çok yavaş %3 yakınlaşıyor — çerçeve dönmüyor (tilt
   kalkmıştı, bkz. aşağıdaki not), sadece bakış biraz yaklaşıyor.
------------------------------------------------------------------- */
const SURFACE =
  'gc-surface relative flex h-full min-h-[460px] flex-col overflow-hidden rounded-card transition-[translate,border-color,box-shadow] duration-500 ease-soft group-hover:-translate-y-1.5';

function GameCard({ game }) {
  const [sceneRef, sceneIdle] = useSceneIdle();
  const [replay, setReplay] = useState(0);
  const { t, lang } = useLang();
  const Scene = game.scene;

  if (game.status === 'secret') {
    return (
      <motion.div ref={sceneRef} variants={cardVariants} initial="hidden" whileInView="show" viewport={{ once: true, margin: "60px" }} className={`h-full ${sceneIdle ? 'gc-idle' : ''}`}>
        <div className="group relative h-full" onPointerEnter={() => setReplay((n) => n + 1)}>
        <div className={`${SURFACE} border border-dashed border-white/10 bg-white/[0.012] group-hover:border-white/20`}>
          <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none">
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-transparent to-purple-500/5" />
          </div>
          {/* Gizli dosya hissi: sabit tarama çizgileri (animasyonsuz). */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.35]"
            style={{ background: 'repeating-linear-gradient(to bottom, transparent 0 3px, rgba(129,140,248,0.05) 3px 4px)' }}
          />
          <Spotlight size={380} color="rgba(129, 140, 248, 0.40)" />
          <div className="relative z-10 flex flex-col flex-1 p-8 items-center justify-center text-center">
            {/* Yükseklik bilerek sabit ve klasör dibe hizalı: açılınca
                kâğıtlar ~60px yukarı savruluyor, o boşluk önceden ayrılmazsa
                üstteki kod adı satırının üstüne biniyorlar. */}
            <div className="relative mb-4 flex h-[150px] w-[100px] items-end justify-center">
              <motion.span
                aria-hidden="true"
                animate={{ opacity: [0.25, 0.6, 0.25] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute bottom-1 left-1/2 h-20 w-20 -translate-x-1/2 rounded-full"
                style={{
                  background: 'radial-gradient(circle, rgba(99,102,241,0.45), transparent 70%)',
                }}
              />
              {/* z-10: glow DOM'da önce ama konumlanmış, yani klasörü
                  boyamada geçerdi. Işık arkada kalsın. */}
              <Folder
                className="relative z-10"
                label={t.games.secret.folderLabel}
                items={REDACTED_SHEETS}
              />
            </div>
            {/* Kod adı kartın üstüne gelince yeniden "çözülüyor" — gizli
                bir dosyanın kilidi açılıyor. lang="en": İngilizce ifade,
                CSS uppercase Türkçe kurala düşmesin. */}
            <ScrambleText
              lang="en"
              text={t.games.secret.codename}
              replay={replay}
              className="text-[9px] font-black tracking-label-x text-indigo-300/80 uppercase mb-2"
            />
            <h3 className="text-xl font-black text-white mb-4 tracking-wider uppercase">{t.games.secret.title}</h3>
            <p className="text-gray-300 max-w-xs text-sm font-normal leading-relaxed">
              {t.games.secret.desc}
            </p>
            <div className="mt-8 w-full h-px bg-white/5 rounded-full overflow-hidden">
              <motion.div
                animate={{ x: ['-100%', '200%'] }}
                transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1 }}
                className="h-full w-1/3 bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent"
              />
            </div>
            <span className="text-[9px] text-gray-400 font-bold tracking-widest uppercase mt-2">
              {t.games.secret.soon}
            </span>
          </div>
        </div>
        </div>
      </motion.div>
    );
  }

  const isLive = game.status === 'live';
  const words = t.games.items[game.id] || {};
  const displayTitle = game.title;
  return (
    <motion.div
      ref={sceneRef}
      id={`game-${game.id}`}
      variants={cardVariants} initial="hidden" whileInView="show" viewport={{ once: true, margin: "60px" }}
      className={`h-full scroll-mt-24 ${sceneIdle ? 'gc-idle' : ''}`}
    >
      <div
        data-cursor="soft"
        data-cursor-color={game.id === 'ardio' ? 'ardio' : undefined}
        className="group relative h-full"
      >
      <div
        className={`${SURFACE} card-glass border border-white/10 group-hover:border-white/20 group-hover:shadow-[0_28px_70px_-28px_rgba(99,102,241,0.5)]`}
      >
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-transparent to-purple-500/5" />
        </div>

        {/* Sahnelerin zemini opak, üstelik DOM'da Spotlight'tan SONRA
            geliyor — yani ışık anahtar görselin/çiziminin üstüne binmez,
            sadece altındaki camsı gövdeyi aydınlatır. Bilerek böyle:
            sahne kendi ışığını taşıyor, ikinci bir kaynak istemiyoruz.
            Kenar halkası (Spotlight'ın `rim`'i) aynı ışığın kenara vurması;
            rengi projenin kendi vurgusu. */}
        <Spotlight color={SPOTLIGHT_COLORS[game.id]} />

        {/* Sahne kabı: kırpıyor, içi hover'da yavaşça yakınlaşıyor.
            Transform genişliği değiştirmediği için Torpidodan'ın
            @container kuralları ve LORE'un cover hizalaması etkilenmez. */}
        {Scene && (
          <div className="relative overflow-hidden rounded-card">
            <div className="origin-center transition-transform duration-[1200ms] ease-out-expo group-hover:scale-[1.03]">
              <Scene />
            </div>
          </div>
        )}

        <div className="relative z-10 flex flex-col flex-1 p-6 sm:p-8">
          <div className="flex items-center justify-between mb-5">
            <StatusBadge status={game.status} label={words.statusLabel} />
            <span className="text-[9px] text-gray-400 font-bold tracking-widest">{game.platforms}</span>
          </div>
          <h3 className={`text-2xl font-black text-white tracking-tight ${words.subtitle ? 'mb-1' : 'mb-3'}`}>
  {displayTitle}
</h3>
          {words.subtitle && (
            <p className="text-[11px] font-bold tracking-wide mb-3" style={{ color: game.accent || '#A99CFF' }}>
              {words.subtitle}
            </p>
          )}
          <p className="text-slate-300 text-sm font-normal leading-relaxed mb-7 flex-1">
            {words.desc}
          </p>

          {game.links ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 mb-1">
                <motion.span
                  animate={{ scale: [1, 1.4, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="w-1.5 h-1.5 rounded-full bg-[#3fe0d2]"
                />
                <span className="text-[9px] font-bold tracking-widest text-gray-500 uppercase">
                  {game.links.secondary ? t.games.hintBrowser : t.games.hintOneClick}
                </span>
              </div>
              <ActionLink
                href={game.links.primary}
                target="_blank"
                rel="noreferrer"
                cursorColor="ardio"
                className="shine relative overflow-hidden w-full px-6 py-3.5 bg-[linear-gradient(110deg,#8f7dff,#4f86ff_55%,#3fe0d2)] text-[#05070F] rounded-control text-[10px] font-black tracking-widest uppercase text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_0_25px_rgba(143,125,255,0.3)] block"
              >
                {words.linkPrimary} →
              </ActionLink>

              {game.links.secondary && (
                <>
                  <ActionLink
                    href={game.links.secondary}
                    target="_blank"
                    rel="noreferrer"
                    cursorColor="ardio"
                    className="w-full px-6 py-3.5 border border-[#8f7dff]/35 hover:border-[#8f7dff]/75 rounded-control text-[10px] font-black tracking-widest text-[#b4a9ff] uppercase text-center transition-colors flex items-center justify-center gap-2"
                  >
                    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 3v12" />
                      <path d="m7 11 5 5 5-5" />
                      <path d="M4 20h16" />
                    </svg>
                    {words.linkSecondary}
                  </ActionLink>
                  {words.linkSecondaryNote && (
                    <span className="text-[9px] text-gray-400 font-bold tracking-widest uppercase text-center">
                      {words.linkSecondaryNote}
                    </span>
                  )}
                </>
              )}
            </div>
          ) : isLive ? (
            <>
              {words.rating && (
                <div className="flex items-center gap-2 mb-6">
                  <div className="flex gap-0.5">
                    {[1,2,3,4,5].map(s => <span key={s} className="text-xs text-yellow-400">★</span>)}
                  </div>
                  <span className="text-xs text-gray-500 font-medium">{words.rating} {t.games.reviewsSuffix}</span>
                </div>
              )}
              {/* flex-wrap: kart içeriği mobilde ve lg'nin iki sütununda
                  ~210–280px'e iniyor, ikonlu iki buton oraya yan yana
                  sığmıyor — o zaman alt alta düşüp ikisi de tam genişlik
                  oluyor. whitespace-nowrap şart: yoksa "GOOGLE PLAY" buton
                  içinde kırılır ve satıra sığmış sayılır. `lang="en"`:
                  belge dili tr, CSS büyütmesi "itch.io"yu "İTCH.İO" yapar. */}
              <div className="flex flex-wrap gap-3">
                {STORES.filter((s) => game[s.key]).map((s, i) => (
                  <ActionLink
                    key={s.key}
                    href={storeUrl(game[s.key], lang)}
                    target="_blank"
                    rel="noreferrer"
                    className={`flex-1 inline-flex items-center justify-center gap-2 whitespace-nowrap px-5 py-3.5 rounded-control text-[10px] font-black tracking-widest uppercase ${
                      i === 0
                        ? 'shine relative overflow-hidden bg-white text-[#05070F] shadow-[inset_0_-2px_0_rgba(5,7,15,0.12),0_8px_24px_-10px_rgba(255,255,255,0.35)]'
                        : 'lg text-white transition-colors hover:text-white'
                    }`}
                  >
                    <StoreIcon kind={s.key} />
                    <span lang="en">{s.label}</span>
                  </ActionLink>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="w-full h-px bg-white/5 rounded-full overflow-hidden mb-3">
                <motion.div
                  animate={{ x: ['-100%', '200%'] }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1 }}
                  className="h-full w-1/3 bg-gradient-to-r from-transparent via-amber-400/60 to-transparent"
                />
              </div>
              <span className="text-[9px] text-gray-500 font-black tracking-label-wide uppercase">
                {/* Ortak metin "mağazalarda yakında" diyor; mobil oyunlar için
                    doğru ama mağazasız çıkacak yapımlar için değil. Oyun kendi
                    soonNote'unu verirse o kazanır. */}
                {words.soonNote || t.games.comingToStores}
              </span>
            </>
          )}
        </div>
      </div>
      </div>
    </motion.div>
  );
}

/* Eskiden MagneticButton'dı; mıknatıs efekti siteden kaldırıldı, bkz.
   Hero.jsx'teki CtaLink notu. (Kartların 3B tilt'i de aynı gün
   kaldırıldı; yukarıdaki nota bak.)
   Not: dosya bunu bir zamanlar `export` ediyordu ama hiçbir yer import
   etmiyordu; export da kaldırıldı. */
function ActionLink({ href, className, children, target, rel, cursorColor }) {
  return (
    <a
      href={href}
      target={target}
      rel={rel}
      data-cursor="ring"
      data-cursor-color={cursorColor}
      className={className}
    >
      {children}
    </a>
  );
}

export default function Games({ platform, setPlatform }) {
  const stats = useRef(null);
  const visible = useInView(stats, { once: true });
  const { t } = useLang();
  // Vitrin sırası kullanıcının kendi seçimi (2026-09-27): en yeni çıkan
  // dördü önde, sonra eski yayındakiler.
  const games = [
    {
      id: 'torpidodan',
      status: 'live',
      title: 'Torpidodan',
      platforms: 'iOS · ANDROID',
      scene: TorpidodanScene,
      accent: '#F7BD3F',
      ...PROJECT_LINKS.torpidodan,
    },
    {
      id: 'lore',
      status: 'live',
      title: 'Legend of Rey',
      platforms: 'WINDOWS · PC',
      scene: LoreScene,
      accent: '#A78BFA',
      itch: PROJECT_LINKS.lore.itch,
    },
    {
      id: 'rushville',
      status: 'live',
      title: 'Rushville',
      platforms: 'iOS · ANDROID',
      scene: RushvilleScene,
      ...PROJECT_LINKS.rushville,
    },
    {
      id: 'skyline',
      status: 'live',
      title: 'Skyline Swinger',
      platforms: 'iOS · ANDROID',
      scene: SkylineScene,
      ...PROJECT_LINKS.skyline,
    },
    {
      id: 'switch',
      status: 'live',
      title: 'Switch Master: Railway',
      platforms: 'iOS · ANDROID',
      scene: SwitchScene,
      ...PROJECT_LINKS.switch,
    },
    {
      id: 'ardio',
      status: 'live',
      title: 'Ardio',
      accent: '#A99CFF',
      platforms: 'WEB · WINDOWS',
      scene: ArdioScene,
      links: {
        primary: PROJECT_LINKS.ardio.live,
        secondary: 'https://github.com/Ardeko/Revo/releases/latest/download/Ardio-Setup.exe',
      },
    },
    {
      id: 'apex',
      status: 'live',
      title: 'Apex Shift',
      platforms: 'WEB · BROWSER',
      scene: ApexScene,
      links: { primary: PROJECT_LINKS.apex.live },
    },
    {
      id: 'decoy',
      status: 'live',
      title: 'Decoy',
      platforms: 'WEB · ONLINE',
      scene: DecoyScene,
      accent: '#F43F5E',
      // Oyun sitenin KENDI icinde barinir (public/decoy/index.html), disarida
      // degil. Guncellemek icin decoy projesinde: npm run deploy:site
      links: { primary: PROJECT_LINKS.decoy.live },
    },
    {
      id: 'forza',
      status: 'live',
      title: 'Forza Orbit',
      platforms: 'WEB · BROWSER',
      scene: ForzaShiftScene,
      links: { primary: PROJECT_LINKS.forza.live },
    },
    // Kafa Kafaya listenin sonunda: proje rafa kalkma yolunda, yakın
    // zamanda çıkmayacak. Diğer "soon" yapımların önünde durup onların
    // sırasını yemesin diye en arkada. Rozeti de daha yumuşak: i18n'de
    // `items.kafa.statusLabel` ortak "Çok Yakında"yı eziyor.
    {
      id: 'kafa',
      status: 'soon',
      title: 'Kafa Kafaya',
      platforms: 'iOS · ANDROID',
      scene: KafaScene,
    },
    {
      id: 'erafront',
      platforms: 'WINDOWS',
      status: 'secret',
    },
  ];
  const shown = platform === 'all' ? games : games.filter(game =>
    game.platforms?.includes({ mobile: 'ANDROID', desktop: 'WINDOWS', web: 'WEB' }[platform])
  );

  useEffect(() => {
    // The grid loads asynchronously. Restore a bookmarked project only after it exists.
    const id = window.location.hash.slice(1);
    if (['games', 'about', 'contact', 'engine', 'metropol', 'koncolos'].includes(id) || id.startsWith('game-')) {
      document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
    }
  }, []);

  return (
    <section id="games" className="project-section px-6 max-w-[1320px] mx-auto">
      <div className="project-heading relative z-10">
        <div>
          <p className="eyeline">{t.games.eyebrow}</p>
          <SplitWords as="h2" className="section-title" text={t.games.title} />
        </div>
        <dl ref={stats}>
          {t.hero.stats.map(stat => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd><NumberTicker value={stat.value} start={visible} duration={0.75} /></dd>
            </div>
          ))}
        </dl>
      </div>
      <MetropolFeature />
      <KoncolosFeature />
      <div className="platform-bar" role="group" aria-label={t.games.filter}>
        {Object.entries(t.games.platforms).map(([id, label]) => (
          <button type="button" key={id} aria-pressed={platform === id} onClick={() => setPlatform(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 w-full">
        {shown.map(game => <GameCard key={game.id} game={game} />)}
      </div>
    </section>
  );
}
