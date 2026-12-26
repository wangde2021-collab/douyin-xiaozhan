// 绘本精绘贴图加载器 + 基础几何辅助（全部采用包内相对字面路径，零 shadowBlur，零外链）
const IMAGES = {};
const READY = {};

function loadLocalImage(key, src) {
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  READY[key] = false;
  img.onload = () => {
    READY[key] = img.naturalWidth > 0 && img.naturalHeight > 0;
  };
  img.onerror = () => {
    READY[key] = false;
  };
  img.src = src;
  IMAGES[key] = img;
  return img;
}

export function initSprites() {
  if (IMAGES.bg) return;
  loadLocalImage('bg', 'assets/images/bg-river.jpg');
  loadLocalImage('frogIdle', 'assets/images/frog-idle.png');
  loadLocalImage('frogJump', 'assets/images/frog-jump.png');
  loadLocalImage('frogFall', 'assets/images/frog-fall.png');
  loadLocalImage('padLeaf', 'assets/images/pad-leaf.png');
  loadLocalImage('padRaft', 'assets/images/pad-raft.png');
  loadLocalImage('dock', 'assets/images/dock.png');
}

export function getImage(key) {
  if (!IMAGES.bg) initSprites();
  return READY[key] ? IMAGES[key] : null;
}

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

export function drawAspectImage(ctx, img, cx, cy, targetW, targetH, anchorY = 0.5) {
  if (!img || !img.naturalWidth || !img.naturalHeight) return false;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.min(targetW / iw, targetH / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, cx - dw / 2, cy - dh * anchorY, dw, dh);
  return true;
}

export function drawCoverImage(ctx, img, destW, destH) {
  if (!img || !img.naturalWidth || !img.naturalHeight) return false;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(destW / iw, destH / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (destW - dw) / 2;
  const dy = (destH - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
  return true;
}

// 启动即预加载本地贴图
initSprites();
