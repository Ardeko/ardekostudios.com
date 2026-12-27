import { useEffect, useState } from 'react';
import { useDuzen } from './baglam';
import Blok from './Blok';
import Bolum from './Bolum';

export default function Ekip({ t }) {
  const { sahne, ses } = useDuzen();
  const [secili, sec] = useState(0);
  const e = t.ekip;
  const [ad, rol, is] = e.kisiler[secili];

  useEffect(() => sahne.zil(secili), [sahne, secili]);

  return (
    <Bolum id="ekip" yol={100} ortulur aria-labelledby="ekip-b">
      <div className="mo-sabit">
        <Blok bolum="ekip" a={0.6} b={9} className="mo-ekip">
          <div className="mo-ekip-giris">
            <h2 className="mo-baslik" id="ekip-b">{e.baslik}</h2>
            <p>{e.giris}</p>
          </div>
          <div className="mo-diyafon" role="radiogroup" aria-labelledby="ekip-b">
            <div className="mo-pirinc" aria-hidden="true"><i /><i /><i /><i /><b /></div>
            {e.kisiler.map(([isim], i) => (
              <label key={isim} className="mo-zil">
                <input type="radio" name="zil" value={i} checked={secili === i}
                  onChange={() => { sec(i); ses.cal('diyafon', 0.12); }} />
                <i className="mo-zil-plaka" /><i className="mo-zil-dugme" /><i className="mo-zil-hat" />
                <span>{String(i + 1).padStart(2, '0')}</span>
                <b lang="tr">{isim}</b>
              </label>
            ))}
          </div>
          <div className="mo-kisi" aria-live="polite" aria-atomic="true">
            <div key={secili}>
              <h3 lang="tr">{ad}</h3>
              <p className="mo-kisi-rol">{rol}</p>
              <p>{is}</p>
            </div>
          </div>
        </Blok>
        <Blok as="small" bolum="ekip" a={0.3} b={9} className="mo-kaynak mo-yalniz-yedek">{t.cizim}</Blok>
      </div>
    </Bolum>
  );
}
