import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { GORUNTULER } from '../icerik';
import { KOK } from './arac';
import { useDuzen } from './baglam';

const EGRI = 'cubic-bezier(.16, 1, .3, 1)';

/** Küçük kutudan büyük kutuya: aynı görüntü yerinden kalkıp büyür. */
function kutudan(el, kaynak) {
  const a = kaynak.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  if (!a.width || a.bottom < 0 || a.top > window.innerHeight) return null;
  const k = Math.max(a.width / b.width, a.height / b.height);
  return {
    transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${k})`,
    clipPath: `inset(${Math.max(0, (1 - a.height / (b.height * k)) / 2 * 100)}% ${Math.max(0, (1 - a.width / (b.width * k)) / 2 * 100)}%)`,
  };
}

export default function Gosterim({ t, ilk, kaynak, kapat }) {
  const { azalt, kilit } = useDuzen();
  const [ad, sec] = useState(ilk);
  const pencere = useRef(null);
  const perde = useRef(null);
  const video = useRef(null);
  const { adlar } = t.goruntuler;
  const oge = GORUNTULER.find((o) => o.ad === ad);

  useEffect(() => {
    const d = pencere.current;
    const cerceve = perde.current;
    d.showModal();
    const birak = kilit();
    // Düğmeden açılınca büyüyecek bir görüntü yok; yalnız duvardaki görüntüden açılınca büyür.
    const ilkKare = !azalt && kaynak?.matches('.mo-klip') ? kutudan(cerceve, kaynak) : null;
    if (ilkKare) cerceve.animate([ilkKare, { transform: 'none', clipPath: 'inset(0% 0%)' }], { duration: 620, easing: EGRI });
    return () => {
      birak();
      if (d.open) d.close();
    };
  }, [azalt, kaynak, kilit]);

  useEffect(() => {
    if (!azalt) video.current?.play().catch(() => {});
  }, [ad, azalt]);

  return (
    <dialog ref={pencere} className="mo-gosterim" aria-label={t.sahil.izle} data-lenis-prevent=""
      onClose={() => { if (!pencere.current?.open) kapat(); }} onClick={(e) => { if (e.target === pencere.current) pencere.current.close(); }}>
      <div className="mo-gosterim-ic">
        <div className="mo-gosterim-ust">
          <h2 className="mo-baslik">{adlar[ad]}</h2>
          <button type="button" className="mo-kapat" aria-label={t.kapat} onClick={() => pencere.current.close()}><X size={22} aria-hidden="true" /></button>
        </div>
        <div className="mo-perde" ref={perde}>
          {oge.klip ? (
            <video key={ad} ref={video} src={KOK + oge.klip} poster={KOK + oge.gorsel} width="1280" height="720"
              aria-label={adlar[ad]} muted loop playsInline controls disablePictureInPicture controlsList="nodownload noremoteplayback" />
          ) : <img src={KOK + oge.gorsel} width="1600" height="900" alt={adlar[ad]} />}
        </div>
        <div className="mo-gosterim-alt">
          <div role="group" aria-label={t.sahil.izle}>
            {GORUNTULER.map((o) => (
              <button type="button" key={o.ad} aria-pressed={o.ad === ad} onClick={() => sec(o.ad)}>{adlar[o.ad]}</button>
            ))}
          </div>
          <small>{t[oge.etiket]}</small>
        </div>
      </div>
    </dialog>
  );
}
