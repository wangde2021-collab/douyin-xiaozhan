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
  // 1. 立体荷叶（外围水波光环 + 厚度底座 + 叶脉 + 露珠 + 立体莲花苞）
  makeCanvas(scene, 'pad_leaf', 230, 168, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2 - 4;
    const rx = 95;
    const ry = 60;

    // 外圈柔和水波光环
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 5, rx + 8, ry + 7, 0, 0.28, Math.PI * 2 - 0.14);
    ctx.stroke();

    // 水下阴影
    ctx.fillStyle = 'rgba(2, 24, 34, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 15, rx, ry, 0, 0.28, Math.PI * 2 - 0.14);
    ctx.lineTo(cx, cy + 15);
    ctx.closePath();
    ctx.fill();

    // 荷叶立体厚度侧边
    ctx.fillStyle = '#0f5e30';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 7, rx, ry, 0, 0.26, Math.PI * 2 - 0.16);
    ctx.lineTo(cx, cy + 7);
    ctx.closePath();
    ctx.fill();

    // 荷叶正面高光渐变
    const grad = ctx.createRadialGradient(cx - 24, cy - 22, 10, cx, cy, rx);
    grad.addColorStop(0, '#86ef74');
    grad.addColorStop(0.55, '#2ec45a');
    grad.addColorStop(1, '#14833e');
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0.26, Math.PI * 2 - 0.16);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#bef264';
    ctx.stroke();

    // 叶脉与中心嫩绿圆斑
    ctx.strokeStyle = 'rgba(220, 252, 231, 0.36)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = 0.52 + i * 0.7;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * (rx * 0.78), cy + Math.sin(a) * (ry * 0.78));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(236, 253, 245, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx - 2, cy - 1, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 晶莹露珠
    for (const [dx, dy, r] of [
      [cx - 46, cy - 18, 4.5],
      [cx - 35, cy - 26, 2.8],
      [cx + 30, cy + 28, 3.6],
    ]) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 精致三瓣粉莲花
    ctx.save();
    ctx.translate(cx + 58, cy - 30);
    for (const [ang, col, rw, rh] of [
      [-0.65, '#f9a8d4', 12, 7],
      [0.25, '#f472b6', 12, 7],
      [-0.2, '#fbcfe8', 11, 8],
    ] as [number, string, number, number][]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 1, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 2. 精致三根原木绑扎木筏（立体圆木 + 木节 + 麻绳 + 水面波纹）
  makeCanvas(scene, 'pad_plank', 230, 168, (ctx, w, h) => {
    const x = 18;
    const y = 26;
    const pw = w - 36;
    const ph = h - 54;

    // 外围水波
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x - 6, y - 4, pw + 12, ph + 16, 22);
    ctx.stroke();

    // 水下阴影
    ctx.fillStyle = 'rgba(2, 24, 34, 0.45)';
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 14, pw, ph, 18);
    ctx.fill();

    // 3 根横向原木拼接
    const logH = Math.floor(ph / 3) + 1;
    for (let i = 0; i < 3; i++) {
      const ly = y + i * (logH - 1);
      // 立体底边
      ctx.fillStyle = '#6e3b14';
      ctx.beginPath();
      ctx.roundRect(x, ly + 4, pw, logH - 1, 13);
      ctx.fill();

      // 原木表面渐变
      const g = ctx.createLinearGradient(0, ly, 0, ly + logH);
      g.addColorStop(0, '#f3c17a');
      g.addColorStop(0.42, '#cd8940');
      g.addColorStop(1, '#94561e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, ly, pw, logH - 3, 13);
      ctx.fill();

      ctx.strokeStyle = 'rgba(254, 240, 138, 0.38)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 16, ly + 5);
      ctx.lineTo(x + pw - 16, ly + 5);
      ctx.stroke();
    }

    // 两侧双股麻绳捆绑（靠外侧，给中间文字留足空间）
    for (const rx of [x + 6, x + pw - 13]) {
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.roundRect(rx, y - 3, 7, ph + 8, 3.5);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 绳结横纹
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.5;
      for (let ky = y + 12; ky < y + ph; ky += 18) {
        ctx.beginPath();
        ctx.moveTo(rx + 1, ky);
        ctx.lineTo(rx + 7, ky + 3);
        ctx.stroke();
      }
    }
  });

  // 3. 萌系探险家小青蛙（含橙红小围巾、高光大眼、眨眼帧与跳跃帧）
  const drawFrog = (key: string, mode: 'idle' | 'blink' | 'jump') => {
    makeCanvas(scene, key, 128, 128, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2 + 10;
      const jumping = mode === 'jump';

      if (!jumping) {
        ctx.fillStyle = 'rgba(2, 24, 34, 0.28)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 31, 34, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 后腿与脚蹼
      ctx.fillStyle = '#259d45';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 3;
      if (jumping) {
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(cx + side * 22, cy + 28, 10, 20, side * -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(cx + side * 29, cy + 14, 13, 16, side * 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // 圆润立体身体
      const bodyGrad = ctx.createRadialGradient(cx - 10, cy - 12, 6, cx, cy, 38);
      bodyGrad.addColorStop(0, '#a3f76b');
      bodyGrad.addColorStop(0.6, '#39c652');
      bodyGrad.addColorStop(1, '#1a8b39');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, jumping ? 27 : 33, jumping ? 30 : 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 奶黄小肚皮
      ctx.fillStyle = '#fefce8';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 9, 19, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // 亮橙色小围巾（让青蛙在绿荷叶上超醒目！）
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 1, 22, 6, 0, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
      // 围巾飘带尾端
      ctx.beginPath();
      ctx.moveTo(cx + 12, cy + 1);
      ctx.quadraticCurveTo(cx + 25, cy + 4, cx + 22, cy + 15);
      ctx.lineTo(cx + 13, cy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 鼓鼓大眼睛
      for (const side of [-1, 1]) {
        const ex = cx + side * 17;
        const ey = cy - 23;
        ctx.fillStyle = '#4ad95d';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ex, ey, 13.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (mode === 'blink') {
          ctx.strokeStyle = '#14532d';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(ex, ey + 1, 7, 0.1 * Math.PI, 0.9 * Math.PI);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex, ey, 9.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(ex + side * -1, ey - 1, 5.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex + 2.5, ey - 3.5, 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ex - 2.5, ey + 2, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 腮红与微笑
      ctx.fillStyle = 'rgba(251, 113, 133, 0.72)';
      ctx.beginPath();
      ctx.ellipse(cx - 19, cy - 8, 6, 3.6, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 19, cy - 8, 6, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy - 10, 7.5, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    });
  };
  drawFrog('frog_idle', 'idle');
  drawFrog('frog_blink', 'blink');
  drawFrog('frog_jump', 'jump');

  // 4. 光泽立体红心
  const drawHeart = (key: string, filled: boolean) => {
    makeCanvas(scene, key, 40, 38, (ctx) => {
      ctx.beginPath();
      ctx.moveTo(20, 33);
      ctx.bezierCurveTo(4, 23, 2, 12, 9, 6);
      ctx.bezierCurveTo(15, 2, 20, 8, 20, 11);
      ctx.bezierCurveTo(20, 8, 25, 2, 31, 6);
      ctx.bezierCurveTo(38, 12, 36, 23, 20, 33);
      ctx.closePath();
      if (filled) {
        const g = ctx.createLinearGradient(0, 4, 0, 34);
        g.addColorStop(0, '#ff8fa3');
        g.addColorStop(1, '#e11d48');
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      }
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = filled ? '#ffe4e6' : 'rgba(255, 255, 255, 0.35)';
      ctx.stroke();
      if (filled) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.beginPath();
        ctx.ellipse(12, 11, 3.2, 2, -0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  };
  drawHeart('heart_full', true);
  drawHeart('heart_empty', false);

  // 5. 矢量图标（替代廉价系统 emoji，统一干净画风）
  const drawSpeaker = (key: string, muted: boolean) => {
    makeCanvas(scene, key, 40, 40, (ctx) => {
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(9, 15);
      ctx.lineTo(15, 15);
      ctx.lineTo(23, 8);
      ctx.lineTo(23, 32);
      ctx.lineTo(15, 25);
      ctx.lineTo(9, 25);
      ctx.closePath();
      ctx.fill();

      if (!muted) {
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(24, 20, 6, -0.7, 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(24, 20, 10.5, -0.65, 0.65);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(27, 14);
        ctx.lineTo(34, 26);
        ctx.moveTo(34, 14);
        ctx.lineTo(27, 26);
        ctx.stroke();
      }
    });
  };
  drawSpeaker('icon_sound_on', false);
  drawSpeaker('icon_sound_off', true);

  const drawMusic = (key: string, off: boolean) => {
    makeCanvas(scene, key, 40, 40, (ctx) => {
      ctx.strokeStyle = off ? '#94a3b8' : '#fef08a';
      ctx.fillStyle = off ? '#94a3b8' : '#fef08a';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      ctx.moveTo(16, 28);
      ctx.lineTo(16, 12);
      ctx.lineTo(29, 9);
      ctx.lineTo(29, 25);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(13, 28, 4.5, 3.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(26, 25, 4.5, 3.5, -0.3, 0, Math.PI * 2);
      ctx.fill();

      if (off) {
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(9, 9);
        ctx.lineTo(31, 31);
        ctx.stroke();
      }
    });
  };
  drawMusic('icon_music_on', false);
  drawMusic('icon_music_off', true);

  // 卡片内深色小喇叭
  makeCanvas(scene, 'icon_voice_chip', 34, 34, (ctx) => {
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(17, 17, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(9, 13.5);
    ctx.lineTo(13.5, 13.5);
    ctx.lineTo(19, 9);
    ctx.lineTo(19, 25);
    ctx.lineTo(13.5, 20.5);
    ctx.lineTo(9, 20.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(20, 17, 4.5, -0.7, 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(20, 17, 8, -0.65, 0.65);
    ctx.stroke();
  });
}
