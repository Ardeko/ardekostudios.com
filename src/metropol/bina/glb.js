// Paketin kullandığı kadarını okuyan glb çözücü: meshopt, nicemlenmiş köşeler, webp dokular.
// GLTFLoader'ın animasyon, iskelet ve hazır malzeme yükünü taşımamak için ayrı tutuldu.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const TIP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const ADET = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const AD = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', TEXCOORD_1: 'uv1', COLOR_0: 'color' };

export async function glbOku(url, sinyal) {
  const yanit = await fetch(url, { signal: sinyal });
  if (!yanit.ok) throw new Error(`${url}: ${yanit.status}`);
  const ham = await yanit.arrayBuffer();
  const bak = new DataView(ham);
  // Geliştirme sunucusu olmayan dosya yerine sayfa döndürebilir
  if (ham.byteLength < 20 || bak.getUint32(0, true) !== 0x46546c67) throw new Error(`${url}: glb değil`);
  const jBoy = bak.getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(ham, 20, jBoy)));
  const bin = new Uint8Array(ham, 20 + jBoy + 8);
  await MeshoptDecoder.ready;

  const gorunumler = [];
  const gorunum = (i) => {
    if (gorunumler[i]) return gorunumler[i];
    const g = j.bufferViews[i];
    const m = g.extensions?.EXT_meshopt_compression;
    let sonuc;
    if (m) {
      const veri = new Uint8Array(m.count * m.byteStride);
      const bas = m.byteOffset || 0;
      MeshoptDecoder.decodeGltfBuffer(veri, m.count, m.byteStride, bin.subarray(bas, bas + m.byteLength), m.mode, m.filter);
      sonuc = { veri, adim: m.byteStride };
    } else {
      const bas = g.byteOffset || 0;
      sonuc = { veri: bin.slice(bas, bas + g.byteLength), adim: g.byteStride || 0 };
    }
    return (gorunumler[i] = sonuc);
  };

  const erisim = (i) => {
    const e = j.accessors[i];
    const T = TIP[e.componentType];
    const n = ADET[e.type];
    const { veri, adim } = gorunum(e.bufferView);
    const bas = veri.byteOffset + (e.byteOffset || 0);
    const boy = T.BYTES_PER_ELEMENT * n;
    let dizi;
    if (!adim || adim === boy) dizi = new T(veri.buffer, bas, e.count * n);
    else {
      // Dolgulu kayıtları sıkıştır
      const kaynak = new T(veri.buffer, bas, Math.floor((veri.byteLength - (e.byteOffset || 0)) / T.BYTES_PER_ELEMENT));
      const atla = adim / T.BYTES_PER_ELEMENT;
      dizi = new T(e.count * n);
      for (let k = 0; k < e.count; k++) for (let c = 0; c < n; c++) dizi[k * n + c] = kaynak[k * atla + c];
    }
    return { dizi, n, norm: !!e.normalized };
  };

  const resimler = [];
  const resim = (i) => {
    if (i == null) return null;
    if (!resimler[i]) {
      const r = j.images[i];
      const g = j.bufferViews[r.bufferView];
      const bas = g.byteOffset || 0;
      const leke = new Blob([bin.subarray(bas, bas + g.byteLength)], { type: r.mimeType });
      resimler[i] = createImageBitmap(leke, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => createImageBitmap(leke));
    }
    return resimler[i];
  };
  const dokuResmi = (d) => {
    if (!d) return null;
    const t = j.textures[d.index];
    return t.extensions?.EXT_texture_webp?.source ?? t.source;
  };

  const malzemeler = (j.materials || []).map((m) => {
    const p = m.pbrMetallicRoughness || {};
    const guc = m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
    return {
      ad: m.name,
      renk: p.baseColorFactor || [1, 1, 1, 1],
      puruz: p.roughnessFactor ?? 1,
      metal: p.metallicFactor ?? 1,
      isima: (m.emissiveFactor || [0, 0, 0]).map((x) => x * guc),
      saydam: m.alphaMode === 'BLEND',
      kes: m.alphaMode === 'MASK',
      cift: !!m.doubleSided,
      renkResmi: dokuResmi(p.baseColorTexture),
      ormResmi: dokuResmi(p.metallicRoughnessTexture),
      normalResmi: dokuResmi(m.normalTexture),
      normalOlcek: m.normalTexture?.scale ?? 1,
      isimaResmi: dokuResmi(m.emissiveTexture),
    };
  });

  // Düğümler: kökten itibaren dünya matrisiyle düz liste
  const parcalar = [];
  const gez = (i, ust, ustAd, kok) => {
    const d = j.nodes[i];
    const m = new Matrix4();
    if (d.matrix) m.fromArray(d.matrix);
    else m.compose(new Vector3(...(d.translation || [0, 0, 0])), new Quaternion(...(d.rotation || [0, 0, 0, 1])), new Vector3(...(d.scale || [1, 1, 1])));
    const dunya = ust ? ust.clone().multiply(m) : m;
    const ad = d.extras?.ad || d.name;
    if (d.mesh != null) {
      j.meshes[d.mesh].primitives.forEach((p) => {
        // Köşeler istenince çözülür; zemin kat en sona kalabilsin
        const coz = () => {
          const oz = {};
          for (const k in p.attributes) oz[AD[k] || k.toLowerCase()] = erisim(p.attributes[k]);
          return { oz, indis: p.indices != null ? erisim(p.indices).dizi : null };
        };
        parcalar.push({ ad, kok, ust: ustAd, yerel: m, dunya, coz, malzeme: malzemeler[p.material] });
      });
    } else parcalar.push({ ad, kok, ust: ustAd, yerel: m, dunya });
    (d.children || []).forEach((c) => gez(c, dunya, ad, kok));
  };
  j.scenes[j.scene || 0].nodes.forEach((i) => gez(i, null, null, j.nodes[i].name));

  return { parcalar, malzemeler, resim, json: j };
}
