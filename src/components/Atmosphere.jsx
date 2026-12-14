import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

// Screen-space projection of flakes at different depths. No per-frame React updates.
export default function Atmosphere({ snow = false }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) return;
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let visible = false, frame = 0, last = 0;
    let width, height, flakes;
    function resize() {
      width = canvas.width = canvas.clientWidth;
      height = canvas.height = canvas.clientHeight;
      const count = Math.min(snow ? 165 : 92, Math.round(width * height / 7200));
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width, y: Math.random() * height,
        z: Math.random() ** 2 * 1.5 + 0.4, phase: Math.random() * 6.28,
      }));
    }
    function draw(time) {
      frame = requestAnimationFrame(draw);
      if (time - last < 33) return;
      const step = Math.min(time - last, 60) / 1000;
      last = time;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = snow ? '#dceeff' : '#c3b7ff';
      for (const f of flakes) {
        const wind = Math.sin(f.phase + time * 0.0007);
        f.x = (f.x + width + (wind * 9 - 3) * step * f.z) % width;
        f.y = (f.y + height + (snow ? 32 : -8) * step * f.z) % height;
        ctx.globalAlpha = (0.31 + 0.19 * wind) * f.z;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden) frame = requestAnimationFrame(draw);
    }
    const bounds = new ResizeObserver(resize);
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    resize();
    bounds.observe(canvas);
    viewport.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(frame);
      bounds.disconnect();
      viewport.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [reduce, snow]);
  return <canvas aria-hidden="true" className="atmosphere" ref={ref} />;
}
