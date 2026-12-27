import { ArrowDown, Play } from 'lucide-react';
import { useDuzen } from './baglam';
import Bolum from './Bolum';
import FilmKarti from './FilmKarti';
import Marka from './Marka';

export default function Sahil({ t, izle }) {
  const { git, sahne } = useDuzen();
  const s = t.sahil;
  const [kanal, duyuru] = s.anons;
  return (
    <Bolum id="sahil" yol={30} aria-labelledby="mo-ad" onClick={(e) => { if (!e.target.closest('a, button')) sahne.cak(); }}>
      <div className="mo-giris" id="giris" tabIndex={-1}>
        <h1 id="mo-ad"><Marka /></h1>
        <p className="mo-cumle" data-hal="a">{s.cumle}</p>
        <p className="mo-cumle" data-hal="b">{s.cumleB}</p>
        <ul className="mo-kunye">{s.kunye.map((k) => <li key={k}>{k}</li>)}</ul>
        <div className="mo-dugmeler">
          <button type="button" className="mo-dugme mo-dugme-ana" aria-haspopup="dialog" onClick={(e) => izle('sokak', e.currentTarget)}>
            <Play size={14} fill="currentColor" aria-hidden="true" />{s.izle}
          </button>
          <a className="mo-dugme" href="#apartman" onPointerEnter={sahne.bina.yukle} onClick={(e) => { e.preventDefault(); git('apartman', 2.4); }}>
            {s.gir}<ArrowDown size={16} aria-hidden="true" />
          </a>
        </div>
      </div>
      <small className="mo-kaynak">{t.motordan}</small>
      <div className="mo-sabit">
        <p className="mo-blok mo-altyazi"><b>{kanal}</b><span>{duyuru}</span></p>
        <FilmKarti className="mo-saat" iki={s.baglanti} ilk={s.saat.map((d) => <span key={d}>{d}</span>)} />
      </div>
    </Bolum>
  );
}
