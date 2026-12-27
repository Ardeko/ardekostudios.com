// Kat modülünü, ışık dokusunu ve malzemeleri yükler; katı düşeyde çoğaltıp dizer.
import {
  BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  Vector3,
} from 'three';
import { glbOku } from './glb.js';
import { malzemeKur } from './malzeme.js';

// Kameranın gezdiği iki kat, bir üstü ve bir altı
const KATLAR = [-1, 0, 1, 2];

export function dokuYap(resim, { renk = false, yinele = true, mip = true, aniso = 1 } = {}) {
  const t = new Texture(resim);
  t.colorSpace = renk ? SRGBColorSpace : NoColorSpace;
  t.flipY = false;
  t.premultiplyAlpha = false;
  if (yinele) t.wrapS = t.wrapT = RepeatWrapping;
  t.generateMipmaps = mip;
  t.minFilter = mip ? LinearMipmapLinearFilter : LinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

export async function resimAl(url, sinyal) {
  const y = await fetch(url, { signal: sinyal });
  if (!y.ok || !(y.headers.get('content-type') || '').startsWith('image/')) throw new Error(`${url}: yok`);
  const leke = await y.blob();
  return createImageBitmap(leke, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => createImageBitmap(leke));
}

// Altı plaka ve altı düğme tek çizimde; sıra numarası köşeye yazılır
function birlestir(parcalar) {
  const coz = parcalar.map((p) => p.coz());
  const adlar = Object.keys(coz[0].oz).filter((ad) => coz.every((c) => c.oz[ad]));
  const toplam = coz.reduce((n, c) => n + c.oz.position.dizi.length / 3, 0);
  const no = new Float32Array(toplam);
  const indis = [];
  const oz = { aNo: { dizi: no, n: 1 } };
  adlar.forEach((ad) => {
    const o = coz[0].oz[ad];
    oz[ad] = { ...o, dizi: ad === 'position' ? new Float32Array(toplam * 3) : new o.dizi.constructor(toplam * o.n) };
  });
  let bas = 0;
  coz.forEach((c, i) => {
    const n = c.oz.position.dizi.length / 3;
    const e = parcalar[i].dunya.elements;
    adlar.forEach((ad) => {
      const o = c.oz[ad];
      // Bu parçalarda yalnız öteleme var
      if (ad === 'position') o.dizi.forEach((v, k) => (oz.position.dizi[bas * 3 + k] = v + e[12 + (k % 3)]));
      else oz[ad].dizi.set(o.dizi, bas * o.n);
    });
    no.fill(i, bas, bas + n);
    c.indis.forEach((x) => indis.push(x + bas));
    bas += n;
  });
  return { oz, indis: new Uint16Array(indis) };
}

// Düğme ve bileziği küçük ve yuvarlak; ışık dokusunun dikişi üstlerinde görünür.
// İkisi de ışığı tek noktadan, düğmenin duvardan dışarı en çok bakan köşesinden okur.
function tekIsik({ aNo, normal, uv1 }, on) {
  const enIyi = [];
  const bak = (k) => on.x * normal.dizi[k * normal.n] + on.y * normal.dizi[k * normal.n + 1] + on.z * normal.dizi[k * normal.n + 2];
  aNo.dizi.forEach((no, k) => {
    if (!(no in enIyi) || bak(k) > bak(enIyi[no])) enIyi[no] = k;
  });
  const yer = enIyi.map((k) => [uv1.dizi[k * uv1.n], uv1.dizi[k * uv1.n + 1]]);
  aNo.dizi.forEach((no, k) => uv1.dizi.set(yer[no], k * uv1.n));
  return yer;
}

// Bilezikler modelde öteki eşyayla tek parça; düğmeye uzaklıktan bulunur
function bilezikler({ position: p, uv1 }, dunya, dugmeler, on, yer) {
  const v = new Vector3();
  const merkez = dugmeler.map((d) => new Vector3().setFromMatrixPosition(d.dunya));
  for (let k = 0; k < p.dizi.length / p.n; k++) {
    v.fromArray(p.dizi, k * p.n).multiplyScalar(p.norm ? 1 / 32767 : 1).applyMatrix4(dunya);
    merkez.forEach((m, i) => {
      const derin = v.dot(on) - m.dot(on);
      if (Math.abs(derin) < 0.01 && v.distanceToSquared(m) - derin * derin < 0.0005) uv1.dizi.set(yer[i], k * uv1.n);
    });
  }
}

/** @returns {Promise<object>} bina: ışıklar ve ölçüler (json), çizilecek ağlar, kopya üreticisi */
export async function binaYukle({ base, dusuk, ortak, sinyal, aniso }) {
  const [json, glb] = await Promise.all([
    fetch(`${base}bina.json`, { signal: sinyal }).then((y) => y.json()),
    glbOku(`${base}bina${dusuk ? '-m' : ''}.glb`, sinyal),
  ]);
  const atilacak = [];
  const bilgi = json.lightmap.kat;
  const isik = dokuYap(await resimAl(base + bilgi[dusuk ? 'phone' : 'desktop'], sinyal), { yinele: false, mip: false });
  atilacak.push(isik);

  const dokular = new Map();
  const doku = async (i, renk) => {
    if (i == null) return null;
    if (!dokular.has(i)) dokular.set(i, glb.resim(i).then((r) => dokuYap(r, { renk, aniso })));
    return dokular.get(i);
  };

  const aKat = new InstancedBufferAttribute(Float32Array.from(KATLAR), 1);
  const cogalt = ({ oz, indis }) => {
    const g = new InstancedBufferGeometry();
    for (const ad in oz) g.setAttribute(ad, new BufferAttribute(oz[ad].dizi, oz[ad].n, oz[ad].norm));
    g.setIndex(new BufferAttribute(indis, 1));
    g.setAttribute('aKat', aKat);
    g.instanceCount = KATLAR.length;
    atilacak.push(g);
    return g;
  };

  const tablo = new Map();
  async function malzeme(m, boyali, secim = {}) {
    const anahtar = m.ad + boyali + !!secim.sirali;
    if (!tablo.has(anahtar)) {
      const mal = malzemeKur(m, {
        ortak,
        dokular: {
          renk: await doku(m.renkResmi, true),
          orm: await doku(m.ormResmi, false),
          normal: dusuk ? null : await doku(m.normalResmi, false),
          isima: await doku(m.isimaResmi, true),
          isik,
        },
        olcek: bilgi.scale,
        boyali,
        zilli: ['esya', 'siva', 'yesil_boya'].includes(m.ad),
        basYon: json.plate.normal.map((x) => -x),
        ...secim,
      });
      atilacak.push(mal);
      tablo.set(anahtar, mal);
    }
    return tablo.get(anahtar);
  }

  const aglar = [];
  const SIRA = { cam: 2, perde: 3, sise: 4 };
  const ekle = async (cozulmus, m, matris, secim) => {
    const a = new Mesh(cogalt(cozulmus), await malzeme(m, !!cozulmus.oz.color, secim));
    a.matrixAutoUpdate = a.matrixWorldAutoUpdate = false;
    if (matris) a.matrixWorld.copy(matris);
    // Kat ötelemesi gölgelendiricide; kaba ayıklama yanıltır
    a.frustumCulled = false;
    a.renderOrder = SIRA[m.ad] || 0;
    aglar.push(a);
  };
  const liste = glb.parcalar.filter((p) => p.kok === 'kat' && p.coz);
  const sirali = (on) => liste.filter((p) => p.ad.startsWith(on)).sort((a, b) => a.ad.localeCompare(b.ad));
  const plakalar = sirali('diyafon_plaka_');
  const dugmeler = sirali('diyafon_dugme_');
  const on = new Vector3(...json.plate.normal);
  const dugme = birlestir(dugmeler);
  const yer = tekIsik(dugme.oz, on);
  for (const p of liste) {
    if (plakalar.includes(p) || dugmeler.includes(p)) continue;
    const c = p.coz();
    if (p.ad === 'kat_esya') bilezikler(c.oz, p.dunya, dugmeler, on, yer);
    await ekle(c, p.malzeme, p.dunya);
  }
  await ekle(birlestir(plakalar), plakalar[0].malzeme, null, { sirali: true, isima: [3.4, 2, 0.66] });
  await ekle(dugme, dugmeler[0].malzeme, null, { sirali: true });

  return {
    json,
    aglar,
    cogalt,
    /** İsimliklerin ortası, kat köküne göre. */
    isimlik: plakalar.map((p) => p.dunya.elements.slice(12, 15)),
    dokular: async () => [isik, ...(await Promise.all(dokular.values()))],
    birak() {
      atilacak.forEach((x) => x.dispose());
      dokular.forEach((s) => s.then((t) => t.dispose(), () => {}));
    },
  };
}
