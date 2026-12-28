import { useEffect, useRef } from 'react';

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error(src));
  img.src = src;
});

/**
 * Oyun kartlarındaki canvas sahneleri için ortak döngü.
 *
 * - Görseller kart ekrana 600px yaklaşınca iner (mobil bellek bütçesi).
 * - Kart görünmezken ve sekme arkadayken kare çizilmez; saat de durur,
 *   sahne kaldığı yerden sürer.
 * - prefers-reduced-motion: tek kare, `still` saniyesinde.
 *
 * `scene` modül düzeyinde sabit olmalı:
 *   { sources: { ad: url }, still: saniye, draw(ctx, { w, h, t, images }) }
 * `w`/`h` CSS pikseli, `t` saniye. draw saf olmalı: aynı t, aynı kare.
 */
export function useSceneCanvas(scene) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return undefined;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let images = null;
    let loading = false;
    let disposed = false;
    let visible = false;
    let frame = 0;
    let last = 0;
    let t = 0;
    let w = 0;
    let h = 0;

    const paint = () => {
      if (!images || !w || !h) return;
      const dpr = canvas.width / w;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      scene.draw(ctx, { w, h, t: motion.matches ? scene.still : t, images });
    };
    const tick = (now) => {
      // Uzun duraklamadan sonra sahne ileri sıçramasın. rAF damgası, `last`
      // alınmadan önceki karenin başına ait olabilir: saat eksiye de düşmesin.
      t += Math.min(Math.max(now - last, 0) / 1000, 0.05);
      last = now;
      paint();
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (!images || disposed) return;
      paint();
      if (visible && !document.hidden && !motion.matches) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const load = async () => {
      if (loading) return;
      loading = true;
      try {
        const entries = await Promise.all(
          Object.entries(scene.sources).map(async ([key, src]) => [key, await loadImage(src)]),
        );
        if (disposed) return;
        images = Object.fromEntries(entries);
        sync();
      } catch {
        // Kabın kendi zemini görünür kalır; bir sonraki yaklaşmada yeniden dener.
        loading = false;
      }
    };

    const resize = new ResizeObserver(() => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      paint();
    });
    resize.observe(canvas);
    const near = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) load(); }, { rootMargin: '600px 0px' });
    near.observe(canvas);
    const inView = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    inView.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      near.disconnect();
      inView.disconnect();
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
    };
  }, [scene]);

  return ref;
}
