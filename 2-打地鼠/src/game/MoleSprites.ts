export type MoleKind = 'normal' | 'gold' | 'bomb';
export type MoleExpression = 'peek' | 'dizzy' | 'flee';

const SPRITE_W = 148;
const SPRITE_H = 148;
const SCALE = 2; // 2x supersampled offscreen cache for razor-sharp rendering
const ANCHOR_X = 74;
const ANCHOR_Y = 122;

const cache = new Map<string, HTMLCanvasElement>();

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawFurTuft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-2.5, 0);
  ctx.quadraticCurveTo(0, -len, 2.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSpiralEye(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#24304a';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Mosquito-coil spiral (蚊香眼)
  ctx.beginPath();
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  for (let a = 0; a < Math.PI * 4.4; a += 0.35) {
    const r = (a / (Math.PI * 4.4)) * 5.8;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (a === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

function drawStarEye(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  let rot = -Math.PI / 2;
  const step = Math.PI / 5;
  for (let i = 0; i < 5; i++) {
    ctx.lineTo(Math.cos(rot) * 7.2, Math.sin(rot) * 7.2);
    rot += step;
    ctx.lineTo(Math.cos(rot) * 3.2, Math.sin(rot) * 3.2);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function buildMoleSprite(
  kind: MoleKind,
  expr: MoleExpression,
  blink: boolean,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_W * SCALE;
  canvas.height = SPRITE_H * SCALE;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SCALE, SCALE);
  ctx.translate(ANCHOR_X, ANCHOR_Y);

  const isGold = kind === 'gold';
  const isBomb = kind === 'bomb';

  const palette = isGold
    ? {
        furLight: '#fef08a',
        furMid: '#f59e0b',
        furDark: '#b45309',
        furStroke: '#78350f',
        earOuter: '#d97706',
        earInner: '#fef9c3',
        muzzle: '#fffbeb',
        tuft: '#fde047',
        nose: '#f97316',
        blush: 'rgba(251, 146, 60, 0.55)',
      }
    : isBomb
      ? {
          furLight: '#6b7280',
          furMid: '#374151',
          furDark: '#111827',
          furStroke: '#030712',
          earOuter: '#374151',
          earInner: '#fca5a5',
          muzzle: '#d1d5db',
          tuft: '#4b5563',
          nose: '#dc2626',
          blush: 'rgba(239, 68, 68, 0.48)',
        }
      : {
          furLight: '#dfa067',
          furMid: '#b56e3d',
          furDark: '#7b431f',
          furStroke: '#5b2e12',
          earOuter: '#9b592e',
          earInner: '#f7b2a6',
          muzzle: '#fcedd8',
          tuft: '#c9804b',
          nose: '#ef6b73',
          blush: 'rgba(255, 118, 118, 0.58)',
        };

  // Slight ear droop when dizzy or fleeing
  const earY = expr === 'dizzy' ? -55 : expr === 'flee' ? -54 : -61;
  const earSpread = expr === 'flee' ? 29 : 25;

  // 1. Ears with inner shadow & rim light
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(dir * earSpread, earY);
    ctx.rotate(expr === 'flee' ? dir * 0.25 : dir * -0.1);
    ctx.fillStyle = palette.earOuter;
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.furStroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.earInner;
    ctx.beginPath();
    ctx.arc(0, 0.8, 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Plump furry body + head with 3D radial shading
  const bodyGrad = ctx.createRadialGradient(-10, -56, 8, 0, -28, 56);
  bodyGrad.addColorStop(0, palette.furLight);
  bodyGrad.addColorStop(0.55, palette.furMid);
  bodyGrad.addColorStop(1, palette.furDark);

  ctx.fillStyle = bodyGrad;
  roundRectPath(ctx, -35, -70, 70, 88, 34);
  ctx.fill();

  // Warm rim highlight on top-left crown
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = isGold ? 'rgba(255, 255, 255, 0.7)' : 'rgba(255, 244, 224, 0.38)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-6, -34, 34, Math.PI * 1.05, Math.PI * 1.72);
  ctx.stroke();

  // Soft lower burrow ambient shadow
  const botShadow = ctx.createLinearGradient(0, -10, 0, 18);
  botShadow.addColorStop(0, 'rgba(0,0,0,0)');
  botShadow.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = botShadow;
  ctx.fillRect(-36, -10, 72, 30);
  ctx.restore();

  // Crisp outer contour
  ctx.strokeStyle = palette.furStroke;
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, -35, -70, 70, 88, 34);
  ctx.stroke();

  // 3. Tactile fur tufts on cheeks & top cowlick
  drawFurTuft(ctx, -33, -44, -1.15, 7, palette.furMid);
  drawFurTuft(ctx, -34, -37, -1.35, 6.5, palette.furDark);
  drawFurTuft(ctx, 33, -44, 1.15, 7, palette.furMid);
  drawFurTuft(ctx, 34, -37, 1.35, 6.5, palette.furDark);

  if (!isGold && !isBomb) {
    // Cute 3-strand hair cowlick
    drawFurTuft(ctx, -4, -69, -0.25, 10, palette.tuft);
    drawFurTuft(ctx, 1, -70, 0.08, 12, palette.furLight);
    drawFurTuft(ctx, 6, -69, 0.36, 9, palette.tuft);
  } else if (isBomb) {
    // Spiky punk fur tufts under bandana
    drawFurTuft(ctx, -18, -68, -0.45, 9, '#1f2937');
    drawFurTuft(ctx, 0, -70, 0, 11, '#111827');
    drawFurTuft(ctx, 18, -68, 0.45, 9, '#1f2937');
  }

  // 4. Special headwear: Gold Crown OR Bomb Red Bandana + Metal Fuse Dome
  if (isGold) {
    ctx.save();
    const crownGrad = ctx.createLinearGradient(0, -90, 0, -64);
    crownGrad.addColorStop(0, '#fef9c3');
    crownGrad.addColorStop(0.5, '#facc15');
    crownGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = crownGrad;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-17, -66);
    ctx.lineTo(-20, -84);
    ctx.lineTo(-7, -75);
    ctx.lineTo(0, -89);
    ctx.lineTo(7, -75);
    ctx.lineTo(20, -84);
    ctx.lineTo(17, -66);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown jewels
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -72, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(-10, -71, 2.1, 0, Math.PI * 2);
    ctx.arc(10, -71, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (isBomb) {
    // Red danger bandana + knotted tails + warning skull/bomb badge
    ctx.fillStyle = '#ef4444';
    roundRectPath(ctx, -33, -67, 66, 13, 6);
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Bandana knot tails on right
    ctx.beginPath();
    ctx.moveTo(31, -61);
    ctx.lineTo(43, -67);
    ctx.lineTo(39, -58);
    ctx.lineTo(45, -53);
    ctx.lineTo(31, -56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center dark iron emblem
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(0, -60.5, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = '900 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, -60);
  }

  // 5. Soft cream muzzle & cheek blushes
  const muzGrad = ctx.createRadialGradient(0, -37, 2, 0, -35, 24);
  muzGrad.addColorStop(0, '#ffffff');
  muzGrad.addColorStop(1, palette.muzzle);
  ctx.fillStyle = muzGrad;
  ctx.beginPath();
  ctx.ellipse(0, -35, 23, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const bx of [-22, 22]) {
    const bl = ctx.createRadialGradient(bx, -41, 1, bx, -41, 8.5);
    bl.addColorStop(0, palette.blush);
    bl.addColorStop(1, 'rgba(255, 118, 118, 0)');
    ctx.fillStyle = bl;
    ctx.beginPath();
    ctx.ellipse(bx, -41, 8.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Eyes by Expression (peek / dizzy / flee)
  if (expr === 'dizzy') {
    drawSpiralEye(ctx, -14, -48);
    drawStarEye(ctx, 14, -48);

    // Cute swollen bump on head
    ctx.fillStyle = '#fca5a5';
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-11, -72, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'flee') {
    // Panicked tight > < eyes
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, -52);
    ctx.lineTo(-10, -48);
    ctx.lineTo(-18, -44);
    ctx.moveTo(18, -52);
    ctx.lineTo(10, -48);
    ctx.lineTo(18, -44);
    ctx.stroke();
  } else if (blink) {
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (const ex of [-14, 14]) {
      ctx.beginPath();
      ctx.arc(ex, -47, 5, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  } else {
    // Expressive glossy eyes with double catchlights
    for (const ex of [-14, 14]) {
      ctx.fillStyle = isBomb ? '#111827' : '#1e293b';
      ctx.beginPath();
      ctx.arc(ex, -48, 5.4, 0, Math.PI * 2);
      ctx.fill();

      // Warm lower iris bounce
      ctx.fillStyle = isBomb ? '#ef4444' : isGold ? '#f59e0b' : '#92400e';
      ctx.beginPath();
      ctx.arc(ex, -46.2, 2.8, 0, Math.PI);
      ctx.fill();

      // Main crisp catchlight + tiny secondary sparkle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.7, -50, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 1.8, -46.2, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isBomb) {
      // Fierce furrowed eyebrows
      ctx.strokeStyle = '#030712';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-21, -55);
      ctx.lineTo(-8, -51);
      ctx.moveTo(21, -55);
      ctx.lineTo(8, -51);
      ctx.stroke();
    }
  }

  // 7. 3D Button Nose with glossy highlight
  ctx.fillStyle = palette.nose;
  ctx.beginPath();
  ctx.ellipse(0, -40, 5.8, 4.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.furStroke;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.ellipse(-1.8, -41.4, 1.9, 1.1, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // 8. Mouth by expression
  if (expr === 'dizzy') {
    // Wavy stunned "o" mouth
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.ellipse(0, -31, 4.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.furStroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (expr === 'flee') {
    // Panicked wavy grimace
    ctx.strokeStyle = palette.furStroke;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, -31);
    ctx.quadraticCurveTo(-3.5, -34, 0, -31);
    ctx.quadraticCurveTo(3.5, -28, 7, -31);
    ctx.stroke();
  } else {
    // Cheerful smile + cute buck tooth
    ctx.strokeStyle = palette.furStroke;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -34);
    ctx.quadraticCurveTo(-3, -30, 0, -33.5);
    ctx.quadraticCurveTo(3, -30, 6, -34);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = palette.furStroke;
    ctx.lineWidth = 1.1;
    ctx.fillRect(-2.4, -31.8, 4.8, 3.5);
    ctx.strokeRect(-2.4, -31.8, 4.8, 3.5);
  }

  // 9. Whiskers
  ctx.strokeStyle = isBomb ? 'rgba(209, 213, 219, 0.65)' : 'rgba(91, 46, 18, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-17, -40);
  ctx.lineTo(-31, -43);
  ctx.moveTo(-17, -36);
  ctx.lineTo(-30, -35);
  ctx.moveTo(17, -40);
  ctx.lineTo(31, -43);
  ctx.moveTo(17, -36);
  ctx.lineTo(30, -35);
  ctx.stroke();

  return canvas;
}

export function drawMoleSprite(
  ctx: CanvasRenderingContext2D,
  kind: MoleKind,
  expr: MoleExpression,
  blink: boolean,
): void {
  const key = `${kind}:${expr}:${blink && expr === 'peek' ? '1' : '0'}`;
  let sprite = cache.get(key);
  if (!sprite) {
    sprite = buildMoleSprite(kind, expr, blink && expr === 'peek');
    cache.set(key, sprite);
  }
  ctx.drawImage(sprite, -ANCHOR_X, -ANCHOR_Y, SPRITE_W, SPRITE_H);
}
