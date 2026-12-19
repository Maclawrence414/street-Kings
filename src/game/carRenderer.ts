import { CarBodyType, CarCustomization } from './types';

export interface CarRenderParams {
  x: number;
  y: number;
  angle: number;
  steerAngle: number;
  wheelSpin: number;
  bodyType: CarBodyType;
  custom: CarCustomization;
  braking: boolean;
  nitroActive: boolean;
  isNight: boolean;
  scale?: number;
  hitFlash?: number;
  eliminated?: boolean;
}

const HEADLIGHT_MAP: Record<string, { beam: string; core: string }> = {
  white: { beam: 'rgba(241, 245, 249, 0.24)', core: '#ffffff' },
  amber: { beam: 'rgba(251, 191, 36, 0.25)', core: '#fde047' },
  ice: { beam: 'rgba(56, 189, 248, 0.26)', core: '#7dd3fc' },
  crimson: { beam: 'rgba(244, 63, 94, 0.24)', core: '#fb7185' },
  gold: { beam: 'rgba(250, 204, 21, 0.26)', core: '#fef08a' },
};

const EXHAUST_MAP: Record<string, { outer: string; inner: string }> = {
  orange: { outer: '#f97316', inner: '#fef08a' },
  blue: { outer: '#3b82f6', inner: '#e0f2fe' },
  violet: { outer: '#a855f7', inner: '#f5d0fe' },
  emerald: { outer: '#10b981', inner: '#d1fae5' },
  gold: { outer: '#eab308', inner: '#fef9c3' },
};

function drawWheel(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  steer: number,
  spin: number,
  rimStyle: CarCustomization['rimStyle'],
  rimColor: string
) {
  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(steer);

  // Rubber tire
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-7, -3.6, 14, 7.2, 2);
  ctx.fill();

  // Tire tread motion indicator
  ctx.strokeStyle = 'rgba(148,163,184,0.28)';
  ctx.lineWidth = 1;
  const treadOffset = ((spin % 6) + 6) % 6 - 3;
  ctx.beginPath();
  ctx.moveTo(treadOffset, -3.2);
  ctx.lineTo(treadOffset, 3.2);
  ctx.stroke();

  // Rim outer edge glimpse on top-down tire edge
  ctx.fillStyle = rimColor;
  if (rimStyle === 'turbofan') {
    ctx.fillRect(-4, -3.8, 8, 1.2);
    ctx.fillRect(-4, 2.6, 8, 1.2);
  } else if (rimStyle === 'deepDish') {
    ctx.fillRect(-5, -3.7, 10, 1.3);
    ctx.fillRect(-5, 2.4, 10, 1.3);
  } else {
    ctx.fillRect(-3, -3.6, 6, 1.0);
    ctx.fillRect(-3, 2.6, 6, 1.0);
  }

  ctx.restore();
}

function drawBodyPath(ctx: CanvasRenderingContext2D, bodyType: CarBodyType, L: number, W: number) {
  const hl = L / 2;
  const hw = W / 2;

  ctx.beginPath();
  switch (bodyType) {
    case 'hyperwedge': {
      ctx.moveTo(hl, -hw * 0.48);
      ctx.lineTo(hl * 0.45, -hw * 0.96);
      ctx.lineTo(-hl * 0.25, -hw * 1.02);
      ctx.lineTo(-hl * 0.92, -hw * 0.92);
      ctx.lineTo(-hl, -hw * 0.65);
      ctx.lineTo(-hl, hw * 0.65);
      ctx.lineTo(-hl * 0.92, hw * 0.92);
      ctx.lineTo(-hl * 0.25, hw * 1.02);
      ctx.lineTo(hl * 0.45, hw * 0.96);
      ctx.lineTo(hl, hw * 0.48);
      ctx.closePath();
      break;
    }
    case 'prototype': {
      ctx.moveTo(hl * 1.04, -hw * 0.35);
      ctx.quadraticCurveTo(hl * 0.72, -hw * 1.04, hl * 0.2, -hw * 0.98);
      ctx.lineTo(-hl * 0.4, -hw * 0.94);
      ctx.quadraticCurveTo(-hl * 0.9, -hw * 1.05, -hl, -hw * 0.75);
      ctx.lineTo(-hl, hw * 0.75);
      ctx.quadraticCurveTo(-hl * 0.9, hw * 1.05, -hl * 0.4, hw * 0.94);
      ctx.lineTo(hl * 0.2, hw * 0.98);
      ctx.quadraticCurveTo(hl * 0.72, hw * 1.04, hl * 1.04, hw * 0.35);
      ctx.closePath();
      break;
    }
    case 'muscle': {
      ctx.moveTo(hl * 0.98, -hw * 0.78);
      ctx.lineTo(hl * 0.85, -hw * 0.96);
      ctx.lineTo(-hl * 0.9, -hw * 0.98);
      ctx.lineTo(-hl, -hw * 0.82);
      ctx.lineTo(-hl, hw * 0.82);
      ctx.lineTo(-hl * 0.9, hw * 0.98);
      ctx.lineTo(hl * 0.85, hw * 0.96);
      ctx.lineTo(hl * 0.98, hw * 0.78);
      ctx.closePath();
      break;
    }
    case 'speedster': {
      ctx.moveTo(hl, -hw * 0.56);
      ctx.quadraticCurveTo(hl * 0.65, -hw * 1.06, 0, -hw * 1.02);
      ctx.quadraticCurveTo(-hl * 0.85, -hw * 1.02, -hl, -hw * 0.64);
      ctx.lineTo(-hl, hw * 0.64);
      ctx.quadraticCurveTo(-hl * 0.85, hw * 1.02, 0, hw * 1.02);
      ctx.quadraticCurveTo(hl * 0.65, hw * 1.06, hl, hw * 0.56);
      ctx.closePath();
      break;
    }
    case 'midengine': {
      ctx.moveTo(hl, -hw * 0.55);
      ctx.quadraticCurveTo(hl * 0.7, -hw * 0.98, hl * 0.15, -hw * 0.96);
      ctx.lineTo(-hl * 0.55, -hw);
      ctx.quadraticCurveTo(-hl * 0.95, -hw * 0.94, -hl, -hw * 0.68);
      ctx.lineTo(-hl, hw * 0.68);
      ctx.quadraticCurveTo(-hl * 0.95, hw * 0.94, -hl * 0.55, hw);
      ctx.lineTo(hl * 0.15, hw * 0.96);
      ctx.quadraticCurveTo(hl * 0.7, hw * 0.98, hl, hw * 0.55);
      ctx.closePath();
      break;
    }
    default: {
      // coupe / gt / trackgt
      ctx.moveTo(hl, -hw * 0.65);
      ctx.quadraticCurveTo(hl * 0.75, -hw * 0.96, hl * 0.1, -hw * 0.95);
      ctx.lineTo(-hl * 0.85, -hw * 0.94);
      ctx.quadraticCurveTo(-hl, -hw * 0.88, -hl, -hw * 0.68);
      ctx.lineTo(-hl, hw * 0.68);
      ctx.quadraticCurveTo(-hl, hw * 0.88, -hl * 0.85, hw * 0.94);
      ctx.lineTo(hl * 0.1, hw * 0.95);
      ctx.quadraticCurveTo(hl * 0.75, hw * 0.96, hl, hw * 0.65);
      ctx.closePath();
      break;
    }
  }
}

export function drawTopDownCar(ctx: CanvasRenderingContext2D, p: CarRenderParams): void {
  const scale = p.scale ?? 1;
  const L = 54; // along +X (nose at +L/2, tail at -L/2)
  const W = p.bodyType === 'hyperwedge' || p.bodyType === 'prototype' || p.bodyType === 'speedster' ? 28 : 25;
  const hl = L / 2;
  const hw = W / 2;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  if (scale !== 1) ctx.scale(scale, scale);
  if (p.eliminated) ctx.globalAlpha = 0.42;

  // Headlight beams (drawn under the car nose)
  const hlTheme = HEADLIGHT_MAP[p.custom.headlightColor] ?? HEADLIGHT_MAP.white;
  if (p.isNight || p.nitroActive) {
    const beamLen = p.isNight ? 135 : 75;
    const grad = ctx.createLinearGradient(hl, 0, hl + beamLen, 0);
    grad.addColorStop(0, hlTheme.beam);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(hl - 2, -hw * 0.72);
    ctx.lineTo(hl + beamLen, -hw * 2.5);
    ctx.lineTo(hl + beamLen, hw * 2.5);
    ctx.lineTo(hl - 2, hw * 0.72);
    ctx.closePath();
    ctx.fill();
  }

  // Ground drop shadow
  ctx.save();
  ctx.translate(3, 5);
  drawBodyPath(ctx, p.bodyType, L + 2, W + 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.fill();
  ctx.restore();

  // Four wheels (front steered)
  drawWheel(ctx, hl * 0.56, -hw * 0.94, p.steerAngle, p.wheelSpin, p.custom.rimStyle, p.custom.rimColor);
  drawWheel(ctx, hl * 0.56, hw * 0.94, p.steerAngle, p.wheelSpin, p.custom.rimStyle, p.custom.rimColor);
  drawWheel(ctx, -hl * 0.58, -hw * 0.96, 0, p.wheelSpin, p.custom.rimStyle, p.custom.rimColor);
  drawWheel(ctx, -hl * 0.58, hw * 0.96, 0, p.wheelSpin, p.custom.rimStyle, p.custom.rimColor);

  // Exhaust / Nitro flames behind tail
  if (p.nitroActive) {
    const flameColors = EXHAUST_MAP[p.custom.exhaustColor] ?? EXHAUST_MAP.orange;
    const flicker = 14 + Math.sin(p.wheelSpin * 2.7) * 5;
    for (const ey of [-hw * 0.42, hw * 0.42]) {
      ctx.fillStyle = flameColors.outer;
      ctx.beginPath();
      ctx.moveTo(-hl, ey - 3.6);
      ctx.lineTo(-hl - flicker - 8, ey);
      ctx.lineTo(-hl, ey + 3.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = flameColors.inner;
      ctx.beginPath();
      ctx.moveTo(-hl, ey - 1.8);
      ctx.lineTo(-hl - flicker * 0.65, ey);
      ctx.lineTo(-hl, ey + 1.8);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Carbon front splitter & rear diffuser for track/hyper cars
  if (p.bodyType === 'trackgt' || p.bodyType === 'hyperwedge' || p.bodyType === 'prototype') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(hl - 5, -hw * 0.88, 7.5, W * 0.88, 2);
    ctx.fill();
  }

  // Car main body fill (metallic gradient vs matte/gloss)
  ctx.save();
  drawBodyPath(ctx, p.bodyType, L, W);
  if (p.custom.metallic) {
    const bodyGrad = ctx.createLinearGradient(0, -hw, 0, hw);
    bodyGrad.addColorStop(0, p.custom.paintColor);
    bodyGrad.addColorStop(0.32, '#ffffff44');
    bodyGrad.addColorStop(0.5, p.custom.paintColor);
    bodyGrad.addColorStop(0.82, '#00000040');
    bodyGrad.addColorStop(1, p.custom.paintColor);
    ctx.fillStyle = p.custom.paintColor;
    ctx.fill();
    ctx.fillStyle = bodyGrad;
    ctx.fill();
  } else {
    ctx.fillStyle = p.custom.paintColor;
    ctx.fill();
  }

  // Clip interior features (stripes, decals) inside body silhouette
  ctx.clip();

  // Racing stripes
  ctx.fillStyle = p.custom.stripeColor;
  if (p.custom.stripeStyle === 'dual') {
    ctx.fillRect(-hl, -4.5, L, 3.2);
    ctx.fillRect(-hl, 1.3, L, 3.2);
  } else if (p.custom.stripeStyle === 'center') {
    ctx.fillRect(-hl, -3.5, L, 7);
  } else if (p.custom.stripeStyle === 'side') {
    ctx.fillRect(-hl, -hw, L, 3);
    ctx.fillRect(-hl, hw - 3, L, 3);
  } else if (p.custom.stripeStyle === 'chevron') {
    ctx.beginPath();
    ctx.moveTo(hl * 0.85, 0);
    ctx.lineTo(hl * 0.25, -hw);
    ctx.lineTo(hl * 0.05, -hw);
    ctx.lineTo(hl * 0.58, 0);
    ctx.lineTo(hl * 0.05, hw);
    ctx.lineTo(hl * 0.25, hw);
    ctx.closePath();
    ctx.fill();
  }

  // Hood decals
  if (p.custom.decalStyle === 'number01') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(hl * 0.45, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 6.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('01', hl * 0.45, 0.5);
  } else if (p.custom.decalStyle === 'apex') {
    ctx.strokeStyle = p.custom.stripeColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hl * 0.2, -6);
    ctx.lineTo(hl * 0.65, 0);
    ctx.lineTo(hl * 0.2, 6);
    ctx.stroke();
  } else if (p.custom.decalStyle === 'flames') {
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(hl * 0.72, -hw * 0.55);
    ctx.lineTo(hl * 0.1, -hw * 0.78);
    ctx.lineTo(hl * 0.35, -hw * 0.25);
    ctx.lineTo(hl * 0.1, 0);
    ctx.lineTo(hl * 0.35, hw * 0.25);
    ctx.lineTo(hl * 0.1, hw * 0.78);
    ctx.lineTo(hl * 0.72, hw * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (p.custom.decalStyle === 'thunder') {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(hl * 0.62, -3);
    ctx.lineTo(hl * 0.28, -1);
    ctx.lineTo(hl * 0.38, 1);
    ctx.lineTo(hl * 0.08, 4);
    ctx.lineTo(hl * 0.44, 0.5);
    ctx.lineTo(hl * 0.32, -1);
    ctx.closePath();
    ctx.fill();
  } else if (p.custom.decalStyle === 'crown') {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(hl * 0.25, -4);
    ctx.lineTo(hl * 0.55, -5);
    ctx.lineTo(hl * 0.42, -1.5);
    ctx.lineTo(hl * 0.62, 0);
    ctx.lineTo(hl * 0.42, 1.5);
    ctx.lineTo(hl * 0.55, 5);
    ctx.lineTo(hl * 0.25, 4);
    ctx.closePath();
    ctx.fill();
  }

  // Body subtle panel lines (hood & doors)
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(hl * 0.22, -hw * 0.7);
  ctx.lineTo(hl * 0.75, -hw * 0.48);
  ctx.moveTo(hl * 0.22, hw * 0.7);
  ctx.lineTo(hl * 0.75, hw * 0.48);
  ctx.stroke();

  // Mid-engine louvers or vents
  if (p.bodyType === 'midengine' || p.bodyType === 'hyperwedge' || p.bodyType === 'prototype') {
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 4; i++) {
      const lx = -hl * 0.36 - i * 3.8;
      ctx.fillRect(lx, -hw * 0.48, 2, W * 0.48);
    }
  }

  ctx.restore(); // end clip

  // Outer crisp chassis outline
  drawBodyPath(ctx, p.bodyType, L, W);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Side mirrors
  ctx.fillStyle = p.custom.paintColor;
  ctx.fillRect(hl * 0.16, -hw - 2.3, 3.8, 2.5);
  ctx.fillRect(hl * 0.16, hw - 0.2, 3.8, 2.5);

  // Cabin glass (windshield + roof + rear window)
  const cabFront = p.bodyType === 'midengine' || p.bodyType === 'hyperwedge' ? hl * 0.34 : hl * 0.22;
  const cabBack = p.bodyType === 'midengine' || p.bodyType === 'hyperwedge' ? -hl * 0.34 : -hl * 0.56;
  const cabW = hw * 0.68;

  // Windshield + rear glass
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.moveTo(cabFront, -cabW * 0.78);
  ctx.lineTo(cabFront - 7, -cabW);
  ctx.lineTo(cabBack + 4, -cabW * 0.86);
  ctx.lineTo(cabBack, -cabW * 0.66);
  ctx.lineTo(cabBack, cabW * 0.66);
  ctx.lineTo(cabBack + 4, cabW * 0.86);
  ctx.lineTo(cabFront - 7, cabW);
  ctx.lineTo(cabFront, cabW * 0.78);
  ctx.closePath();
  ctx.fill();

  // Windshield specular reflection
  ctx.fillStyle = 'rgba(148, 210, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(cabFront - 1, -cabW * 0.62);
  ctx.lineTo(cabFront - 8, -cabW * 0.82);
  ctx.lineTo(cabFront - 10, cabW * 0.35);
  ctx.lineTo(cabFront - 2, cabW * 0.5);
  ctx.closePath();
  ctx.fill();

  // Roof panel (open cockpit for speedster)
  if (p.bodyType === 'speedster') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-hl * 0.2, -cabW * 0.72, 11, cabW * 1.44);
  } else {
    ctx.fillStyle = p.custom.paintColor;
    ctx.beginPath();
    ctx.roundRect(cabBack + 8, -cabW * 0.76, cabFront - cabBack - 16, cabW * 1.52, 3);
    ctx.fill();
  }

  // Headlight lenses
  ctx.fillStyle = hlTheme.core;
  ctx.fillRect(hl - 3.6, -hw * 0.72, 3.2, 4.2);
  ctx.fillRect(hl - 3.6, hw * 0.72 - 4.2, 3.2, 4.2);

  // Brake / Tail lights
  if (p.braking) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
    ctx.fillRect(-hl - 3, -hw * 0.85, 7, 8);
    ctx.fillRect(-hl - 3, hw * 0.85 - 8, 7, 8);
  }
  ctx.fillStyle = p.braking ? '#ff1f40' : '#991b1b';
  ctx.fillRect(-hl, -hw * 0.74, 2.6, 5);
  ctx.fillRect(-hl, hw * 0.74 - 5, 2.6, 5);

  // Rear spoilers
  if (p.custom.spoilerStyle === 'lip') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-hl - 1, -hw * 0.78, 3, W * 0.78);
  } else if (p.custom.spoilerStyle === 'street') {
    ctx.fillStyle = p.custom.paintColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-hl - 3, -hw * 0.94, 5, W * 0.94, 1.5);
    ctx.fill();
    ctx.stroke();
  } else if (p.custom.spoilerStyle === 'gtWing') {
    ctx.fillStyle = '#111827';
    ctx.fillRect(-hl - 3, -hw * 0.48, 4, 2);
    ctx.fillRect(-hl - 3, hw * 0.48 - 2, 4, 2);
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(-hl - 5.5, -hw * 1.08, 6, W * 1.08, 1.5);
    ctx.fill();
    ctx.fillStyle = p.custom.stripeColor;
    ctx.fillRect(-hl - 5.5, -hw * 1.08, 6, 2);
    ctx.fillRect(-hl - 5.5, hw * 1.08 - 2, 6, 2);
  } else if (p.custom.spoilerStyle === 'swanNeck') {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-hl - 4, -4, 5, 1.6);
    ctx.fillRect(-hl - 4, 2.4, 5, 1.6);
    ctx.beginPath();
    ctx.roundRect(-hl - 7, -hw * 1.15, 7, W * 1.15, 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-hl - 7, -hw * 1.15, 7, 2.5);
    ctx.fillRect(-hl - 7, hw * 1.15 - 2.5, 7, 2.5);
  }

  // Hit flash overlay on major collision
  if (p.hitFlash && p.hitFlash > 0) {
    drawBodyPath(ctx, p.bodyType, L, W);
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.85, p.hitFlash)})`;
    ctx.fill();
  }

  ctx.restore();
}
