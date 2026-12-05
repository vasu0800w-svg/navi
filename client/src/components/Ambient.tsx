import { memo, useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  depth: number;
  trail: boolean;
  history: Array<[number, number]>;
}

function particleCount(width: number, height: number): number {
  const area = width * height;
  if (area < 520000) return Math.round(Math.min(150, Math.max(100, area / 3200)));
  return Math.round(Math.min(240, Math.max(180, area / 4600)));
}

function createParticle(width: number, height: number, trail: boolean): Particle {
  const depth = Math.random();
  const speed = 0.07 + depth * 0.26;
  const angle = Math.random() * Math.PI * 2;
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed * 0.72,
    radius: trail ? 1.1 + Math.random() * 0.8 : 0.35 + Math.random() * 1.35,
    alpha: 0.16 + Math.random() * 0.55,
    depth,
    trail,
    history: [],
  };
}

function createField(width: number, height: number): Particle[] {
  const count = particleCount(width, height);
  const trails = Math.min(16, Math.round(count * 0.07));
  return Array.from({ length: count }, (_, index) => createParticle(width, height, index < trails));
}

export const Ambient = memo(function Ambient() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return;

    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(pointer: fine)");
    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let frame = 0;
    let last = performance.now();
    let running = true;
    const pointer = { x: 0.5, y: 0.42 };
    const target = { x: 0.5, y: 0.42 };

    function resize() {
      const nextWidth = parent.clientWidth;
      const nextHeight = parent.clientHeight;
      if (nextWidth < 1 || nextHeight < 1) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(nextWidth * dpr);
      canvas.height = Math.floor(nextHeight * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!particles.length) {
        particles = createField(nextWidth, nextHeight);
      } else if (width > 0 && height > 0) {
        const scaleX = nextWidth / width;
        const scaleY = nextHeight / height;
        for (const item of particles) {
          item.x *= scaleX;
          item.y *= scaleY;
        }
        const wanted = particleCount(nextWidth, nextHeight);
        while (particles.length < wanted) particles.push(createParticle(nextWidth, nextHeight, false));
        if (particles.length > wanted) particles.length = wanted;
      }
      width = nextWidth;
      height = nextHeight;
      if (reduceQuery.matches) render(0);
    }

    function glow(x: number, y: number, radius: number, color: string, alpha: number) {
      const paint = context.createRadialGradient(x, y, 0, x, y, radius);
      paint.addColorStop(0, `rgba(${color}, ${alpha})`);
      paint.addColorStop(1, `rgba(${color}, 0)`);
      context.fillStyle = paint;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }

    function drawAtmosphere(time: number) {
      context.fillStyle = "#07090c";
      context.fillRect(0, 0, width, height);

      const swayX = (pointer.x - 0.5) * 36;
      const swayY = (pointer.y - 0.5) * 24;
      glow(width * 0.18 + Math.sin(time * 0.00011) * 40 + swayX, height * 0.2 + swayY, width * 0.38, "46, 196, 186", 0.16);
      glow(width * 0.82 + Math.cos(time * 0.00009) * 50 - swayX, height * 0.72 - swayY * 0.6, width * 0.34, "62, 224, 210", 0.1);
      glow(width * 0.5 + Math.sin(time * 0.00007) * 80, height * 0.48, width * 0.28, "126, 243, 234", 0.06);

      const waves = [
        { base: 0.24, amp: 48, freq: 0.0031, speed: 0.00016, color: "62, 224, 210", alpha: 0.055 },
        { base: 0.56, amp: 72, freq: 0.0021, speed: 0.00011, color: "32, 150, 148", alpha: 0.07 },
        { base: 0.8, amp: 34, freq: 0.0038, speed: 0.00019, color: "126, 243, 234", alpha: 0.045 },
      ];
      for (const wave of waves) {
        context.beginPath();
        for (let x = -20; x <= width + 20; x += 24) {
          const y =
            height * wave.base +
            Math.sin(x * wave.freq + time * wave.speed) * wave.amp +
            Math.sin(x * wave.freq * 0.47 - time * wave.speed * 1.7) * wave.amp * 0.38 +
            swayY * 0.25;
          if (x === -20) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.lineWidth = Math.max(48, width * 0.06);
        context.strokeStyle = `rgba(${wave.color}, ${wave.alpha})`;
        context.stroke();
        context.lineWidth = 1.15;
        context.setLineDash([1.5, 16]);
        context.lineDashOffset = -time * 0.018;
        context.strokeStyle = `rgba(${wave.color}, ${wave.alpha + 0.12})`;
        context.stroke();
        context.setLineDash([]);
      }
    }

    function step(dt: number) {
      const scale = dt / 16.67;
      pointer.x += (target.x - pointer.x) * 0.045;
      pointer.y += (target.y - pointer.y) * 0.045;
      for (const item of particles) {
        const previousX = item.x;
        const previousY = item.y;
        item.x += item.vx * scale;
        item.y += item.vy * scale;
        const wrapped = item.x < 0 || item.x > width || item.y < 0 || item.y > height;
        if (item.x < 0) item.x += width;
        else if (item.x > width) item.x -= width;
        if (item.y < 0) item.y += height;
        else if (item.y > height) item.y -= height;
        if (wrapped) item.history = [];
        else if (item.trail && (Math.abs(item.x - previousX) > 40 || Math.abs(item.y - previousY) > 40)) item.history = [];
        if (item.trail) {
          item.history.push([item.x, item.y]);
          if (item.history.length > 14) item.history.shift();
        }
      }
    }

    function drawField() {
      const reach = Math.min(128, Math.max(76, Math.min(width, height) * 0.16));
      const shiftX = (pointer.x - 0.5) * 26;
      const shiftY = (pointer.y - 0.5) * 16;
      const cell = reach;
      const cols = Math.max(1, Math.ceil(width / cell));
      const rows = Math.max(1, Math.ceil(height / cell));
      const buckets = new Map<number, number[]>();
      particles.forEach((item, index) => {
        const cx = Math.min(cols - 1, Math.max(0, Math.floor(item.x / cell)));
        const cy = Math.min(rows - 1, Math.max(0, Math.floor(item.y / cell)));
        const key = cx + cy * cols;
        const list = buckets.get(key);
        if (list) list.push(index);
        else buckets.set(key, [index]);
      });
      let links = 0;
      context.lineWidth = 1;
      for (const [key, list] of buckets) {
        if (links >= 380) break;
        const cx = key % cols;
        const cy = Math.floor(key / cols);
        const near: number[][] = [];
        for (let oy = -1; oy <= 1; oy += 1) {
          for (let ox = -1; ox <= 1; ox += 1) {
            const nx = cx + ox;
            const ny = cy + oy;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
            const bucket = buckets.get(nx + ny * cols);
            if (bucket) near.push(bucket);
          }
        }
        for (const i of list) {
          if (links >= 380) break;
          const left = particles[i];
          let made = 0;
          for (const bucket of near) {
            if (made >= 2 || links >= 380) break;
            for (const j of bucket) {
              if (j <= i || made >= 2 || links >= 380) continue;
              const right = particles[j];
              const dx = left.x - right.x;
              const dy = left.y - right.y;
              if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
              const distance = Math.hypot(dx, dy);
              if (distance > reach) continue;
              const fade = (1 - distance / reach) * 0.28 * Math.min(left.alpha, right.alpha);
              context.strokeStyle = `rgba(110, 230, 220, ${fade})`;
              context.beginPath();
              context.moveTo(left.x + shiftX * left.depth, left.y + shiftY * left.depth);
              context.lineTo(right.x + shiftX * right.depth, right.y + shiftY * right.depth);
              context.stroke();
              made += 1;
              links += 1;
            }
          }
        }
      }

      for (const item of particles) {
        const x = item.x + shiftX * item.depth;
        const y = item.y + shiftY * item.depth;
        if (item.trail && item.history.length > 1) {
          context.beginPath();
          item.history.forEach(([hx, hy], index) => {
            const px = hx + shiftX * item.depth;
            const py = hy + shiftY * item.depth;
            if (index === 0) context.moveTo(px, py);
            else context.lineTo(px, py);
          });
          context.strokeStyle = `rgba(126, 243, 234, ${item.alpha * 0.35})`;
          context.stroke();
        }
        context.beginPath();
        context.fillStyle = `rgba(214, 255, 250, ${item.alpha})`;
        context.arc(x, y, item.radius, 0, Math.PI * 2);
        context.fill();
      }
    }

    function render(time: number) {
      if (!width || !height) return;
      drawAtmosphere(time);
      drawField();
    }

    function loop(now: number) {
      if (!running) return;
      const dt = Math.min(32, now - last);
      last = now;
      step(dt);
      render(now);
      frame = window.requestAnimationFrame(loop);
    }

    function start() {
      if (frame || !running || document.hidden || reduceQuery.matches) return;
      last = performance.now();
      frame = window.requestAnimationFrame(loop);
    }

    function stop() {
      if (!frame) return;
      window.cancelAnimationFrame(frame);
      frame = 0;
    }

    function onVisibility() {
      if (document.hidden || reduceQuery.matches) stop();
      else start();
    }

    function onPointer(event: PointerEvent) {
      if (!finePointer.matches) return;
      target.x = event.clientX / Math.max(1, width);
      target.y = event.clientY / Math.max(1, height);
    }

    function onMotionChange() {
      if (reduceQuery.matches) {
        stop();
        render(0);
        return;
      }
      start();
    }

    resize();
    if (reduceQuery.matches) render(0);
    else start();

    const observer = new ResizeObserver(resize);
    observer.observe(parent);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointermove", onPointer, { passive: true });
    reduceQuery.addEventListener("change", onMotionChange);

    return () => {
      running = false;
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      reduceQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
});
