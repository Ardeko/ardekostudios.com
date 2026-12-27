import { useCallback, useEffect, useRef, useState } from 'react';
import { useLang } from '../lib/i18n';
import { ICERIK } from './icerik';
import { DuzenBaglami } from './bolumler/baglam';
import { duzenKur } from './bolumler/duzen';
import Sahne from './bolumler/Sahne';
import Serit from './bolumler/Serit';
import Sahil from './bolumler/Sahil';
import Apartman from './bolumler/Apartman';
import Goruntuler from './bolumler/Goruntuler';
import Ekip from './bolumler/Ekip';
import Durum from './bolumler/Durum';
import Gosterim from './bolumler/Gosterim';

export default function Sayfa() {
  const { lang } = useLang();
  const t = ICERIK[lang];
  const [duzen] = useState(duzenKur);
  const [klip, klipSec] = useState(null);
  const kok = useRef(null);
  const izle = useCallback((ad, kaynak) => klipSec({ ad, kaynak }), []);
  const kapat = useCallback(() => {
    klip?.kaynak.focus({ preventScroll: true });
    klipSec(null);
  }, [klip]);

  useEffect(() => duzen.bagla(kok.current), [duzen]);

  return (
    <DuzenBaglami value={duzen}>
      <div className="mo" ref={kok}>
        <a className="mo-atla" href="#giris">{t.atla}</a>
        <Sahne />
        <Serit t={t} />
        <main>
          <i className="mo-olcu" />
          <Sahil t={t} izle={izle} />
          <Apartman t={t} />
          <Goruntuler t={t} izle={izle} />
          <Ekip t={t} />
          <Durum t={t} lang={lang} />
        </main>
        {klip && <Gosterim t={t} ilk={klip.ad} kaynak={klip.kaynak} kapat={kapat} />}
      </div>
    </DuzenBaglami>
  );
}
