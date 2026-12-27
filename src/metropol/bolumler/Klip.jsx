import { useEffect, useRef } from 'react';
import { Maximize2 } from 'lucide-react';
import { KOK } from './arac';
import { oynat } from './oynat';

/** Duvardaki bir görüntü, dokununca büyür. Klipse sessizdir; ekrana girince iner ve oynar, çıkınca durur. */
export default function Klip({ oge, isim, etiket, buyut, izle }) {
  const video = useRef(null);

  useEffect(() => {
    const v = video.current;
    if (!v) return undefined;
    const goz = new IntersectionObserver(([g]) => oynat(v, g.isIntersecting), { threshold: 0.3 });
    goz.observe(v);
    return () => {
      goz.disconnect();
      v.pause();
    };
  }, []);

  return (
    <button type="button" className="mo-klip" aria-haspopup="dialog" aria-label={`${isim}. ${etiket}. ${buyut}`} onClick={(e) => izle(oge.ad, e.currentTarget)}>
      <img src={KOK + oge.gorsel} width="1280" height="720" loading="lazy" alt="" />
      {oge.klip && (
        <video ref={video} data-klip={oge.klip} muted loop playsInline disablePictureInPicture preload="none" tabIndex={-1} aria-hidden="true"
          onPlaying={(e) => { e.currentTarget.dataset.oynuyor = ''; }} />
      )}
      <span className="mo-klip-ad">{isim}<small>{etiket}</small></span>
      <i className="mo-klip-ac"><Maximize2 size={17} aria-hidden="true" /></i>
    </button>
  );
}
