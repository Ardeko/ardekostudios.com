import { memo } from 'react';
import { KOK } from './arac';

const DAR = '(max-aspect-ratio: 9/10)'; // sahil modülü de dikey kesite burada geçer
const SAHIL = ['acik', 'karanlik', 'simsek', 'alcak', 'alcak-simsek'];

/** Adres data-* içinde bekler; sahne yaklaşınca gorselYukle indirir. */
function Gorsel({ ad, dar, ...kalan }) {
  return (
    <picture {...kalan}>
      {dar && <source media={DAR} data-srcset={`${KOK}${dar}.webp`} />}
      <img data-src={`${KOK}${ad}.webp`} alt="" decoding="async" />
    </picture>
  );
}

/** Sayfanın arkasındaki sabit sahneler. Her birinin tuvali ve onun yerine geçebilen görselleri var. */
function Sahne() {
  return (
    <div className="mo-sahne" aria-hidden="true">
      <div className="mo-kat" data-kat="sahil">
        <div className="mo-yedek">
          {SAHIL.map((ad) => <Gorsel key={ad} ad={`sahil/g-${ad}`} dar={`sahil/m-${ad}`} data-ad={ad} />)}
        </div>
        <canvas data-sahne="sahil" />
      </div>

      <div className="mo-kat" data-kat="bina">
        <div className="mo-yedek">
          <div className="mo-levha" data-levha="sahanlik">
            <Gorsel ad="sahanlik-karanlik" dar="sahanlik-dikey-karanlik" />
            <Gorsel ad="sahanlik-simsek" dar="sahanlik-dikey-simsek" data-ad="simsek" />
            <i className="mo-lamba"><i /></i>
          </div>
          <div className="mo-levha" data-levha="merdiven"><Gorsel ad="merdiven" /></div>
          <div className="mo-levha" data-levha="kapi"><Gorsel ad="kapi-17" /></div>
        </div>
        <canvas data-sahne="bina" />
      </div>

      <div className="mo-karartma" />
    </div>
  );
}

export default memo(Sahne);
