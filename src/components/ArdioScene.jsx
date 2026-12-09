/* Ardio kartı — halkalı karanlık gezegen (2026-12-09).
   Tema Ardio'nun kendi görsel kimliği: tam güneş tutulması + halkalı gezegen,
   aurora mor #8f7dff / mavi #4f86ff / camgöbeği #3fe0d2.
   Halka gezegenin ARKASINDAN ve ÖNÜNDEN geçer: aynı görsel iki kez basılır,
   arka kopya gövdenin altında, ön kopya yalnız alt yarısı (clip) gövdenin
   üstünde. Halka düzlemindeki üç nokta katılımcı: sırayla konuşurken halka
   atar. Hepsi CSS; kart ekran dışındayken `.gc-idle` durdurur.
   Görseller public/games/ardio/ (≤640px; tam boyut assets-src/games/ardio/). */

const CSS = `
@keyframes arSpin{to{transform:rotate(360deg)}}
@keyframes arAura{0%,100%{transform:scale(.94);opacity:.55}50%{transform:scale(1.06);opacity:.95}}
@keyframes arTwinkle{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes arAurora{0%{background-position:0% 0}100%{background-position:200% 0}}
@keyframes arTalk{0%,100%{transform:scale(1);opacity:0}8%{opacity:.9}34%{transform:scale(3.4);opacity:0}}
@keyframes arBar{0%,100%{transform:scaleY(.25)}50%{transform:scaleY(1)}}

.ar{position:relative;width:100%;height:210px;background:#02030a;overflow:hidden;isolation:isolate}
.ar-stars{position:absolute;inset:0;background:url(/games/ardio/stars.webp) center/cover;opacity:.8;animation:arTwinkle 7s ease-in-out infinite}
.ar-aurora{position:absolute;left:-10%;right:-10%;bottom:-6px;height:70px;pointer-events:none;
  background:linear-gradient(90deg,#8f7dff,#4f86ff,#3fe0d2,#4f86ff,#8f7dff,#4f86ff,#3fe0d2);
  background-size:200% 100%;opacity:.5;animation:arAurora 14s linear infinite;
  -webkit-mask-image:radial-gradient(60% 100% at 50% 100%,#000,transparent 72%);
  mask-image:radial-gradient(60% 100% at 50% 100%,#000,transparent 72%)}
.ar-world{position:absolute;left:50%;top:48%;width:104px;height:104px;margin:-52px 0 0 -52px}
.ar-layer{position:absolute;inset:0}
.ar-aura{position:absolute;inset:-34%;background:url(/games/ardio/aura.webp) center/contain no-repeat;animation:arAura 11s ease-in-out infinite}
.ar-body{position:absolute;inset:0;background:url(/games/ardio/body.webp) center/contain no-repeat}
.ar-ringbox{position:absolute;left:50%;top:50%;width:208px;height:208px;margin:-104px 0 0 -104px;transform:rotateX(75deg) rotateZ(-14deg);pointer-events:none}
.ar-ringimg{position:absolute;inset:0;background:url(/games/ardio/ring.webp) center/contain no-repeat;animation:arSpin 140s linear infinite}
.ar-front{position:absolute;inset:-60px -60px -60px -60px;perspective:600px;clip-path:inset(50% 0 0 0)}
.ar-back{position:absolute;inset:-60px;perspective:600px}
.ar-front .ar-ringbox,.ar-back .ar-ringbox{left:calc(50% - 0px);top:50%}
.ar-orbit{position:absolute;inset:0;animation:arSpin 22s linear infinite}
.ar-dot{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%}
.ar-dot i{position:absolute;inset:0;border-radius:50%;border:1.5px solid currentColor;animation:arTalk 6s ease-out infinite}
.ar-bar{width:3px;height:16px;border-radius:2px;transform-origin:bottom;animation:arBar 1.1s ease-in-out infinite;
  background:linear-gradient(to top,#8f7dff,#3fe0d2)}
@media (prefers-reduced-motion:reduce){.ar *{animation:none!important}}
`;

const DOTS = [
  { a: 20, c: '#8f7dff', d: '0s' },
  { a: 140, c: '#4f86ff', d: '2s' },
  { a: 255, c: '#3fe0d2', d: '4s' },
];

function Rings({ cls }) {
  return (
    <div className={cls} aria-hidden="true">
      <div className="ar-ringbox">
        <div className="ar-ringimg" />
        {/* katılımcılar: halka düzleminde dönen, sırayla konuşan noktalar */}
        <div className="ar-orbit">
          {DOTS.map((p) => (
            <span
              key={p.a}
              className="ar-dot"
              style={{
                color: p.c,
                background: p.c,
                boxShadow: `0 0 8px ${p.c}`,
                transform: `rotate(${p.a}deg) translateX(88px)`,
              }}
            >
              <i style={{ animationDelay: p.d }} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ArdioScene() {
  return (
    <div className="ar">
      <style>{CSS}</style>
      <div className="ar-stars" aria-hidden="true" />
      <div className="ar-aurora" aria-hidden="true" />

      <div className="ar-world" aria-hidden="true">
        <div className="ar-aura" />
        <Rings cls="ar-back" />
        <div className="ar-body" />
        <Rings cls="ar-front" />
      </div>

      {/* etiket */}
      <div style={{ position: 'absolute', top: 14, left: 16, display: 'flex', alignItems: 'center', gap: 8, zIndex: 5 }}>
        <img src="/games/ardio/mark.png" alt="" width="18" height="18" style={{ filter: 'drop-shadow(0 0 6px rgba(143,125,255,.5))' }} />
        <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: '-0.02em', color: '#f4f6ff' }}>
          ardio<span style={{ background: 'linear-gradient(135deg,#8f7dff,#3fe0d2)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>.</span>
        </span>
      </div>
      <div style={{ position: 'absolute', bottom: 14, right: 16, display: 'flex', alignItems: 'flex-end', gap: 3, height: 16, zIndex: 5 }} aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="ar-bar" style={{ animationDelay: `${i * 0.13}s` }} />
        ))}
      </div>
      <div lang="en" style={{ position: 'absolute', bottom: 16, left: 16, fontSize: 9, fontWeight: 900, letterSpacing: '0.3em', color: '#8b93b8', textTransform: 'uppercase', zIndex: 5 }}>
        WebRTC · Opus
      </div>
    </div>
  );
}
