import { useEffect, useRef } from 'react';
import { useDuzen } from './baglam';

/** Apartman boyunca köşede duran mavi kapı numarası. Aynı bilgi metinde var, ekran okuyucuya söylenmez. */
export default function Emaye() {
  const { emaye } = useDuzen();
  const kap = useRef(null);
  useEffect(() => emaye.bagla(kap.current), [emaye]);
  return (
    <div className="mo-emaye" ref={kap} aria-hidden="true">
      <div className="mo-emaye-levha">
        <b>17</b>
        <i className="mo-vida" />
        <i className="mo-vida" />
        <i className="mo-pas" />
        <i className="mo-parlama"><i /></i>
      </div>
    </div>
  );
}
