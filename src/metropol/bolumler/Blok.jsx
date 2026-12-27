/** Kurgudaki bir yazı: bağlı olduğu bölümün a-b aralığında, `sart`ı da tutuyorsa açılır. Açıp kapayan kurgu.js. */
export default function Blok({ bolum, a, b, sart = bolum, as: Et = 'div', className = '', ...kalan }) {
  return <Et className={`mo-blok ${className}`} data-blok={bolum} data-sart={sart} data-a={a} data-b={b} {...kalan} />;
}
