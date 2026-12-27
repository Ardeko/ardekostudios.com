/**
 * Yapışkan bölüm: sahne yerinde durur, içerik `yol` kadar kaydırmayla ilerler (ekran boyunun yüzdesi).
 * `ortulur` olan, üstüne gelen perde kapanana dek yerinden oynamaz.
 */
export default function Bolum({ id, yol, ortulur = false, children, ...kalan }) {
  return (
    <section id={id} className={`mo-bolum${ortulur ? ' mo-ortulur' : ''}`} data-yer={id} data-yol={yol} style={{ '--yol': yol }} tabIndex={-1} {...kalan}>
      {children}
    </section>
  );
}
