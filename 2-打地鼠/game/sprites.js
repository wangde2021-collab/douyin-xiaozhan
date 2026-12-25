// 2× 超采样离屏精灵缓存：所有径向/线性渐变仅在建图时绘制一次，渲染循环零渐变分配、零 shadowBlur
const SPRITE_W = 148;
const SPRITE_H = 148;
const SCALE = 2;
const ANCHOR_X = 74;
const ANCHOR_Y = 122;

const moleCache = new Map();
const stampCache = new Map();

export function roundRectPath(ctx, x, y, w, h, r) {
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

function makeOffscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  return { c, ctx };
}

function drawFurTuft(ctx, x, y, angle, len, color) {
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

function drawSpiralEye(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#24304a';
  ctx.lineWidth = 1.8;
  ctx.stroke();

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

function drawStarEye(ctx, cx, cy) {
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

function buildMoleSprite(kind, expr, blink, fontFamily) {
  const { c: canvas, ctx } = makeOffscreen(SPRITE_W * SCALE, SPRITE_H * SCALE);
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

  const earY = expr === 'dizzy' ? -55 : expr === 'flee' ? -54 : -61;
  const earSpread = expr === 'flee' ? 29 : 25;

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

  const bodyGrad = ctx.createRadialGradient(-10, -56, 8, 0, -28, 56);
  bodyGrad.addColorStop(0, palette.furLight);
  bodyGrad.addColorStop(0.55, palette.furMid);
  bodyGrad.addColorStop(1, palette.furDark);

  ctx.fillStyle = bodyGrad;
  roundRectPath(ctx, -35, -70, 70, 88, 34);
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.strokeStyle = isGold ? 'rgba(255, 255, 255, 0.7)' : 'rgba(255, 244, 224, 0.38)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-6, -34, 34, Math.PI * 1.05, Math.PI * 1.72);
  ctx.stroke();

  const botShadow = ctx.createLinearGradient(0, -10, 0, 18);
  botShadow.addColorStop(0, 'rgba(0,0,0,0)');
  botShadow.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = botShadow;
  ctx.fillRect(-36, -10, 72, 30);
  ctx.restore();

  ctx.strokeStyle = palette.furStroke;
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, -35, -70, 70, 88, 34);
  ctx.stroke();

  drawFurTuft(ctx, -33, -44, -1.15, 7, palette.furMid);
  drawFurTuft(ctx, -34, -37, -1.35, 6.5, palette.furDark);
  drawFurTuft(ctx, 33, -44, 1.15, 7, palette.furMid);
  drawFurTuft(ctx, 34, -37, 1.35, 6.5, palette.furDark);

  if (!isGold && !isBomb) {
    drawFurTuft(ctx, -4, -69, -0.25, 10, palette.tuft);
    drawFurTuft(ctx, 1, -70, 0.08, 12, palette.furLight);
    drawFurTuft(ctx, 6, -69, 0.36, 9, palette.tuft);
  } else if (isBomb) {
    drawFurTuft(ctx, -18, -68, -0.45, 9, '#1f2937');
    drawFurTuft(ctx, 0, -70, 0, 11, '#111827');
    drawFurTuft(ctx, 18, -68, 0.45, 9, '#1f2937');
  }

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
    ctx.fillStyle = '#ef4444';
    roundRectPath(ctx, -33, -67, 66, 13, 6);
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(31, -61);
    ctx.lineTo(43, -67);
    ctx.lineTo(39, -58);
    ctx.lineTo(45, -53);
    ctx.lineTo(31, -56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(0, -60.5, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 8px ' + fontFamily;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, -60);
  }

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

  if (expr === 'dizzy') {
    drawSpiralEye(ctx, -14, -48);
    drawStarEye(ctx, 14, -48);
    ctx.fillStyle = '#fca5a5';
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-11, -72, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'flee') {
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
    for (const ex of [-14, 14]) {
      ctx.fillStyle = isBomb ? '#111827' : '#1e293b';
      ctx.beginPath();
      ctx.arc(ex, -48, 5.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isBomb ? '#ef4444' : isGold ? '#f59e0b' : '#92400e';
      ctx.beginPath();
      ctx.arc(ex, -46.2, 2.8, 0, Math.PI);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.7, -50, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 1.8, -46.2, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    if (isBomb) {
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

  if (expr === 'dizzy') {
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.ellipse(0, -31, 4.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.furStroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (expr === 'flee') {
    ctx.strokeStyle = palette.furStroke;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, -31);
    ctx.quadraticCurveTo(-3.5, -34, 0, -31);
    ctx.quadraticCurveTo(3.5, -28, 7, -31);
    ctx.stroke();
  } else {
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

export function drawMoleSprite(ctx, kind, expr, blink, fontFamily) {
  const key = kind + ':' + expr + ':' + (blink && expr === 'peek' ? '1' : '0');
  let sprite = moleCache.get(key);
  if (!sprite) {
    sprite = buildMoleSprite(kind, expr, blink && expr === 'peek', fontFamily || 'sans-serif');
    moleCache.set(key, sprite);
  }
  ctx.drawImage(sprite, -ANCHOR_X, -ANCHOR_Y, SPRITE_W, SPRITE_H);
}

export function drawGoldHaloStamp(ctx, x, y, r, alpha) {
  let stamp = stampCache.get('goldHalo');
  if (!stamp) {
    const { c, ctx: s } = makeOffscreen(140, 140);
    const g = s.createRadialGradient(70, 70, 10, 70, 70, 68);
    g.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    s.fillStyle = g;
    s.beginPath();
    s.arc(70, 70, 68, 0, Math.PI * 2);
    s.fill();
    stamp = c;
    stampCache.set('goldHalo', stamp);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(stamp, x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

export function drawBurrowStamp(ctx, x, y, scale) {
  let stamp = stampCache.get('burrow');
  if (!stamp) {
    const { c, ctx: s } = makeOffscreen(240, 100);
    s.scale(2, 2);
    s.translate(60, 25);

    s.fillStyle = 'rgba(18, 52, 16, 0.36)';
    s.beginPath();
    s.ellipse(0, 7, 54, 20, 0, 0, Math.PI * 2);
    s.fill();

    s.fillStyle = '#9a6537';
    s.beginPath();
    s.ellipse(0, 3, 49, 17, 0, 0, Math.PI * 2);
    s.fill();

    const holeGrad = s.createRadialGradient(0, 2, 4, 0, 4, 45);
    holeGrad.addColorStop(0, '#120803');
    holeGrad.addColorStop(0.7, '#27150a');
    holeGrad.addColorStop(1, '#4a2d19');
    s.fillStyle = holeGrad;
    s.beginPath();
    s.ellipse(0, 4, 43, 13.8, 0, 0, Math.PI * 2);
    s.fill();

    stamp = c;
    stampCache.set('burrow', stamp);
  }
  ctx.drawImage(stamp, x - 60 * scale, y - 25 * scale, 120 * scale, 50 * scale);
}

export function drawMalletStamp(ctx, dangerRed) {
  const key = dangerRed ? 'malletRed' : 'malletMain';
  let stamp = stampCache.get(key);
  if (!stamp) {
    const { c, ctx: s } = makeOffscreen(220, 160);
    s.scale(2, 2);
    s.translate(82, 44);

    // Handle
    roundRectPath(s, -50, -5.5, 62, 11, 5.5);
    s.fillStyle = '#f5cfa0';
    s.fill();
    s.strokeStyle = '#7c3f12';
    s.lineWidth = 2;
    s.stroke();

    // Grip pommel
    roundRectPath(s, 4, -7.5, 11, 15, 4.5);
    s.fillStyle = dangerRed ? '#dc2626' : '#ef4444';
    s.fill();
    s.stroke();

    // Cylinder head
    roundRectPath(s, -64, -27, 34, 48, 9);
    const hg = s.createLinearGradient(-64, -27, -30, 21);
    hg.addColorStop(0, '#ef4444');
    hg.addColorStop(0.5, '#dc2626');
    hg.addColorStop(1, '#991b1b');
    s.fillStyle = hg;
    s.fill();
    s.strokeStyle = '#681414';
    s.lineWidth = 2.2;
    s.stroke();

    // Cream padded strike caps
    roundRectPath(s, -62, -29, 30, 8, 4);
    s.fillStyle = '#fef3c7';
    s.fill();
    s.stroke();

    roundRectPath(s, -62, 15, 30, 8, 4);
    s.fillStyle = '#fef3c7';
    s.fill();
    s.stroke();

    // Yellow stripe
    s.fillStyle = '#facc15';
    s.fillRect(-62, -5, 30, 7);

    stamp = c;
    stampCache.set(key, stamp);
  }
  ctx.drawImage(stamp, -82, -44, 110, 80);
}
