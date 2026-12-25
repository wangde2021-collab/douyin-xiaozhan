// 2× 超采样离屏精灵缓存：所有渐变与描边只在建图时绘制一次，渲染循环零渐变、零 shadowBlur
const SCALE = 2;

const frogCache = new Map();
const padCache = new Map();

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

function drawStarSpark(ctx, cx, cy, outerR, innerR, fill, stroke) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  let rot = -Math.PI / 2;
  const step = Math.PI / 5;
  for (let i = 0; i < 5; i++) {
    ctx.lineTo(Math.cos(rot) * outerR, Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(Math.cos(rot) * innerR, Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawLotusFlower(ctx, cx, cy, scale, petalHex) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 小花底影
  ctx.fillStyle = 'rgba(6, 55, 36, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  const angles = [-0.95, -0.48, 0, 0.48, 0.95];
  for (let i = 0; i < angles.length; i++) {
    ctx.save();
    ctx.rotate(angles[i]);
    const g = ctx.createLinearGradient(0, -14, 0, 2);
    g.addColorStop(0, '#fff5f8');
    g.addColorStop(0.55, petalHex);
    g.addColorStop(1, '#db2777');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(-5.5, -6, 0, -14);
    ctx.quadraticCurveTo(5.5, -6, 0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(157, 23, 77, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  // 金色花蕊
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.ellipse(0, -2, 3.8, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function buildFrogSprite(expr, blink) {
  const W = 120;
  const H = 120;
  const { c: canvas, ctx } = makeOffscreen(W * SCALE, H * SCALE);
  ctx.scale(SCALE, SCALE);
  ctx.translate(W / 2, H / 2 + 6);

  const isJump = expr === 'jump';
  const isFall = expr === 'fall';

  // 落地阴影（跳跃与落水时外圈水花替代）
  if (!isJump && !isFall) {
    ctx.fillStyle = 'rgba(3, 38, 26, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 24, 27, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 后腿
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    if (isJump) {
      // 蹬腿舒展
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(14, 10);
      ctx.quadraticCurveTo(30, 22, 23, 39);
      ctx.quadraticCurveTo(16, 43, 12, 32);
      ctx.quadraticCurveTo(12, 20, 7, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 蹼掌
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.moveTo(21, 36);
      ctx.lineTo(29, 44);
      ctx.lineTo(20, 44);
      ctx.lineTo(14, 46);
      ctx.lineTo(14, 37);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isFall) {
      // 慌张扑腾腿
      ctx.fillStyle = '#16a34a';
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(24, 15, 11, 7, 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // 盘踞大腿
      const legGrad = ctx.createLinearGradient(8, -2, 28, 22);
      legGrad.addColorStop(0, '#4ade80');
      legGrad.addColorStop(1, '#15803d');
      ctx.fillStyle = legGrad;
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(19, 12, 11.5, 14, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 坐姿蹼脚
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.moveTo(15, 21);
      ctx.quadraticCurveTo(28, 21, 31, 25);
      ctx.quadraticCurveTo(22, 27, 14, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 主躯干
  ctx.save();
  if (isJump) ctx.scale(0.92, 1.12);
  else if (isFall) ctx.rotate(-0.14);

  const bodyGrad = ctx.createRadialGradient(-6, -12, 4, 0, 2, 34);
  bodyGrad.addColorStop(0, '#a3e635');
  bodyGrad.addColorStop(0.45, '#22c55e');
  bodyGrad.addColorStop(1, '#15803d');

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#052e16';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 2, 24, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 奶黄色圆肚皮
  const bellyGrad = ctx.createLinearGradient(0, -3, 0, 22);
  bellyGrad.addColorStop(0, '#fefce8');
  bellyGrad.addColorStop(1, '#fde68a');
  ctx.fillStyle = bellyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 7.5, 16, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // 额头小红围巾（探险小蛙标志，辨识度更高）
  ctx.fillStyle = '#f97316';
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-16, -2);
  ctx.quadraticCurveTo(0, 4, 16, -2);
  ctx.quadraticCurveTo(18, 2, 13, 5);
  ctx.quadraticCurveTo(0, 10, -13, 5);
  ctx.quadraticCurveTo(-18, 2, -16, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 围巾小飘带
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.moveTo(11, 2);
  ctx.lineTo(22, 6);
  ctx.lineTo(17, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 前爪
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 2;
    if (isJump) {
      ctx.beginPath();
      ctx.moveTo(14, -4);
      ctx.quadraticCurveTo(24, -14, 21, -22);
      ctx.quadraticCurveTo(14, -18, 10, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isFall) {
      ctx.beginPath();
      ctx.moveTo(16, -4);
      ctx.quadraticCurveTo(29, -12, 31, -6);
      ctx.quadraticCurveTo(24, 2, 16, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(10, 8);
      ctx.quadraticCurveTo(14, 19, 10, 23);
      ctx.quadraticCurveTo(5, 21, 5, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 双眼隆起眼包
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 12.5, -18);
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isFall) {
      // 落水震惊眼（白底 + X/小瞳孔）
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-3.2, -3.2);
      ctx.lineTo(3.2, 3.2);
      ctx.moveTo(3.2, -3.2);
      ctx.lineTo(-3.2, 3.2);
      ctx.stroke();
    } else if (blink) {
      // 开心眨眼弧线
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 1.5, 5.2, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      // 亮晶晶大眼睛
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(side * 0.6, isJump ? -1 : 0.3, 4.4, 0, Math.PI * 2);
      ctx.fill();

      // 双高光点
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1.6, -2.2, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(2.1, 1.8, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 腮红
  for (const side of [-1, 1]) {
    ctx.fillStyle = isFall ? 'rgba(244, 63, 94, 0.55)' : 'rgba(251, 113, 133, 0.52)';
    ctx.beginPath();
    ctx.ellipse(side * 15, -7, 4.6, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 嘴巴
  ctx.strokeStyle = '#052e16';
  ctx.lineWidth = 2.1;
  if (isFall) {
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(0, -6.5, 4.8, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (isJump) {
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(0, -9.5, 6.2, 0.1, Math.PI - 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, -10.5, 7.2, 0.22 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();

  if (isJump) {
    drawStarSpark(ctx, -28, -24, 5.2, 2.3, '#fde047', '#ca8a04');
    drawStarSpark(ctx, 29, -18, 4.2, 1.9, '#fef08a', '#ca8a04');
  }

  return canvas;
}

export function getFrogSprite(expr = 'idle', blink = false) {
  const b = expr === 'idle' && blink ? 1 : 0;
  const key = `${expr}:${b}`;
  let cached = frogCache.get(key);
  if (!cached) {
    cached = buildFrogSprite(expr, Boolean(b));
    frogCache.set(key, cached);
  }
  return cached;
}

function buildLeafPad(variant, state, w, h) {
  const padW = w + 32;
  const padH = h + 34;
  const { c: canvas, ctx } = makeOffscreen(padW * SCALE, padH * SCALE);
  ctx.scale(SCALE, SCALE);
  const cx = padW / 2;
  const cy = padH / 2 - 2;
  const rx = w * 0.48;
  const ry = h * 0.42;

  const isPreview = state === 'preview';
  const isCorrect = state === 'correct';
  const isWrong = state === 'wrong';

  if (isPreview) ctx.globalAlpha = 0.76;

  // 外水波纹椭圆
  ctx.strokeStyle = isCorrect
    ? 'rgba(250, 204, 21, 0.65)'
    : isWrong
      ? 'rgba(248, 113, 113, 0.65)'
      : 'rgba(186, 230, 253, 0.34)';
  ctx.lineWidth = isCorrect || isWrong ? 2.4 : 1.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, rx + 7, ry + 5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 水下投影（立体 2.5D 厚度感）
  ctx.fillStyle = 'rgba(2, 24, 34, 0.44)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + 8, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // 荷叶厚边
  ctx.fillStyle = isWrong ? '#7f1d1d' : isCorrect ? '#166534' : '#0f5132';
  ctx.beginPath();
  const notchStart = 0.35;
  const notchEnd = 0.72;
  ctx.moveTo(cx, cy + 4);
  ctx.ellipse(cx, cy + 4, rx, ry, 0, notchEnd, Math.PI * 2 + notchStart);
  ctx.closePath();
  ctx.fill();

  // 荷叶正面渐变
  const g = ctx.createRadialGradient(cx - rx * 0.25, cy - ry * 0.3, 4, cx, cy, rx * 1.08);
  if (isWrong) {
    g.addColorStop(0, '#fca5a5');
    g.addColorStop(0.55, '#ef4444');
    g.addColorStop(1, '#991b1b');
  } else if (isCorrect) {
    g.addColorStop(0, '#bef264');
    g.addColorStop(0.5, '#4ade80');
    g.addColorStop(1, '#15803d');
  } else if (variant === 1) {
    g.addColorStop(0, '#a3e635');
    g.addColorStop(0.52, '#22c55e');
    g.addColorStop(1, '#15803d');
  } else {
    g.addColorStop(0, '#86efac');
    g.addColorStop(0.48, '#16a34a');
    g.addColorStop(1, '#14532d');
  }

  ctx.fillStyle = g;
  ctx.strokeStyle = isCorrect ? '#fef08a' : isWrong ? '#fecaca' : '#052e16';
  ctx.lineWidth = isCorrect || isWrong ? 2.8 : 2.1;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.ellipse(cx, cy, rx, ry, 0, notchEnd, Math.PI * 2 + notchStart);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 叶脉
  ctx.strokeStyle = isWrong
    ? 'rgba(254, 226, 226, 0.34)'
    : 'rgba(236, 253, 245, 0.32)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 7; i++) {
    const ang = notchEnd + 0.36 + (i / 6) * (Math.PI * 2 + notchStart - notchEnd - 0.72);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(
      cx + Math.cos(ang - 0.1) * rx * 0.48,
      cy + Math.sin(ang - 0.1) * ry * 0.48,
      cx + Math.cos(ang) * rx * 0.84,
      cy + Math.sin(ang) * ry * 0.84,
    );
    ctx.stroke();
  }

  // 左上缘高光弧
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.9, ry * 0.86, 0, Math.PI * 1.08, Math.PI * 1.56);
  ctx.stroke();

  // 装饰小物（莲花或露珠）
  if (!isPreview) {
    if (variant === 0) {
      drawLotusFlower(ctx, cx - rx * 0.62, cy - ry * 0.5, 0.82, '#f9a8d4');
    } else if (variant === 2) {
      drawLotusFlower(ctx, cx + rx * 0.58, cy - ry * 0.52, 0.75, '#fbcfe8');
    } else {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
      ctx.beginPath();
      ctx.arc(cx - rx * 0.52, cy - ry * 0.4, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 居中文字底托徽章（深色高对比衬垫，确保词牌在阳光水面与荷叶纹理上极度清晰）
  const pillW = Math.round(rx * 1.72);
  const pillH = Math.round(ry * 1.04);
  roundRectPath(ctx, cx - pillW / 2, cy - pillH / 2 + 1, pillW, pillH, 11);
  ctx.fillStyle = isWrong
    ? 'rgba(127, 29, 29, 0.92)'
    : isCorrect
      ? 'rgba(6, 78, 59, 0.94)'
      : 'rgba(15, 36, 28, 0.86)';
  ctx.fill();
  ctx.strokeStyle = isCorrect
    ? 'rgba(253, 224, 71, 0.85)'
    : isWrong
      ? 'rgba(252, 165, 165, 0.85)'
      : 'rgba(167, 243, 208, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.globalAlpha = 1;
  return { canvas, width: padW, height: padH };
}

function buildPlankPad(variant, state, w, h) {
  const padW = w + 32;
  const padH = h + 34;
  const { c: canvas, ctx } = makeOffscreen(padW * SCALE, padH * SCALE);
  ctx.scale(SCALE, SCALE);
  const cx = padW / 2;
  const cy = padH / 2 - 2;
  const rw = w * 0.94;
  const rh = h * 0.78;

  const isPreview = state === 'preview';
  const isCorrect = state === 'correct';
  const isWrong = state === 'wrong';

  if (isPreview) ctx.globalAlpha = 0.76;

  // 外水纹
  ctx.strokeStyle = isCorrect
    ? 'rgba(250, 204, 21, 0.65)'
    : isWrong
      ? 'rgba(248, 113, 113, 0.65)'
      : 'rgba(186, 230, 253, 0.34)';
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, cx - rw / 2 - 5, cy - rh / 2 - 3, rw + 10, rh + 10, 16);
  ctx.stroke();

  // 水底投影
  ctx.fillStyle = 'rgba(2, 24, 34, 0.45)';
  roundRectPath(ctx, cx - rw / 2 + 2, cy - rh / 2 + 7, rw, rh, 13);
  ctx.fill();

  // 木筏厚度侧边
  ctx.fillStyle = isWrong ? '#7f1d1d' : '#78350f';
  roundRectPath(ctx, cx - rw / 2, cy - rh / 2 + 4, rw, rh, 13);
  ctx.fill();

  // 木筏表面渐变
  const g = ctx.createLinearGradient(cx, cy - rh / 2, cx, cy + rh / 2);
  if (isWrong) {
    g.addColorStop(0, '#f87171');
    g.addColorStop(1, '#b91c1c');
  } else if (isCorrect) {
    g.addColorStop(0, '#fde047');
    g.addColorStop(1, '#ca8a04');
  } else {
    g.addColorStop(0, variant === 1 ? '#f59e0b' : '#eab308');
    g.addColorStop(0.55, '#d97706');
    g.addColorStop(1, '#92400e');
  }

  ctx.fillStyle = g;
  ctx.strokeStyle = isCorrect ? '#fef08a' : isWrong ? '#fecaca' : '#451a03';
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, cx - rw / 2, cy - rh / 2, rw, rh, 13);
  ctx.fill();
  ctx.stroke();

  // 木板拼接缝隙 & 木纹
  ctx.strokeStyle = 'rgba(69, 26, 3, 0.35)';
  ctx.lineWidth = 1.4;
  for (const offset of [-rh * 0.18, rh * 0.18]) {
    ctx.beginPath();
    ctx.moveTo(cx - rw * 0.46, cy + offset);
    ctx.lineTo(cx + rw * 0.46, cy + offset);
    ctx.stroke();
  }

  // 左右麻绳捆绑细节
  for (const side of [-1, 1]) {
    const rx = cx + side * (rw * 0.39);
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, rx - 3.5, cy - rh / 2 - 1, 7, rh + 2, 3);
    ctx.fill();
    ctx.stroke();
  }

  // 居中深色文字衬垫
  const pillW = Math.round(rw * 0.82);
  const pillH = Math.round(rh * 0.72);
  roundRectPath(ctx, cx - pillW / 2, cy - pillH / 2, pillW, pillH, 10);
  ctx.fillStyle = isWrong
    ? 'rgba(127, 29, 29, 0.92)'
    : isCorrect
      ? 'rgba(6, 78, 59, 0.94)'
      : 'rgba(28, 25, 23, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.globalAlpha = 1;
  return { canvas, width: padW, height: padH };
}

export function getPadSprite(kind, variant, state, w, h) {
  const bucketW = Math.round(w / 4) * 4;
  const bucketH = Math.round(h / 4) * 4;
  const key = `${kind}:${variant}:${state}:${bucketW}:${bucketH}`;
  let cached = padCache.get(key);
  if (!cached) {
    cached =
      kind === 'plank'
        ? buildPlankPad(variant, state, bucketW, bucketH)
        : buildLeafPad(variant, state, bucketW, bucketH);
    padCache.set(key, cached);
  }
  return cached;
}
