// Sahil sahnesinin gölgelendiricileri. Renk hesabı doğrusal uzayda; plakalar sRGB doku olarak
// okunduğu için dönüşümü donanım yapar. Bütün koordinatlar tam plakanın yüzdesidir (y aşağı).

const BAS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uvec3 pcg(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
`;

export const TEPE = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const ORTAK = `
uniform vec2 uKes;        // plakanın yatay kesiti: başlangıç, 1/genişlik
uniform float uSu;        // suyun başladığı satır
const vec3 PARLAK = vec3(0.2126, 0.7152, 0.0722);
vec2 dk(vec2 q) { return vec2((q.x - uKes.x) * uKes.y, q.y); }
float ufuk() { return uSu - 0.03; }
// 0 ufukta, 1 kadrajın altında: su düzleminde uzaklığın tersiyle orantılı
float yakinlik(float y) { return (y - ufuk()) / (1.0 - ufuk()); }
`;

/* ---------- yükleme sırasında bir kez çalışanlar ---------- */

// Döşenebilir gürültü: sis, dalga düzensizliği ve titreme aynı dokudan beslenir.
export const GURULTU = `${BAS}
out vec4 c;
float kose(ivec2 p, int n, int t) { return float(pcg(uvec3(ivec3((p % n + n) % n, t))).x) / 4294967295.0; }
float deger(vec2 p, int n, int t) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(kose(i, n, t), kose(i + ivec2(1, 0), n, t), f.x),
             mix(kose(i + ivec2(0, 1), n, t), kose(i + ivec2(1, 1), n, t), f.x), f.y);
}
float kat(vec2 u, int n, int t) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * deger(u * float(n), n, t + i); n *= 2; a *= 0.5; }
  return s / 0.96875;
}
void main() {
  vec2 u = gl_FragCoord.xy / 256.0;
  c = vec4(kat(u, 4, 1), kat(u, 4, 21), kat(u, 9, 41), kat(u, 9, 61));
  c = clamp((c - 0.5) * 1.7 + 0.5, 0.0, 1.0);
}`;

// Şimşek plakasından yalnız ışığın kendisi: parlayan hal eksi sakin hal.
export const FARK = `${BAS}${ORTAK}
uniform sampler2D uA, uB, uHarita, uKaba; uniform vec2 uBoy; uniform vec4 uEski, uYeni; out vec4 c;
// Alçalmış cismin üstünde göğün göründüğü yer. Onun maskesi yok: eskisi iki kutu arasında taşınır,
// kaba kalan sınırı göğün sıcak tonu inceltir.
float gok(vec2 q) {
  vec2 e = uEski.xy + (q - uYeni.xy) / (uYeni.zw - uYeni.xy) * (uEski.zw - uEski.xy);
  vec3 t = textureLod(uB, dk(q), log2(float(textureSize(uB, 0).y) * 0.009)).rgb;
  return max(smoothstep(0.40, 0.46, t.r / (t.b + 0.002)), smoothstep(0.7, 0.3, textureLod(uKaba, dk(e), 0.0).b));
}
// Çakan karede cismin eski yerinin parıltısı kalmış; yukarıdan göğe kesintisiz bağlı pikselde silinir.
float eskiIz(vec2 q) {
  float g = smoothstep(0.2, 0.6, textureLod(uKaba, dk(q), 0.0).b);
  for (int i = 0; i < 7; i++) g = min(g, gok(q - vec2(0.0, float(i) * 0.005)));
  return g;
}
void main() {
  vec2 u = gl_FragCoord.xy / uBoy;
  vec3 ince = texture(uA, u).rgb - texture(uB, u).rgb;
  if (uYeni.z > 0.0) ince *= 1.0 - eskiIz(vec2(u.x / uKes.y + uKes.x, u.y));
  // karada pencereler iki karede tam örtüşmez, uzak suda dalga seçilmez; ışık orada geniş ortalamasıyla alınır
  vec3 kaba = vec3(0.0);
  for (int i = 0; i < 9; i++) {
    vec2 o = u + (vec2(i % 3, i / 3) - 1.0) * vec2(0.045 * uKes.y, 0.05);
    kaba += textureLod(uA, o, 5.5).rgb - textureLod(uB, o, 5.5).rgb;
  }
  kaba = max(kaba / 9.0, 0.0) * 0.8;
  float genis = max(1.0 - texture(uHarita, u).g, smoothstep(0.17, 0.11, yakinlik(u.y))) * smoothstep(uSu - 0.08, uSu - 0.05, u.y);
  c = vec4(max(mix(ince, kaba, genis) - 0.0006, 0.0), 1.0);
}`;

// Su maskesinin geniş bulanığı (R) ve kıyıdan kesin uzak olan su (G).
export const GENIS = `${BAS}${ORTAK}
uniform sampler2D uHarita; uniform vec2 uBoy; out vec4 c;
void main() {
  vec2 u = gl_FragCoord.xy / uBoy; float t = 0.0, a = 0.0;
  for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) {
    vec2 s = vec2(i, j); float w = exp(-0.22 * dot(s, s));
    t += w * textureLod(uHarita, u + s * vec2(0.0047 * uKes.y, 0.0083), 2.6).g; a += w;
  }
  t /= a;
  c = vec4(t, smoothstep(0.90, 0.99, t), 0.0, 1.0);
}`;

// Sahnenin haritası: R sönme sırası, G su, BA lambanın iki rastgele sayısı.
// Verilen su sınırı kabadır; sınıra yakın pikselin su olup olmadığına yerel su rengine benzerliği
// karar verir. uKutu: alçalan cismin suya sarkabildiği yer.
export const KIYI = `${BAS}${ORTAK}
uniform sampler2D uA, uB, uHarita, uGenis; uniform vec2 uBoy, uKule; uniform vec4 uKutu; uniform float uSatir; out vec4 c;
float tepe(vec2 u) {
  vec3 t = textureLod(uA, u, 1.0).rgb + textureLod(uA, u, 2.0).rgb + textureLod(uA, u, 3.0).rgb;
  return dot(t + 0.8 * textureLod(uA, u, 4.0).rgb, PARLAK);
}
// Her nokta en yakın ışık tepesine tırmanır: bir lambanın bütün pikselleri aynı yere varır.
vec2 lamba(ivec2 i) {
  vec2 px = 1.0 / uBoy;
  float en = tepe((vec2(i) + 0.5) * px);
  for (int n = 0; n < 20; n++) {
    ivec2 b = i;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      ivec2 a = i + ivec2(x, y); float l = tepe((vec2(a) + 0.5) * px);
      if (l > en) { en = l; b = a; }
    }
    if (b == i) break;
    i = b;
  }
  return vec2(pcg(uvec3(uvec2(i), 11u)).xy) / 4294967295.0;
}
void main() {
  vec2 u = gl_FragCoord.xy / uBoy;
  vec2 q = vec2(u.x / uKes.y + uKes.x, u.y);
  vec4 h = texture(uHarita, u);
  float k = yakinlik(q.y), g = texture(uGenis, u).r;
  vec3 r = textureLod(uA, u, max(0.0, log2(uSatir / 720.0) + 0.9)).rgb + 1e-4, s = texture(uB, u).rgb + 1e-4;
  float oran = dot(r, PARLAK) / dot(s, PARLAK);
  float ton = log(r.b * s.r / (r.r * s.b));
  float kanit = smoothstep(0.45, 0.72, oran) * (1.0 - smoothstep(1.9, 3.0, oran)) * smoothstep(-1.1, -0.5, ton);
  float yakin = smoothstep(0.15, 0.30, k);
  float bant = smoothstep(mix(0.35, 0.03, yakin), mix(0.65, 0.25, yakin), g);
  vec2 d = smoothstep(uKutu.xy - 0.01, uKutu.xy + 0.01, q) * smoothstep(uKutu.zw + 0.03, uKutu.zw + 0.01, q);
  float su = max(kanit * bant, smoothstep(0.86, 0.985, g) * (1.0 - d.x * d.y));
  // kulenin yansıması parlaktır ama sudur; dibindeki koyu kayalık değildir
  float dip = smoothstep(uKule.y - 0.003, uKule.y + 0.008, q.y);
  dip = max(dip, smoothstep(uKule.y - 0.014, uKule.y - 0.010, q.y) * smoothstep(0.6, 0.9, oran));
  su = max(su, dip * smoothstep(0.06, 0.045, abs(q.x - uKule.x)));
  vec2 zar = q.y > uSu - 0.12 && su < 0.9 ? lamba(ivec2(gl_FragCoord.xy)) : vec2(0.5);
  c = vec4(h.r, su, zar);
}`;

// Dingin su: dalgalar erir, geriye yansımanın ortalama ışığı kalır. Uzakta yatay ağırlıklı
// bulanıklık koyu ve açık şeritleri yerinde bırakır. Yalnız sudan örnek alınır.
export const DINGIN = `${BAS}${ORTAK}
uniform sampler2D uA, uHarita; uniform vec2 uBoy, uKule, uSabit; uniform float uYatay, uSatir; out vec4 c;
void main() {
  vec2 u = gl_FragCoord.xy / uBoy;
  float x = u.x / uKes.y + uKes.x, k = clamp(yakinlik(u.y), 0.0, 1.0);
  float kolon = exp(-pow((x - uKule.x) / 0.035, 2.0));
  vec2 yay = vec2(mix(0.012, 0.026, k) * (1.0 - 0.88 * kolon * smoothstep(uKule.y - 0.05, uKule.y, u.y)), mix(0.0015, 0.044, pow(k, 2.4)));
  if (uSabit.x > 0.0) yay = uSabit;
  vec2 adim = uYatay > 0.5 ? vec2(yay.x * uKes.y, 0.0) : vec2(0.0, yay.y);
  float lod = uYatay > 0.5 ? log2(adim.x * uBoy.x * 0.33) : max(1.6, log2(yay.y * uSatir * 0.33));
  vec3 t = vec3(0.0); float a = 0.0;
  for (int i = -8; i <= 8; i++) {
    float s = float(i) / 3.2; vec2 p = u + adim * s;
    if (p.y > 1.0) p.y = 2.0 - p.y;
    if (p.x < 0.0 || p.x > 1.0) continue;
    float w = exp(-0.5 * s * s) * (textureLod(uHarita, p, 1.0).g + 1e-4);
    t += w * textureLod(uA, p, max(lod, 0.0)).rgb; a += w;
  }
  c = vec4(t / a, 1.0);
}`;

// Plakayı son haline getirir: kara ve gök olduğu gibi, su dingin. Boş kalan dördüncü kanala
// yakındaki parıltıların sıcaklığı yazılır: ay ışığı 0, şehir ve kule ışığı 1.
export const BIRLES = `${BAS}${ORTAK}
uniform sampler2D uA, uB, uHarita; uniform vec2 uBoy, uEsik; out vec4 c;
// Sönmüş şehirde yanık kalan uzak ışıklar çevrelerinin tonuna iner. Lamba sıcak, ay ışığı soğuktur;
// uEsik: lamba sayılacak kırmızı/mavi oranı, 0 ise aranmaz.
vec3 sondur(vec2 u, vec3 r) {
  vec4 s[16]; float sicak = r.r / (r.b + 0.004), ort = 0.0, alt = 0.0, n = 0.0;
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.39996;
    vec2 o = vec2(cos(a) * 0.5625 * uKes.y, sin(a)) * mix(0.0026, 0.0085, float(i) / 15.0);
    vec3 t = textureLod(uA, u + o, 0.5).rgb;
    s[i] = vec4(t, dot(t, PARLAK));
    sicak = max(sicak, t.r / (t.b + 0.004)); ort += s[i].a / 16.0;
  }
  for (int i = 0; i < 16; i++) { float w = step(s[i].a, ort * 1.001); alt += s[i].a * w; n += w; }
  alt = alt / max(n, 1.0) + 1e-5;
  vec4 zemin = vec4(0.0);
  for (int i = 0; i < 16; i++) { float d = s[i].a / alt - 0.88; zemin += vec4(s[i].rgb, 1.0) * (exp(-14.0 * d * d) + 1e-4); }
  return mix(r, min(r, zemin.rgb / zemin.a * 1.06), smoothstep(uEsik.x, uEsik.y, sicak));
}
void main() {
  vec2 u = gl_FragCoord.xy / uBoy;
  float g = texture(uHarita, u).g, su = g * smoothstep(0.06, 0.14, yakinlik(u.y));
  c = vec4(mix(texture(uA, u).rgb, texture(uB, u).rgb, su), 0.0);
  if (uEsik.x > 0.0 && g < 0.5 && u.y > uSu - 0.046) c.rgb = sondur(u, c.rgb);
  if (su < 0.01) return;
  vec3 t = vec3(0.0);
  for (int j = -5; j <= 5; j++) for (int i = -4; i <= 4; i++) {
    vec2 p = u + (vec2(i, j) + 0.5 * vec2(j & 1, 0)) * vec2(0.0024 * uKes.y, 0.0042);
    vec3 r = textureLod(uA, p, 1.0).rgb; float l = dot(r, PARLAK);
    t += r * l * l * textureLod(uHarita, p, 1.0).g;
  }
  c.a = clamp(((t.r - t.b) / (t.r + t.b + 1e-9) + 0.25) / 0.6, 0.0, 1.0);
}`;

// Dört dalga evresi, dingin suya oranla parlaklık. Karanın ve kulenin üstü komşu suyla doldurulur;
// evreler kaydırılınca kıyıdan yansıma dışı bir şey taşınmaz.
export const DALGA = `${BAS}${ORTAK}
uniform sampler2D uA, uB, uSuE, uHarita, uGurultu; uniform vec2 uBoy, uKule; uniform float uEvre; out vec4 c;
// kulenin lambası ve yansıması dalga sayılmaz, yoksa kaydırılınca denizin ortasında belirir
float acikSu(vec2 p, float lod) {
  float x = p.x / uKes.y + uKes.x;
  return textureLod(uHarita, p, lod).g * (1.0 - smoothstep(0.085, 0.030, abs(x - uKule.x)) * smoothstep(uKule.y - 0.13, uKule.y - 0.11, p.y));
}
vec2 evre(vec2 u, int i, vec2 pay) {
  u = clamp(u, pay, 1.0 - pay);
  return (u + vec2(i & 1, i >> 1)) * 0.5;
}
float isik(vec3 r) { return dot(r, PARLAK); }
void main() {
  vec2 u = gl_FragCoord.xy / uBoy;
  float y = uSu + u.y * (1.0 - uSu);
  float kay[7] = float[7](0.0, -0.13, 0.13, -0.33, 0.27, -0.45, 0.42);
  float x = u.x, k = max(yakinlik(y), 0.02);
  // doldurulan yerin sınırları dalga boyunda bir gürültüyle dağılır, dikiş görünmez
  vec2 w = vec2((u.x / uKes.y + uKes.x - 0.5) * 2.6, 3.4) / k;
  float n = textureLod(uGurultu, w, 0.0).b, n2 = textureLod(uGurultu, w * 0.7 + 0.37, 0.0).a;
  if (smoothstep(0.55, 0.995, acikSu(vec2(x, y), 3.6)) < mix(0.004, 1.0, n)) {
    float bulunan = -1.0;
    for (int i = 1; i < 7; i++) {
      float a = u.x + kay[i] * uKes.y;
      if (a < 0.0 || a > 1.0 || acikSu(vec2(a, y), 3.0) < 0.985) continue;
      if (bulunan < 0.0) bulunan = a;
      if (acikSu(vec2(a - sign(kay[i]) * 0.09 * n2 * uKes.y, y), 3.0) > 0.985) { bulunan = a; break; }
    }
    if (bulunan >= 0.0) x = bulunan;
  }
  vec2 p = vec2(x, y);
  float dingin = isik(textureLod(uB, p, 0.0).rgb) + 2e-4;
  // uzaktaki koyu ve açık şeritler dalga değil: yerinde kalmaları için oranın yerel ortalamasına bölünür
  float yerel = 0.0, taban = 0.0;
  for (int i = -2; i <= 2; i++) {
    vec2 o = p + vec2(float(i) * 0.0045 * uKes.y, 0.0);
    yerel += isik(textureLod(uA, o, 3.0).rgb); taban += isik(textureLod(uB, o, 1.0).rgb);
  }
  float uzak = (1.0 - smoothstep(0.2, 0.45, yakinlik(y))) * smoothstep(0.96, 1.0, textureLod(uHarita, p, 4.0).g);
  dingin *= mix(1.0, clamp(yerel / (taban + 1e-4), 0.6, 1.6), uzak);
  vec4 m;
  if (uEvre > 0.5) {
    vec2 e = vec2(x, u.y), pay = vec2(0.75) / uBoy;
    // oran dört karenin ortalamasına göre verilmiş; ortalamayı ilk kareden geri buluruz
    float ort = pow(isik(textureLod(uA, p, 2.0).rgb), 1.0 / 2.2)
              / max(2.0 * textureLod(uSuE, evre(e, 0, pay), 1.0).g, 0.12);
    for (int i = 0; i < 4; i++) {
      float r = 2.0 * textureLod(uSuE, evre(e, i, pay), 0.0).g;
      m[i] = sqrt(pow(max(r * ort, 0.0), 2.2) / dingin);
    }
  } else {
    // evreler inene kadar tek karenin dalgası, dört ayrı kaydırmayla
    for (int i = 0; i < 4; i++) {
      float a = x + (float(i) * 0.05 - 0.075) * uKes.y, s = a + (n2 - 0.5) * 0.08 * uKes.y;
      if (min(a, s) < 0.0 || max(a, s) > 1.0 || min(acikSu(vec2(a, y), 2.0), acikSu(vec2(s, y), 2.0)) < 0.985) a = x;
      vec2 b = vec2(a, y);
      m[i] = sqrt(isik(textureLod(uA, b, 0.7).rgb) / (isik(textureLod(uB, b, 0.0).rgb) + 2e-4));
    }
  }
  c = clamp(m / 3.0, 0.0, 1.0);
}`;

/* ---------- her karede çalışan tek geçiş ---------- */

export const SAHNE = (dusuk) => `${BAS}${dusuk ? '#define DUSUK\n' : ''}${ORTAK}
uniform sampler2D uA, uB, uIsik, uHarita, uDalga, uDalga2, uGurultu;
uniform vec2 uBoy, uKay, uKenar, uKule;
uniform vec4 uKadraj, uCisim, uLod;
uniform vec3 uSimsek;     // birinci vuruş, ikinci vuruş, yanıyor mu
uniform float uT, uOran, uKesinti, uKuleIsik, uGerilim, uPoz, uDalgaGecis, uTutam;
uniform int uKip, uKare;
out vec4 cikti;

const float EVRE = 1.2;      // sn, bir dalga evresi
const float GOK = 19.0;      // sn, bulut akışının bir turu
const float ORT = 0.93;      // dalga oranının ortalaması

vec3 rast(ivec3 p) { return vec3(pcg(uvec3(p))) * (1.0 / 4294967295.0); }
vec3 rast(ivec2 p, int t) { return rast(ivec3(p, t)); }
vec3 oku(sampler2D d, vec2 q, float l) { return textureLod(d, dk(q), l).rgb; }
float sicaklik(sampler2D d, vec2 q) { return textureLod(d, dk(q), 2.0).a; }

/* Bulut: rüzgâr sola, o şeyin çevresinde yatık bir dönüş. Cismin önünde ve kadraj kenarında sıfır. */
vec2 akis(vec2 q) {
  vec2 yari = 0.5 * (uCisim.zw - uCisim.xy);
  vec2 r = (q - 0.5 * (uCisim.xy + uCisim.zw)) / yari;
  float R = length(r * vec2(1.0, 0.6));
  float dis = smoothstep(1.0, 2.3, R);
  float yuk = smoothstep(uSu - 0.11, 0.02, q.y);
  vec2 v = vec2(-0.0024, 0.0002) * yuk * (0.3 + 0.7 * dis);
  v += vec2(-r.y * 0.6, r.x * 0.16) * 0.0012 * exp(-0.5 * max(R - 1.4, 0.0)) * smoothstep(uSu - 0.11, uSu - 0.22, q.y);
  v *= dis;
  v.x *= smoothstep(uKenar.x, uKenar.x + 0.07, q.x) * smoothstep(uKenar.y, uKenar.y - 0.07, q.x);
  v.y *= smoothstep(0.0, 0.07, q.y);
  return v;
}

/* Sarkıtlar: kökte sabit, uca doğru artan milimlik salınım. Köprüye ve uzak kıyıya varmadan biter. */
vec2 salin(vec2 q) {
  float kok = mix(uCisim.y, uCisim.w, 0.52), uc = min(uCisim.w, uSu - 0.055);
  float u = (q.y - kok) / (uc - kok);
  if (u <= 0.0 || u > 1.3) return vec2(0.0);
  float yan = smoothstep(uCisim.x - 0.012, uCisim.x + 0.02, q.x) * smoothstep(uCisim.z + 0.012, uCisim.z - 0.02, q.x);
  float a = yan * pow(min(u, 1.0), 1.6) * smoothstep(1.3, 1.0, u) * uTutam;
  return a * vec2(sin(uT * 0.61 + q.x * 61.0) * 0.55 + sin(uT * 0.37 + q.x * 23.0 + 1.7) * 0.75,
                  sin(uT * 0.47 + q.x * 37.0) * 0.22);
}

/* Su düzleminde kaydırma: aynı dünya kayması ufukta küçük, önde büyük görünür. */
vec2 duzlem(vec2 q, float k, vec2 o) {
  float k2 = k / (1.0 + o.y * k);
  float y = ufuk() + k2 * (1.0 - ufuk());
  return vec2(dk(vec2(0.5 + ((q.x - 0.5) / k + o.x) * k2, 0.0)).x, (y - uSu) / (1.0 - uSu));
}
float kanal(vec4 v, int i) { i &= 3; return i == 0 ? v.r : i == 1 ? v.g : i == 2 ? v.b : v.a; }
float katman(vec2 q, float k, float t, int c) {
  // kayma hep uzağa doğru: örnek ne alttan ne yandan plakanın dışına taşar
  vec3 r = rast(ivec3(c, 7, 3));
  float o = 0.04 + 0.20 * r.y + 0.0185 * (t + EVRE);
  vec2 p = duzlem(q, k, vec2(o * mix(uKenar.x - 0.5, uKenar.y - 0.5, 0.08 + 0.84 * r.x) + (r.z - 0.35) * 0.004 * t, o));
  float m = kanal(textureLod(uDalga, p, uLod.z), c);
  if (uDalgaGecis < 1.0) m = mix(kanal(textureLod(uDalga2, p, uLod.z), c), m, uDalgaGecis);
  return m * 3.0;
}

/* Kule ışığının sudaki izi: dalga sırtlarına dizilmiş tanecikler, ortada sık, yanda seyrek. */
float kirik(vec2 q, float k, float s, float tane) {
  vec2 w = vec2((q.x - 0.5) / k, 1.0 / k);
  float n = textureLod(uGurultu, vec2(w.x * 2.6 + uT * 0.010, w.y * 6.4 + uT * 0.118), 2.0).b * 0.6
          + textureLod(uGurultu, vec2(w.x * 6.1 - uT * 0.017, w.y * 11.0 + uT * 0.230), 2.6).a * 0.4;
  float sik = smoothstep(0.66 - 0.42 * s, 0.86 - 0.30 * s, n);
#ifdef DUSUK
  return 0.2 + 1.7 * sik;
#else
  return 0.10 + 2.0 * smoothstep(-0.30, 0.30, sik * 1.3 - tane - 0.15) * (1.5 - tane);
#endif
}

/* Kesinti: 0 yanıyor, 1 söndü. Önce zemin kararır, ardından her lamba kendi anında bir iki kırpıp söner. */
float sondu(float sira, vec2 zar) {
  float f = uKesinti - sira - zar.x * 0.06;
  float k = smoothstep(-0.005, 0.005, f);
  if (f > -0.05 && f < 0.03 && zar.y < 0.5) {
    float z = rast(ivec2(zar * 255.0), 100 + int(floor(uT * 9.0 + zar.x * 7.0))).x;
    k = f < 0.0 ? max(k, step(0.62, z) * 0.85) : min(k, 1.0 - step(0.90, z) * 0.7);
  }
  return k;
}

vec3 egri(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

void main() {
  vec2 e = gl_FragCoord.xy / uBoy; e.y = 1.0 - e.y;
  vec2 q = uKadraj.xy + e * uKadraj.zw;
  float yer = max(q.y - uSu, 0.0) / (1.0 - uSu);
  q += uKay * (0.16 + 0.84 * yer);

  vec4 h = textureLod(uHarita, dk(q), 0.0);
  float k = yakinlik(q.y);
  float su = h.g * smoothstep(0.06, 0.14, k);
  float kara = (1.0 - h.g) * smoothstep(uSu - 0.115, uSu - 0.085, q.y);
  vec2 sal = salin(q);

  /* iki plakanın karışımı */
  float gec = 0.0, kule = 0.0, sira = 0.0;
  if (uKip == 1) gec = uOran;
  else if (uKip == 2) {
    vec2 g = textureLod(uGurultu, vec2(q.x * 2.1 - uT * 0.0045, q.y * 3.4 + uT * 0.002), 0.0).rg;
    float n = g.r * 0.7 + g.g * 0.3;
    gec = smoothstep(0.0, 1.0, uOran * 1.9 - n * 0.9);
    gec = mix(gec, 1.0, smoothstep(uSu - 0.05, uSu - 0.02, q.y));
  } else if (uKip == 3) {
    // sıradaki son lambadan sonra Kız Kulesi'ne kısa bir boşluk kalır
    sira = h.r * 0.93;
    gec = smoothstep(sira - 0.085, sira + 0.005, uKesinti);
    float gok = 1.0 - smoothstep(uSu - 0.12, uSu - 0.07, q.y);
    gec = mix(gec, smoothstep(0.12, 0.98, uKesinti + 0.10 * (0.5 - abs(q.x - 0.5))), gok);
    kule = smoothstep(0.80, 0.985, h.r) * (1.0 - gok);
    gec = mix(gec, 1.0 - uKuleIsik, kule);
    gec = 1.0 - (1.0 - gec) * uGerilim;
  }

  vec3 c, isik = vec3(0.0);
  vec3 dalga = vec3(1.0), kuleIsigi = vec3(0.0);
  if (q.y < uSu - 0.105) {
    /* gök: iki evreli akış, sıfırlanan evrenin ağırlığı o an sıfırdır */
#ifdef DUSUK
    vec2 p = q + akis(q) * GOK * 0.36 * sin(uT * 0.11 + q.x * 2.0) + sal;
    c = oku(uA, p, uLod.x);
    if (uKip > 0) c = mix(c, oku(uB, p, uLod.y), gec);
    vec2 pi = p;
#else
    float n = textureLod(uGurultu, q * vec2(0.55, 0.8), 2.0).r;
    float a = fract(uT / GOK + n * 0.8), b = fract(a + 0.5), w = 1.0 - abs(2.0 * a - 1.0);
    w = w * w * (3.0 - 2.0 * w);
    vec2 v = akis(q) * GOK;
    vec2 pa = q - v * (a - 0.5) + sal, pb = q - v * (b - 0.5) + sal, pi = mix(pb, pa, w);
    c = mix(oku(uA, pb, uLod.x), oku(uA, pa, uLod.x), w);
    if (uKip > 0) c = mix(c, mix(oku(uB, pb, uLod.y), oku(uB, pa, uLod.y), w), gec);
    c *= 1.0 + 0.10 * (textureLod(uGurultu, vec2(q.x * 0.7 + uT * 0.0021, q.y * 1.1), 1.0).b - 0.5) * smoothstep(uSu - 0.15, uSu - 0.35, q.y);
#endif
    if (uSimsek.z > 0.0) isik = oku(uIsik, pi, uLod.w);
  } else {
    vec2 p = q + sal;
    float kolon = 0.0, tane = 0.5;
    if (su > 0.003) {
      float n = textureLod(uGurultu, vec2((q.x - 0.5) * 0.9 / (0.35 + k), 0.16 / (0.12 + k)), 1.0).g;
      float f = uT / (2.0 * EVRE) + n * 1.6;
      float a = fract(f), b = fract(f + 0.5);
      int ia = int(floor(f)), ib = int(floor(f + 0.5));
      float ma = katman(q, k, (a - 0.5) * 2.0 * EVRE, 2 * ia);
      float mb = katman(q, k, (b - 0.5) * 2.0 * EVRE, 2 * ib + 1);
      // iki katmanın ortalaması parıltıyı söndürür: her noktada biri görünür, geçişi gürültü dağıtır
      float esik = textureLod(uGurultu, vec2((q.x - 0.5) * 1.9 / k, 3.1 / k), 0.0).b;
      float m = mix(mb, ma, smoothstep(-0.16, 0.16, pow(sin(3.14159265 * a), 2.0) - mix(0.18, 0.82, esik)));
      float s = m - ORT;
#ifndef DUSUK
      // güneş yok, ay ve şehir var: parıltı dalganın kendisinden hızlı yanıp söner
      vec3 r = rast(ivec2(floor(q * vec2(1400.0, 1080.0))), 5);
      float par = smoothstep(0.35, 1.0, sin(uT * (13.0 + 24.0 * r.x) + r.y * 6.2832));
      tane = clamp(r.z + 0.35 * (0.3 - par), 0.0, 1.0);
      m *= 1.0 + (par * (0.12 + 0.34 * r.z) - 0.09) * smoothstep(0.82, 1.4, m) * smoothstep(0.08, 0.3, k);
#endif
      float kiyi = smoothstep(0.55, 1.0, textureLod(uHarita, dk(q), 4.0).g);
      // kulenin yansıması dalganın eğimiyle sağa sola kırılır
      kolon = exp(-pow((q.x - uKule.x) / 0.045, 2.0)) * smoothstep(uKule.y - 0.016, uKule.y - 0.006, q.y);
      p += vec2(0.005 + 0.030 * kolon, 0.012 * k) * k * s * su * kiyi;
      m = 0.985 * pow(m, 2.4);
      // parladıkça mavisi azalır; şehir ışığının altında sarıya döner
      float sicak = sicaklik(uA, p);
      if (uKip > 0) sicak = mix(sicak, sicaklik(uB, p), gec);
      dalga = m * exp2(log2(max(m, 0.02)) * vec3(0.125 + 0.55 * min(sicak, 0.3), -0.01, -0.11 - 0.12 * sicak));
      dalga = mix(vec3(1.0), dalga, su);
    }
    c = oku(uA, p, uLod.x);
    if (uKip > 0) {
      vec3 b = oku(uB, p, uLod.y);
      if (uKip == 3 && kara > 0.0) {
        /* karanlık zemin yavaşça, lambalar tek tek söner */
        float lamba = kara * (1.0 - kule) * smoothstep(0.010, 0.060, dot(c - b, PARLAK));
        if (lamba > 0.0) gec = mix(gec, 1.0 - (1.0 - sondu(sira, h.ba)) * uGerilim, lamba);
      }
      c = mix(c, b, gec);
    }
    if (kolon * su > 0.01) {
      /* kulenin ışığı ile altındaki su ayrılır: su dalgalanır, ışık yatay çizgilere bölünür */
      vec2 y = vec2(0.075, 0.0);
      vec3 w = 0.5 * (oku(uA, q - y, 3.0) + oku(uA, q + y, 3.0));
      if (uKip > 0) w = mix(w, 0.5 * (oku(uB, q - y, 3.0) + oku(uB, q + y, 3.0)), gec);
      vec3 e = max(c - w, 0.0) * kolon * su;
      c -= e;
      kuleIsigi = e * kirik(q, k, e.r / (e.r + w.r + 1e-4), tane);
    }
    if (uSimsek.z > 0.0) isik = oku(uIsik, p, uLod.w);
    c = c * dalga + kuleIsigi; isik *= dalga;
#ifndef DUSUK
    /* uzak şehrin ışıkları havada kıpırdar */
    vec3 r = rast(ivec2(floor(q * vec2(640.0, 360.0))), 17);
    c *= 1.0 + 0.16 * sin(uT * (2.0 + 5.0 * r.x) + r.y * 6.2832) * smoothstep(0.10, 0.5, dot(c, PARLAK)) * kara;
#endif
  }

  if (uSimsek.z > 0.0) {
    /* ikinci vuruş bulutun başka yerinden gelir */
    float yan = smoothstep(0.35, 0.65, q.x);
    c += isik * (uSimsek.x * mix(0.75, 1.0, yan) + uSimsek.y * mix(1.0, 0.45, yan));
  }

  /* ufukta kayan ince sis: rengini arkasındaki manzaranın bulanığından alır */
  float bant = exp(-pow((q.y - (uSu - 0.012)) / 0.034, 2.0));
  if (bant > 0.01) {
    float n = textureLod(uGurultu, vec2(q.x * 1.4 - uT * 0.0032, q.y * 5.0), 0.0).r * 0.6
            + textureLod(uGurultu, vec2(q.x * 3.1 - uT * 0.0071, q.y * 9.0 + 0.4), 0.0).g * 0.4;
    vec3 s = oku(uA, vec2(q.x, uSu - 0.03), 6.0);
    if (uKip > 0) s = mix(s, oku(uB, vec2(q.x, uSu - 0.03), 6.0), gec);
    c = mix(c, s * 1.05 + isik * 0.25, bant * smoothstep(0.38, 0.95, n) * 0.55);
  }

  c *= uPoz;
  c = mix(c, 0.75 + 0.25 * tanh((c - 0.75) * 4.0), step(0.75, c));
  c = egri(c);
  /* gren bandı kırar; karanlıkta biraz daha belirgin */
  vec3 r = rast(ivec3(ivec2(gl_FragCoord.xy), uKare)) + rast(ivec3(ivec2(gl_FragCoord.yx) + 4099, uKare)) - 1.0;
  float l = dot(c, PARLAK);
  c += r * (0.8 / 255.0) + r.x * 0.012 * (0.35 + 0.65 * smoothstep(0.02, 0.25, l)) * smoothstep(0.0, 0.02, l);
  cikti = vec4(c, 1.0);
}`;
