import { ArrowUp, ArrowUpRight, Plus } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { KAYNAKLAR } from '../icerik';
import { useDuzen } from './baglam';
import Blok from './Blok';
import FilmKarti from './FilmKarti';

const INSTAGRAM = 'https://www.instagram.com/ardekostudios/';

/** Uzun lisans satırlarındaki adresler bağlantıya döner, satırın kendisi değişmez. */
function Satir({ children }) {
  const parcalar = children.split(/((?:sketchfab|fab|makehumancommunity|openstreetmap|mocap\.cs\.cmu)\.(?:com|org|edu)(?:\/[\w/.-]*[\w/])?)/);
  return parcalar.map((p, i) => (i % 2 ? <a key={i} href={`https://${p}`} target="_blank" rel="noreferrer">{p}</a> : p));
}

export default function Durum({ t, lang }) {
  const { basaDon, sahne } = useDuzen();
  const { t: { footer } } = useLang();
  const d = t.durum;
  const baglar = [
    ['Instagram', '@ardekostudios', INSTAGRAM],
    [d.eposta, 'info@ardekostudios.com', 'mailto:info@ardekostudios.com'],
    [d.notlar, 'ardaguner.com', 'https://ardaguner.com/case/metropol-omega'],
  ];
  return (
    <section id="durum" className="mo-durum" data-yer="durum" aria-labelledby="durum-b" tabIndex={-1}
      onClick={(e) => { if (!e.target.closest('a, button, summary, .mo-kaynaklar')) sahne.cak(); }}>
      <div className="mo-manzara">
        <Blok as="small" bolum="durum" a={0.62} b={99} className="mo-kaynak">{t.motordan}</Blok>
        <FilmKarti className="mo-son-kart" bolum="durum" a={0.62} b={99} baslik="h2" id="durum-b" ilk={d.kart}>
          <div className="mo-dugmeler">
            <a className="mo-dugme mo-dugme-ana" href={INSTAGRAM} target="_blank" rel="noreferrer">
              {d.takip}<ArrowUpRight size={16} aria-hidden="true" />
            </a>
            <a className="mo-dugme" href="#sahil" onClick={(e) => { e.preventDefault(); basaDon(); }}>
              {d.yukari}<ArrowUp size={16} aria-hidden="true" />
            </a>
          </div>
        </FilmKarti>
      </div>
      <dl className="mo-tablo">
        {d.satirlar.map(([ad, deger]) => (
          <div key={ad}><dt>{ad}</dt><dd>{deger}</dd></div>
        ))}
      </dl>
      <ul className="mo-baglar">
        {baglar.map(([ad, yazi, adres]) => (
          <li key={adres}>
            <a href={adres} {...(adres.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}>
              <span>{ad}</span><b>{yazi}</b><ArrowUpRight size={18} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      <details>
        <summary>{d.kaynaklar}<Plus size={18} aria-hidden="true" /></summary>
        <div className="mo-kaynaklar">
          {KAYNAKLAR.map(({ ad, satirlar }) => (
            <div key={ad.en}>
              <h3>{ad[lang]}</h3>
              {satirlar.map((s) => <p key={s} lang="en"><Satir>{s}</Satir></p>)}
            </div>
          ))}
        </div>
      </details>
      <footer className="mo-alt">
        <p>© {new Date().getFullYear()} <span lang="en">Ardeko Studios.</span> {footer.rights}</p>
        <a href="https://ardaguner.com/privacy-policy" target="_blank" rel="noreferrer">{footer.privacy}</a>
      </footer>
    </section>
  );
}
