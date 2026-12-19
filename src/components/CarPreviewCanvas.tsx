import { useEffect, useRef } from 'react';
import { drawTopDownCar } from '../game/carRenderer';
import { CarBodyType, CarCustomization } from '../game/types';

interface CarPreviewCanvasProps {
  bodyType: CarBodyType;
  custom: CarCustomization;
  width?: number;
  height?: number;
  animateSpin?: boolean;
  showNitro?: boolean;
  isNight?: boolean;
  scale?: number;
}

export function CarPreviewCanvas({
  bodyType,
  custom,
  width = 240,
  height = 140,
  animateSpin = true,
  showNitro = false,
  isNight = true,
  scale = 2.4,
}: CarPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;

    const renderFrame = () => {
      t += 0.02;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Subtle showroom spotlight floor ring
      const cx = width * 0.5;
      const cy = height * 0.52;
      const rad = ctx.createRadialGradient(cx, cy, 10, cx, cy, width * 0.45);
      rad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
      rad.addColorStop(0.65, 'rgba(56, 189, 248, 0.06)');
      rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, width, height);

      const angle = animateSpin ? Math.sin(t * 0.5) * 0.14 - 0.1 : -0.18;
      drawTopDownCar(ctx, {
        x: cx,
        y: cy,
        angle,
        steerAngle: animateSpin ? Math.sin(t * 0.8) * 0.18 : 0.12,
        wheelSpin: t * 14,
        bodyType,
        custom,
        braking: false,
        nitroActive: showNitro,
        isNight,
        scale,
      });

      ctx.restore();
      if (animateSpin || showNitro) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [bodyType, custom, width, height, animateSpin, showNitro, isNight, scale]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className="block mx-auto pointer-events-none"
    />
  );
}
