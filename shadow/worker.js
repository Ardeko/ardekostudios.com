// ardekostudios.xyz — gölge sayfanın doğrulayıcısı.
// Cevap yalnızca SHA-256 özeti olarak durur; ipucu metni `HINT_TR` / `HINT_EN`
// secret'larından gelir (wrangler secret put HINT_TR). Böylece ödül sayfa
// kaynağında ya da repoda görünmez. Bulmacayı değiştirmek için ANSWER_HASH'i
// ve index.html'deki şifreli satırı birlikte güncelle.

const ANSWER_HASH = '36f5f1a3be0c38e9e29cd9dede8a6e754aa72187b6ddc490f95f0d3eebcb7e1b' // "tutulma"

const FALLBACK = {
  tr: 'Kapı açıldı. İpucu henüz yazılmadı, yakında burada olacak.',
  en: 'The door is open. The hint is not written yet; it will appear here soon.',
}

const normalize = (s) =>
  String(s)
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '')

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname === '/api/solve') {
      if (request.method !== 'POST') return json({ ok: false }, 405)
      let body
      try {
        body = await request.json()
      } catch {
        return json({ ok: false }, 400)
      }
      const guess = normalize(body?.answer ?? '').slice(0, 64)
      if (!guess || (await sha256(guess)) !== ANSWER_HASH) return json({ ok: false })
      const lang = body?.lang === 'en' ? 'en' : 'tr'
      const hint = (lang === 'en' ? env.HINT_EN : env.HINT_TR) || FALLBACK[lang]
      return json({ ok: true, hint })
    }

    return env.ASSETS.fetch(request)
  },
}
