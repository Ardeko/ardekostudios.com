import Blok from './Blok';

/** Oyunun yer/zaman kartı: altın satır, soldan çizilen ince çizgi, aralıklı küçük satır. */
export default function FilmKarti({ ilk, iki, baslik: Baslik = 'p', id, children, className = '', ...blok }) {
  return (
    <Blok className={`mo-kart ${className}`} {...blok}>
      <Baslik className="mo-kart-ilk" id={id}>{ilk}</Baslik>
      <i className="mo-kart-cizgi" />
      {iki && <p className="mo-kart-iki">{iki}</p>}
      {children}
    </Blok>
  );
}
