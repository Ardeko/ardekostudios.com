import { useSyncExternalStore } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import LanguageSwitch from '../../components/LanguageSwitch';
import { useDuzen } from './baglam';

export default function Serit({ t }) {
  const { ses } = useDuzen();
  const acik = useSyncExternalStore(ses.dinle, ses.acikMi);
  const Simge = acik ? Volume2 : VolumeX;
  return (
    <header className="mo-serit">
      <a className="mo-geri" href="/" aria-label={t.geri}>
        <ArrowLeft size={17} aria-hidden="true" />
        <img src="/ardeko.png" alt="" width="40" height="40" />
        <span>{t.geri}</span>
      </a>
      <div>
        <button type="button" className="mo-ses" aria-pressed={acik} aria-label={acik ? t.sesKapat : t.sesAc} onClick={ses.degistir}>
          <Simge size={18} aria-hidden="true" />
          <span>{t.ses}</span>
        </button>
        <LanguageSwitch showFlag={false} />
      </div>
    </header>
  );
}
