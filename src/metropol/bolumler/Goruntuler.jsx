import { GORUNTULER } from '../icerik';
import Klip from './Klip';

/** Oyundan iki klip ve bir kare: geniş ekranda duvar, telefonda yana kayan tek sıra. */
export default function Goruntuler({ t, izle }) {
  const g = t.goruntuler;
  return (
    <section id="goruntuler" className="mo-ortu mo-goruntuler" data-yer="goruntuler" aria-labelledby="goruntuler-b" tabIndex={-1}>
      <h2 className="mo-baslik mo-dev" id="goruntuler-b">{g.baslik}</h2>
      <ul className="mo-duvar">
        {GORUNTULER.map((o) => (
          <li key={o.ad}><Klip oge={o} isim={g.adlar[o.ad]} etiket={t[o.etiket]} buyut={g.buyut} izle={izle} /></li>
        ))}
      </ul>
    </section>
  );
}
