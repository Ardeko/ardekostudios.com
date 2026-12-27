import Blok from './Blok';
import Bolum from './Bolum';
import Emaye from './Emaye';
import FilmKarti from './FilmKarti';

export default function Apartman({ t }) {
  const a = t.apartman;
  return (
    <Bolum id="apartman" yol={170} ortulur aria-labelledby="apartman-b">
      <div className="mo-sabit">
        <FilmKarti className="mo-varis" bolum="apartman" a={0} b={0.345} baslik="h2" id="apartman-b" ilk={a.kart[0]} iki={a.kart[1]}>
          <p className="mo-buyuk">{a.metin}</p>
        </FilmKarti>
        <Blok bolum="apartman" a={0.765} b={9} sart="varis" className="mo-yazi">
          <h3 className="mo-baslik mo-dev">{a.baslik}</h3>
          <p>{a.sonra}</p>
          <p className="mo-kural">{a.kural}</p>
        </Blok>
        <Blok as="small" bolum="apartman" a={0} b={0.37} className="mo-kaynak mo-yalniz-yedek">{t.cizim}</Blok>
        <Blok as="small" bolum="apartman" a={0.4} b={9} className="mo-kaynak mo-yalniz-yedek">{t.motordan}</Blok>
        <Emaye />
      </div>
    </Bolum>
  );
}
