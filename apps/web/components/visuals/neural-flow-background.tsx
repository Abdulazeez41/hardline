"use client";

import { useEffect, useRef } from "react";

interface FlowNode {
  x: number;
  y: number;
  radius: number;
  phase: number;
  speed: number;
  depth: number;
}

interface LightningArc {
  x: number;
  y: number;
  length: number;
  angle: number;
  phase: number;
  speed: number;
  width: number;
}

export function NeuralFlowBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let width = 0;
    let height = 0;
    let animationFrame = 0;
    let pointerX = 0.5;
    let pointerY = 0.45;

    const nodes: FlowNode[] = Array.from({ length: 46 }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: 0.7 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      speed: 0.15 + Math.random() * 0.35,
      depth: 0.35 + Math.random() * 0.9,
    }));

    const arcs: LightningArc[] = Array.from({ length: 7 }, (_, index) => ({
      x: Math.random(),
      y: Math.random(),
      length: 0.18 + Math.random() * 0.28,
      angle: -0.7 + index * 0.24 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
      speed: 0.07 + Math.random() * 0.1,
      width: 0.7 + Math.random() * 1.1,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * ratio);
      canvas.height = Math.floor(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = (timeMs: number) => {
      const time = timeMs / 1000;
      context.clearRect(0, 0, width, height);

      const driftX = (pointerX - 0.5) * 36;
      const driftY = (pointerY - 0.5) * 24;

      // Slow, soft data atmosphere.
      const atmosphere = context.createRadialGradient(
        width * (0.25 + pointerX * 0.08),
        height * (0.22 + pointerY * 0.08),
        0,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.8
      );
      atmosphere.addColorStop(0, "rgba(255, 122, 89, 0.12)");
      atmosphere.addColorStop(0.45, "rgba(240, 164, 127, 0.04)");
      atmosphere.addColorStop(1, "rgba(18, 12, 10, 0)");
      context.fillStyle = atmosphere;
      context.fillRect(0, 0, width, height);

      // Blurry lightning-like data flow.
      context.save();
      context.globalCompositeOperation = "lighter";
      for (const arc of arcs) {
        const progress = time * arc.speed + arc.phase;
        const originX = (arc.x + Math.sin(progress * 0.7) * 0.06) * width + driftX * 0.35;
        const originY = (arc.y + Math.cos(progress * 0.5) * 0.05) * height + driftY * 0.35;
        const length = arc.length * Math.max(width, height);
        const angle = arc.angle + Math.sin(progress) * 0.18;
        const segments = 12;

        context.beginPath();
        for (let i = 0; i <= segments; i += 1) {
          const t = i / segments;
          const jitter =
            Math.sin(progress * 2.2 + t * 10) *
            Math.sin(t * Math.PI) *
            18 *
            (0.45 + arc.width * 0.35);
          const px = originX + Math.cos(angle) * length * t - Math.sin(angle) * jitter;
          const py = originY + Math.sin(angle) * length * t + Math.cos(angle) * jitter;
          if (i === 0) context.moveTo(px, py);
          else context.lineTo(px, py);
        }

        context.strokeStyle = `rgba(255, 143, 101, ${0.07 + 0.04 * Math.sin(progress * 1.7)})`;
        context.lineWidth = arc.width * 4.5;
        context.shadowColor = "rgba(255, 122, 89, 0.45)";
        context.shadowBlur = 26;
        context.stroke();

        context.strokeStyle = `rgba(255, 220, 196, ${0.11 + 0.04 * Math.sin(progress * 1.3)})`;
        context.lineWidth = arc.width;
        context.shadowBlur = 10;
        context.stroke();
      }
      context.restore();

      // Connected data nodes.
      const points = nodes.map((node) => {
        const wave = time * node.speed + node.phase;
        return {
          x:
            (node.x + Math.sin(wave) * 0.018) * width +
            driftX * node.depth * 0.55,
          y:
            (node.y + Math.cos(wave * 0.8) * 0.016) * height +
            driftY * node.depth * 0.55,
          radius: node.radius,
          alpha: 0.25 + 0.25 * Math.sin(wave * 1.4),
        };
      });

      context.save();
      context.globalCompositeOperation = "lighter";
      const linkDistance = Math.min(width, height) * 0.24;
      for (let i = 0; i < points.length; i += 1) {
        const a = points[i];
        if (!a) continue;
        for (let j = i + 1; j < points.length; j += 1) {
          const b = points[j];
          if (!b) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distance = Math.hypot(dx, dy);
          if (distance > linkDistance) continue;

          const alpha = (1 - distance / linkDistance) * 0.1;
          context.beginPath();
          context.moveTo(a.x, a.y);
          context.lineTo(b.x, b.y);
          context.strokeStyle = `rgba(255, 176, 140, ${alpha})`;
          context.lineWidth = 0.7;
          context.stroke();
        }
      }

      for (const point of points) {
        const glow = context.createRadialGradient(
          point.x,
          point.y,
          0,
          point.x,
          point.y,
          point.radius * 8
        );
        glow.addColorStop(0, `rgba(255, 205, 176, ${Math.max(0.12, point.alpha)})`);
        glow.addColorStop(0.35, "rgba(255, 122, 89, 0.12)");
        glow.addColorStop(1, "rgba(255, 122, 89, 0)");
        context.fillStyle = glow;
        context.beginPath();
        context.arc(point.x, point.y, point.radius * 8, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    };

    const loop = (timeMs: number) => {
      draw(timeMs);
      animationFrame = window.requestAnimationFrame(loop);
    };

    const handlePointerMove = (event: PointerEvent) => {
      pointerX = Math.min(1, Math.max(0, event.clientX / Math.max(1, window.innerWidth)));
      pointerY = Math.min(1, Math.max(0, event.clientY / Math.max(1, window.innerHeight)));
    };

    resize();
    if (reducedMotion) {
      draw(0);
    } else {
      animationFrame = window.requestAnimationFrame(loop);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("pointermove", handlePointerMove);
      observer.disconnect();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(255,122,89,0.10),transparent_30%),radial-gradient(circle_at_85%_0%,rgba(240,164,127,0.08),transparent_26%)]" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full opacity-80" />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(18,12,10,0.18),rgba(18,12,10,0.72))]" />
    </div>
  );
}
