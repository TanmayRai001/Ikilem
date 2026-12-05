import { memo, useEffect, useRef } from 'react';
import styles from './explorer.module.css';

interface Mote {
  x: number; // -1..1 across the floor
  z: number; // 0 (near) .. 1 (far)
  y: number; // height above the floor, 0..1
  r: number;
  a: number;
  drift: number;
}

const COUNT = 320;

/**
 * A field of dust on a receding plane (after reference 03). Canvas 2D,
 * decorative only: pointer-events none, paused when hidden or off-screen,
 * static under reduced motion.
 */
export const ParticleField = memo(function ParticleField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const motes: Mote[] = Array.from({ length: COUNT }, () => ({
      x: rand() * 2.4 - 1.2,
      z: rand(),
      y: Math.pow(rand(), 3) * 0.6,
      r: 0.5 + rand() * 1.6,
      a: 0.15 + rand() * 0.45,
      drift: 0.004 + rand() * 0.01,
    }));

    const resize = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (dt: number) => {
      ctx.clearRect(0, 0, w, h);
      const horizon = h * 0.16;
      const cx = w / 2;
      for (const m of motes) {
        if (!reduced) {
          m.z -= m.drift * dt;
          if (m.z < 0) m.z += 1;
        }
        const s = 1 / (0.35 + m.z * 3.2); // perspective scale
        const px = cx + m.x * w * 0.9 * s;
        const py = horizon + (h - horizon) * s * 0.42 - m.y * h * s * 0.5;
        if (px < -4 || px > w + 4 || py > h + 4) continue;
        const fade = Math.min(1, m.z * 6) * Math.min(1, (1 - m.z) * 3);
        ctx.globalAlpha = m.a * fade;
        ctx.fillStyle = '#e8e1d4';
        ctx.beginPath();
        ctx.arc(px, py, m.r * s * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      draw(dt);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (raf || reduced || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    resize();
    draw(0);
    const ro = new ResizeObserver(() => {
      resize();
      draw(0);
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVis);
    start();
    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={ref} className={styles.particles} aria-hidden="true" />;
});
