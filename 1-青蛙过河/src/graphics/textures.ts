import Phaser from 'phaser';

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, w, h);
  draw(ctx, w, h);
  tex.refresh();
}

export function ensureGameTextures(scene: Phaser.Scene): void {
  // 1. 荷叶（带缺口、叶脉、水下投影、高光）
  makeCanvas(scene, 'pad_leaf', 210, 148, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2 - 4;
    const rx = 92;
    const ry = 58;

    // 水下深色投影
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy + 12, rx, ry, 0, 0.28, Math.PI * 2 - 0.14);
    ctx.lineTo(cx, cy + 12);
    ctx.closePath();
    ctx.fillStyle = 'rgba(4, 34, 46, 0.42)';
    ctx.fill();
    ctx.restore();

    // 荷叶主体渐变
    const grad = ctx.createRadialGradient(cx - 18, cy - 16, 12, cx, cy, rx);
    grad.addColorStop(0, '#5ee074');
    grad.addColorStop(0.58, '#2cb654');
    grad.addColorStop(1, '#157f3d');

    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0.26, Math.PI * 2 - 0.16);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // 边缘亮圈
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#8ef59b';
    ctx.stroke();

    // 叶脉放射纹
    ctx.save();
    ctx.strokeStyle = 'rgba(182, 255, 190, 0.34)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const a = 0.65 + i * 0.78;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * (rx * 0.76), cy + Math.sin(a) * (ry * 0.76));
      ctx.stroke();
    }
    ctx.restore();

    // 右上小粉荷花苞装饰
    ctx.save();
    ctx.translate(cx + 62, cy - 30);
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 7, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(2, 2, 7, 5, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 2. 河道木板（圆角木排 + 木纹 + 麻绳绑带）
  makeCanvas(scene, 'pad_plank', 210, 148, (ctx, w, h) => {
    const x = 14;
    const y = 18;
    const pw = w - 28;
    const ph = h - 42;
    const r = 18;

    // 水下阴影
    ctx.fillStyle = 'rgba(4, 34, 46, 0.45)';
    ctx.beginPath();
    ctx.roundRect(x, y + 12, pw, ph, r);
    ctx.fill();

    // 木板底色渐变
    const grad = ctx.createLinearGradient(0, y, 0, y + ph);
    grad.addColorStop(0, '#d99a52');
    grad.addColorStop(0.5, '#b87633');
    grad.addColorStop(1, '#8c531e');

    ctx.beginPath();
    ctx.roundRect(x, y, pw, ph, r);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f2be7a';
    ctx.stroke();

    // 木纹线条
    ctx.strokeStyle = 'rgba(72, 36, 10, 0.35)';
    ctx.lineWidth = 2;
    for (const offset of [0.28, 0.52, 0.76]) {
      const ly = y + ph * offset;
      ctx.beginPath();
      ctx.moveTo(x + 18, ly);
      ctx.lineTo(x + pw - 18, ly);
      ctx.stroke();
    }

    // 左右麻绳捆绑（贴近边缘，给中间文字留足空间）
    for (const rx of [x + 11, x + pw - 17]) {
      ctx.fillStyle = '#e6d3a7';
      ctx.beginPath();
      ctx.roundRect(rx, y - 2, 6, ph + 4, 3);
      ctx.fill();
      ctx.strokeStyle = '#8b6f3d';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  });

  // 3. Q 版小青蛙（静止 & 跳跃）
  const drawFrog = (jumping: boolean) => {
    makeCanvas(scene, jumping ? 'frog_jump' : 'frog_idle', 110, 110, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2 + 8;

      // 投影
      if (!jumping) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 28, 32, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 后腿
      ctx.fillStyle = '#2ea843';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 3;
      if (jumping) {
        // 伸展后腿
        ctx.beginPath();
        ctx.ellipse(cx - 20, cy + 26, 9, 18, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx + 20, cy + 26, 9, 18, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // 蹲坐后腿
        ctx.beginPath();
        ctx.ellipse(cx - 27, cy + 12, 12, 15, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx + 27, cy + 12, 12, 15, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 身体
      const bodyGrad = ctx.createRadialGradient(cx - 6, cy - 8, 6, cx, cy, 34);
      bodyGrad.addColorStop(0, '#7bf164');
      bodyGrad.addColorStop(1, '#31b84b');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, jumping ? 26 : 30, jumping ? 28 : 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 奶白色小肚皮
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 7, 17, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // 两个鼓鼓的大眼睛
      for (const side of [-1, 1]) {
        const ex = cx + side * 16;
        const ey = cy - 22;
        ctx.fillStyle = '#52d65d';
        ctx.beginPath();
        ctx.arc(ex, ey, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex, ey, 8.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ex + side * -1, ey - 1, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + 2, ey - 3, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 腮红与微笑
      ctx.fillStyle = 'rgba(251, 113, 133, 0.65)';
      ctx.beginPath();
      ctx.ellipse(cx - 18, cy - 6, 5.5, 3.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 18, cy - 6, 5.5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy - 7, 8, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    });
  };
  drawFrog(false);
  drawFrog(true);

  // 4. 红心 / 空心
  const drawHeart = (key: string, filled: boolean) => {
    makeCanvas(scene, key, 36, 34, (ctx) => {
      ctx.beginPath();
      ctx.moveTo(18, 30);
      ctx.bezierCurveTo(4, 21, 2, 11, 8, 6);
      ctx.bezierCurveTo(13, 2, 18, 7, 18, 10);
      ctx.bezierCurveTo(18, 7, 23, 2, 28, 6);
      ctx.bezierCurveTo(34, 11, 32, 21, 18, 30);
      ctx.closePath();
      ctx.fillStyle = filled ? '#fb7185' : 'rgba(255,255,255,0.18)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = filled ? '#fff1f2' : 'rgba(255,255,255,0.45)';
      ctx.stroke();
    });
  };
  drawHeart('heart_full', true);
  drawHeart('heart_empty', false);
}
