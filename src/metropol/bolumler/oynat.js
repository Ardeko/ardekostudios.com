import { KOK } from './arac';

const istemez = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;

/** Klip yalnız görünürken iner ve oynar. Hareket istemeyen ya da veri tasarrufu yapan poster görür. */
export function oynat(video, oynasin) {
  if (!oynasin) {
    if (!video.paused) video.pause();
    return;
  }
  if (istemez()) return;
  if (!video.src) video.src = KOK + video.dataset.klip;
  if (video.paused) video.play().catch(() => {});
}
