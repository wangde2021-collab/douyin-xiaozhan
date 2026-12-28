import { getTierMeta } from '../data/vocab.js';
import {
  clamp,
  FEVER_COMBO_GOAL,
  FEVER_DURATION,
  game,
  MAX_HEARTS,
  project,
  SHIELD_COMBO_GOAL,
} from './runner.js';

function loadRunnerSprite(src) {
  const entry = { img: null, ready: false };
  if (typeof Image === 'undefined') return entry;
  const img = new Image();
  img.onload = () => {
    entry.ready = img.naturalWidth > 0;
  };
  img.src = src;
  entry.img = img;
  return entry;
}

const RUNNER_SPRITES = {
  ride: loadRunnerSprite('assets/images/runner_ride.png'),
  jump: loadRunnerSprite('assets/images/runner_jump.png'),
  lean: loadRunnerSprite('assets/images/runner_lean.png'),
};

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawSpeakerIcon(ctx, cx, cy, size, color, muted) {
  const s = size * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.4, size * 0.11);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 喇叭主体
  ctx.beginPath();
  ctx.moveTo(-s * 0.82, -s * 0.34);
  ctx.lineTo(-s * 0.4, -s * 0.34);
  ctx.lineTo(s * 0.08, -s * 0.72);
  ctx.lineTo(s * 0.08, s * 0.72);
  ctx.lineTo(-s * 0.4, s * 0.34);
  ctx.lineTo(-s * 0.82, s * 0.34);
  ctx.closePath();
  ctx.fill();

  if (muted) {
    ctx.beginPath();
    ctx.moveTo(s * 0.32, -s * 0.34);
    ctx.lineTo(s * 0.84, s * 0.34);
    ctx.moveTo(s * 0.84, -s * 0.34);
    ctx.lineTo(s * 0.32, s * 0.34);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(s * 0.12, 0, s * 0.42, -0.78, 0.78);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.12, 0, s * 0.72, -0.72, 0.72);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSkyline(ctx, w, horizonY, isFever) {
  const buildings = [
    { x: 0.0, bw: 0.09, bh: 92 },
    { x: 0.08, bw: 0.07, bh: 124 },
    { x: 0.14, bw: 0.09, bh: 74 },
    { x: 0.22, bw: 0.06, bh: 108 },
    { x: 0.28, bw: 0.08, bh: 56 },
    { x: 0.64, bw: 0.08, bh: 62 },
    { x: 0.72, bw: 0.07, bh: 112 },
    { x: 0.79, bw: 0.08, bh: 82 },
    { x: 0.86, bw: 0.07, bh: 132 },
    { x: 0.92, bw: 0.09, bh: 88 },
  ];
  const baseColor = isFever ? 'rgba(32, 12, 54, 0.88)' : 'rgba(7, 11, 28, 0.9)';
  const winColor = isFever ? 'rgba(244, 114, 182, 0.55)' : 'rgba(34, 211, 238, 0.42)';
  const altWin = isFever ? 'rgba(253, 224, 71, 0.5)' : 'rgba(192, 132, 252, 0.35)';

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const bx = Math.floor(b.x * w);
    const bw = Math.ceil(b.bw * w);
    const by = horizonY - b.bh * 0.55;
    ctx.fillStyle = baseColor;
    ctx.fillRect(bx, by, bw, horizonY - by + 26);

    ctx.strokeStyle = isFever ? 'rgba(240, 171, 252, 0.28)' : 'rgba(34, 211, 238, 0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, horizonY - by + 2);

    // 霓虹点阵窗灯
    for (let ry = by + 10; ry < horizonY - 8; ry += 12) {
      for (let cx = bx + 5; cx < bx + bw - 6; cx += 9) {
        const hash = (i * 17 + Math.round(ry) + Math.round(cx)) % 7;
        if (hash < 3) {
          ctx.fillStyle = hash === 0 ? altWin : winColor;
          ctx.fillRect(cx, ry, 4, 3);
        }
      }
    }
  }
}

export function paintFullBackground(ctx, canvas, layout) {
  const { width, height } = layout;
  const dpr = canvas.width / Math.max(1, width);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const isFever = game.feverLeft > 0;
  const horizonY = layout.track.horizonY;
  const cx = layout.track.cx;

  // 主背景：深赛博蓝紫渐变，Fever 切换到电浆品红金光
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (isFever) {
    skyGrad.addColorStop(0, '#140529');
    skyGrad.addColorStop(0.28, '#2b0b4e');
    skyGrad.addColorStop(0.45, '#4c1458');
    skyGrad.addColorStop(0.68, '#100a28');
    skyGrad.addColorStop(1, '#04050f');
  } else {
    skyGrad.addColorStop(0, '#040714');
    skyGrad.addColorStop(0.26, '#0a1233');
    skyGrad.addColorStop(0.44, '#181447');
    skyGrad.addColorStop(0.65, '#090f28');
    skyGrad.addColorStop(1, '#040712');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 地平线霓虹极光
  const glowR = Math.max(width * 0.56, 210);
  const aura = ctx.createRadialGradient(cx, horizonY, 6, cx, horizonY, glowR);
  if (isFever) {
    aura.addColorStop(0, 'rgba(253, 224, 71, 0.52)');
    aura.addColorStop(0.32, 'rgba(232, 121, 249, 0.32)');
    aura.addColorStop(1, 'rgba(15, 6, 38, 0)');
  } else {
    aura.addColorStop(0, 'rgba(34, 211, 238, 0.38)');
    aura.addColorStop(0.38, 'rgba(139, 92, 246, 0.2)');
    aura.addColorStop(1, 'rgba(8, 12, 32, 0)');
  }
  ctx.fillStyle = aura;
  ctx.fillRect(0, horizonY - glowR * 0.85, width, glowR * 1.4);

  // 远景赛博城市剪影
  drawSkyline(ctx, width, horizonY, isFever);

  // 隧道侧翼透视网格光墙
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  floorGrad.addColorStop(0, isFever ? 'rgba(42, 12, 66, 0.85)' : 'rgba(10, 16, 40, 0.85)');
  floorGrad.addColorStop(0.5, '#070b1d');
  floorGrad.addColorStop(1, '#03060f');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // 地平线霓虹扫描线
  ctx.strokeStyle = isFever ? 'rgba(240, 171, 252, 0.7)' : 'rgba(34, 211, 238, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(width, horizonY);
  ctx.stroke();

  // 滚动地铁拱门灯环（营造高速前进的地下隧道纵深感）
  const archCount = 5;
  for (let i = 0; i < archCount; i++) {
    const z = (i / archCount) + (1 - game.trackScroll * 0.25) / archCount - 0.12;
    if (z <= -0.05 || z >= 1.05) continue;
    const p = project(layout, 0, z);
    const rx = p.roadHalfW * 1.24;
    const ry = Math.max(12, p.roadHalfW * 0.92);
    const alpha = clamp((1 - z) * 0.36, 0.04, 0.3);
    ctx.strokeStyle = isFever
      ? 'rgba(244, 114, 182, ' + alpha.toFixed(2) + ')'
      : 'rgba(56, 189, 248, ' + alpha.toFixed(2) + ')';
    ctx.lineWidth = Math.max(1, 2.8 * p.scale);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
}

function drawTrackSurface(ctx, layout) {
  const { cx, horizonY, playerY, topRoadHalfW, botRoadHalfW } = layout.track;
  const isFever = game.feverLeft > 0;
  const nearP = project(layout, 0, -0.22);
  const farP = project(layout, 0, 1.0);

  // 轨道基座梯形
  ctx.beginPath();
  ctx.moveTo(farP.x - farP.roadHalfW * 1.08, farP.y);
  ctx.lineTo(farP.x + farP.roadHalfW * 1.08, farP.y);
  ctx.lineTo(nearP.x + nearP.roadHalfW * 1.08, nearP.y);
  ctx.lineTo(nearP.x - nearP.roadHalfW * 1.08, nearP.y);
  ctx.closePath();
  const deckGrad = ctx.createLinearGradient(0, horizonY, 0, nearP.y);
  deckGrad.addColorStop(0, '#0f172a');
  deckGrad.addColorStop(0.45, '#111834');
  deckGrad.addColorStop(1, '#090e24');
  ctx.fillStyle = deckGrad;
  ctx.fill();

  // 当前所在轨道的荧光导轨高亮带
  const curLaneOff = game.lane - 1;
  const farL = project(layout, curLaneOff - 0.5, 1.0);
  const farR = project(layout, curLaneOff + 0.5, 1.0);
  const nearL = project(layout, curLaneOff - 0.5, -0.22);
  const nearR = project(layout, curLaneOff + 0.5, -0.22);
  ctx.beginPath();
  ctx.moveTo(farL.x, farL.y);
  ctx.lineTo(farR.x, farR.y);
  ctx.lineTo(nearR.x, nearR.y);
  ctx.lineTo(nearL.x, nearL.y);
  ctx.closePath();
  const laneGlow = ctx.createLinearGradient(0, horizonY, 0, playerY + 40);
  if (isFever) {
    laneGlow.addColorStop(0, 'rgba(232, 121, 249, 0.06)');
    laneGlow.addColorStop(1, 'rgba(250, 204, 21, 0.24)');
  } else {
    laneGlow.addColorStop(0, 'rgba(34, 211, 238, 0.04)');
    laneGlow.addColorStop(1, 'rgba(34, 211, 238, 0.20)');
  }
  ctx.fillStyle = laneGlow;
  ctx.fill();

  // 滚动枕木（霓虹暗纹）
  const sleeperCount = 14;
  for (let i = 0; i < sleeperCount; i++) {
    const z = ((i + (1 - game.trackScroll)) / sleeperCount) * 1.18 - 0.18;
    if (z <= -0.2 || z >= 1.0) continue;
    const p = project(layout, 0, z);
    const alpha = clamp((1 - z) * 0.42, 0.06, 0.36);
    ctx.strokeStyle = isFever
      ? 'rgba(240, 171, 252, ' + alpha.toFixed(2) + ')'
      : 'rgba(100, 116, 200, ' + alpha.toFixed(2) + ')';
    ctx.lineWidth = Math.max(1, 3.6 * p.scale);
    ctx.beginPath();
    ctx.moveTo(p.x - p.roadHalfW * 0.98, p.y);
    ctx.lineTo(p.x + p.roadHalfW * 0.98, p.y);
    ctx.stroke();
  }

  // 6 条物理钢轨（每条车道 2 根）
  for (let l = -1; l <= 1; l++) {
    for (const side of [-0.26, 0.26]) {
      const f = project(layout, l + side, 1.0);
      const n = project(layout, l + side, -0.22);
      ctx.strokeStyle = l === curLaneOff ? 'rgba(148, 233, 255, 0.65)' : 'rgba(148, 163, 184, 0.38)';
      ctx.lineWidth = l === curLaneOff ? 2.1 : 1.5;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();
    }
  }

  // 车道分隔霓虹激光线
  for (const div of [-0.5, 0.5]) {
    const f = project(layout, div, 1.0);
    const n = project(layout, div, -0.22);
    ctx.strokeStyle = isFever ? 'rgba(253, 224, 71, 0.55)' : 'rgba(56, 189, 248, 0.48)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = -game.trackScroll * 44;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(n.x, n.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 两侧主护栏发光边
  for (const edge of [-1.54, 1.54]) {
    const f = project(layout, edge, 1.0);
    const n = project(layout, edge, -0.22);
    ctx.strokeStyle = isFever ? '#e879f9' : '#22d3ee';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(n.x, n.y);
    ctx.stroke();

    ctx.strokeStyle = isFever ? 'rgba(232,121,249,0.28)' : 'rgba(34,211,238,0.25)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(n.x, n.y);
    ctx.stroke();
  }

  // 冷启动首题提示：在三条车道下端轻闪微弱方向点，零文字压迫
  if (!game.hasTappedOnce && !game.ended) {
    const pulse = 0.45 + 0.35 * Math.sin(game.animTime * 5.2);
    for (let l = 0; l < 3; l++) {
      const p = project(layout, l - 1, 0.14);
      ctx.strokeStyle = 'rgba(34, 211, 238, ' + (l === game.lane ? pulse * 0.9 : pulse * 0.45).toFixed(2) + ')';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 18 * p.scale + 10, 6 * p.scale + 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGateRow(ctx, layout, gate, font, isPrimaryGate) {
  if (gate.resolved && gate.burstTimer > 0.32) return;
  const pCenter = project(layout, 0, gate.z);
  const alpha = gate.resolved ? clamp(1 - gate.burstTimer / 0.32, 0, 1) : clamp((1.05 - gate.z) * 2.4, 0.28, 1);

  ctx.save();
  ctx.globalAlpha = alpha;

  // 正向防变形 Billboard 策略：
  // 轨道保持真实透视，但三座词牌最小宽度锁定到手机清晰可读尺寸，并由细光柱连回真实轨道位置
  const maxSpanW = Math.min(layout.width - 18, layout.track.botRoadHalfW * 2 + 12);
  const rawSpanW = pCenter.roadHalfW * 2;
  const boardScale = isPrimaryGate
    ? clamp(Math.max(pCenter.scale, 0.72 + (1 - clamp(gate.z, 0, 1)) * 0.28), 0.72, 1.02)
    : clamp(Math.max(pCenter.scale * 1.15, 0.46), 0.46, 0.98);
  const spanW = Math.max(rawSpanW, maxSpanW * boardScale);
  const cardGap = Math.max(4, Math.round(7 * boardScale));
  const cardW = (spanW - cardGap * 2) / 3;
  const cardH = Math.round(clamp(44 + 14 * boardScale, 36, 58));

  const floatLift = Math.round(clamp(30 + 36 * boardScale, 26, 68));
  const cardBottomY = clamp(pCenter.y - floatLift * 0.36, layout.track.playTop + cardH + 6, layout.track.playerY - 12);
  const cardTopY = cardBottomY - cardH;

  const isRevenge = gate.isRevenge;
  const baseBorder = isRevenge ? '#fbbf24' : '#38bdf8';

  // 顶部连接横梁（霓虹龙门架）
  const beamY = cardTopY - 4;
  ctx.strokeStyle = isRevenge ? 'rgba(251, 191, 36, 0.7)' : 'rgba(56, 189, 248, 0.52)';
  ctx.lineWidth = Math.max(1.5, 2.5 * boardScale);
  ctx.beginPath();
  ctx.moveTo(layout.track.cx - spanW * 0.5 + 4, beamY);
  ctx.lineTo(layout.track.cx + spanW * 0.5 - 4, beamY);
  ctx.stroke();

  for (let i = 0; i < 3; i++) {
    const opt = gate.question.options[i];
    if (!opt) continue;
    const isTargetLane = i === game.lane && !gate.resolved;
    const isChosenWrong = gate.resolved && i === gate.chosenLane && !gate.wasCorrect;
    const isChosenRight = gate.resolved && i === gate.chosenLane && gate.wasCorrect;

    const cardX = layout.track.cx - spanW * 0.5 + i * (cardW + cardGap);
    const cardCx = cardX + cardW * 0.5;
    const railP = project(layout, i - 1, gate.z);

    // 连接卡片与真实透视轨道的霓虹定位光束
    ctx.strokeStyle = isTargetLane
      ? (isRevenge ? 'rgba(253, 224, 71, 0.85)' : 'rgba(34, 211, 238, 0.82)')
      : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = isTargetLane ? 2.6 : 1.3;
    ctx.beginPath();
    ctx.moveTo(cardCx, cardBottomY);
    ctx.lineTo(railP.x, railP.y);
    ctx.stroke();

    // 轨道地面触点光带
    ctx.fillStyle = isTargetLane
      ? (isRevenge ? 'rgba(253, 224, 71, 0.65)' : 'rgba(34, 211, 238, 0.6)')
      : 'rgba(56, 189, 248, 0.25)';
    ctx.fillRect(railP.x - railP.laneW * 0.36, railP.y - 2, railP.laneW * 0.72, 4);

    // 选定车道外发光光晕
    if (isTargetLane || isChosenRight || isChosenWrong) {
      roundRectPath(ctx, cardX - 2.5, cardTopY - 2.5, cardW + 5, cardH + 5, 13);
      ctx.fillStyle = isChosenWrong
        ? 'rgba(244, 63, 94, 0.42)'
        : isChosenRight
          ? 'rgba(52, 211, 153, 0.45)'
          : isRevenge
            ? 'rgba(251, 191, 36, 0.36)'
            : 'rgba(34, 211, 238, 0.34)';
      ctx.fill();
    }

    // 词牌玻璃背板（高对比深蓝黑底，确保白字极速识读）
    roundRectPath(ctx, cardX, cardTopY, cardW, cardH, 11);
    ctx.fillStyle = isChosenWrong
      ? 'rgba(88, 18, 34, 0.96)'
      : isChosenRight
        ? 'rgba(6, 78, 59, 0.96)'
        : isTargetLane
          ? (isRevenge ? 'rgba(52, 34, 6, 0.96)' : 'rgba(8, 32, 62, 0.96)')
          : 'rgba(9, 15, 38, 0.92)';
    ctx.fill();

    ctx.strokeStyle = isChosenWrong
      ? '#fb7185'
      : isChosenRight
        ? '#34d399'
        : isTargetLane
          ? (isRevenge ? '#fde047' : '#22d3ee')
          : baseBorder;
    ctx.lineWidth = isTargetLane ? 2.4 : 1.4;
    ctx.stroke();

    // 顶部细高光条
    roundRectPath(ctx, cardX + 6, cardTopY + 3, Math.max(8, cardW - 12), 2.5, 1.5);
    ctx.fillStyle = isTargetLane
      ? (isRevenge ? 'rgba(253, 224, 71, 0.7)' : 'rgba(103, 232, 249, 0.75)')
      : 'rgba(255, 255, 255, 0.16)';
    ctx.fill();

    // 选项文字（自动适配 2-7 字中英文清晰排版）
    const lbl = String(opt.label || '');
    const isAscii = /^[\x20-\x7E]+$/.test(lbl);
    let fs = Math.round(clamp((isAscii ? 15.5 : 17.5) * boardScale, 12.5, isAscii ? 16.5 : 18.5));
    if (lbl.length >= 6) fs = Math.max(12, fs - 2.5);
    else if (lbl.length === 5) fs = Math.max(12.5, fs - 1.5);
    ctx.font = 'bold ' + fs + 'px ' + font;
    ctx.fillStyle = isTargetLane ? '#ffffff' : '#e2e8f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, cardCx, cardTopY + cardH * 0.54, cardW - 10);

    // 当前锁定轨道上方指示三角
    if (isTargetLane && isPrimaryGate) {
      const bounce = Math.sin(game.animTime * 9) * 2.5;
      ctx.fillStyle = isRevenge ? '#fde047' : '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(cardCx, cardTopY - 4 + bounce);
      ctx.lineTo(cardCx - 6, cardTopY - 12 + bounce);
      ctx.lineTo(cardCx + 6, cardTopY - 12 + bounce);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawLowBarrier(ctx, layout, obs, font) {
  const p = project(layout, obs.lane - 1, obs.z);
  const bw = p.laneW * 0.84;
  const bh = Math.max(10, 32 * p.scale);
  const x = p.x - bw * 0.5;
  const y = p.y - bh;

  // 地面投影
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 2, bw * 0.5, 4 * p.scale + 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 两侧支撑柱
  ctx.fillStyle = '#334155';
  const legW = Math.max(3, 6 * p.scale);
  ctx.fillRect(x + 2, y + bh * 0.35, legW, bh * 0.65);
  ctx.fillRect(x + bw - legW - 2, y + bh * 0.35, legW, bh * 0.65);

  // 主警示横杠
  roundRectPath(ctx, x, y, bw, bh * 0.58, Math.max(3, 6 * p.scale));
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#1e1b4b';
  const stripeW = Math.max(6, 12 * p.scale);
  for (let sx = x - bh; sx < x + bw + bh; sx += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + stripeW, y);
    ctx.lineTo(sx + stripeW - bh * 0.5, y + bh * 0.6);
    ctx.lineTo(sx - bh * 0.5, y + bh * 0.6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 霓虹红橙描边
  roundRectPath(ctx, x, y, bw, bh * 0.58, Math.max(3, 6 * p.scale));
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = Math.max(1, 1.8 * p.scale);
  ctx.stroke();

  // 跳跃徽章（明显可跨过提示）
  if (obs.z < 0.72 && !obs.resolved) {
    const tagH = Math.max(12, 16 * p.scale);
    const tagW = Math.max(26, 36 * p.scale);
    roundRectPath(ctx, p.x - tagW * 0.5, y - tagH - 4, tagW, tagH, tagH * 0.5);
    ctx.fillStyle = 'rgba(8, 145, 178, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = 'bold ' + Math.max(8, Math.round(10 * p.scale)) + 'px ' + font;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('▲ 跃', p.x, y - tagH * 0.5 - 3.5);
  }
}

function drawTrain(ctx, layout, obs) {
  const pFront = project(layout, obs.lane - 1, obs.z);
  const pBack = project(layout, obs.lane - 1, Math.min(1.0, obs.z + 0.16));
  const fw = pFront.laneW * 0.84;
  const fh = Math.max(18, 92 * pFront.scale);
  const bw = pBack.laneW * 0.84;
  const bh = Math.max(12, 92 * pBack.scale);

  // 车顶挤压透视面
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(pBack.x - bw * 0.5, pBack.y - bh);
  ctx.lineTo(pBack.x + bw * 0.5, pBack.y - bh);
  ctx.lineTo(pFront.x + fw * 0.5, pFront.y - fh);
  ctx.lineTo(pFront.x - fw * 0.5, pFront.y - fh);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 侧面阴影面
  if (obs.lane !== 1) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    if (obs.lane === 0) {
      ctx.moveTo(pBack.x + bw * 0.5, pBack.y - bh);
      ctx.lineTo(pFront.x + fw * 0.5, pFront.y - fh);
      ctx.lineTo(pFront.x + fw * 0.5, pFront.y);
      ctx.lineTo(pBack.x + bw * 0.5, pBack.y);
    } else {
      ctx.moveTo(pBack.x - bw * 0.5, pBack.y - bh);
      ctx.lineTo(pFront.x - fw * 0.5, pFront.y - fh);
      ctx.lineTo(pFront.x - fw * 0.5, pFront.y);
      ctx.lineTo(pBack.x - bw * 0.5, pBack.y);
    }
    ctx.closePath();
    ctx.fill();
  }

  // 车头正面
  const fx = pFront.x - fw * 0.5;
  const fy = pFront.y - fh;
  roundRectPath(ctx, fx, fy, fw, fh, Math.max(4, 10 * pFront.scale));
  const bodyGrad = ctx.createLinearGradient(fx, fy, fx, pFront.y);
  bodyGrad.addColorStop(0, '#334155');
  bodyGrad.addColorStop(0.5, '#1e293b');
  bodyGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = Math.max(1.2, 2 * pFront.scale);
  ctx.stroke();

  // 挡风玻璃
  roundRectPath(ctx, fx + fw * 0.12, fy + fh * 0.18, fw * 0.76, fh * 0.34, Math.max(2, 6 * pFront.scale));
  ctx.fillStyle = '#0ea5e9';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(fx + fw * 0.18, fy + fh * 0.22, fw * 0.22, fh * 0.24);

  // 顶部 LED 线路条
  ctx.fillStyle = '#fb7185';
  ctx.fillRect(fx + fw * 0.24, fy + fh * 0.08, fw * 0.52, Math.max(2, 5 * pFront.scale));

  // 双车头远光灯
  const lr = Math.max(2.5, 6.5 * pFront.scale);
  for (const lx of [fx + fw * 0.24, fx + fw * 0.76]) {
    ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
    ctx.beginPath();
    ctx.arc(lx, fy + fh * 0.76, lr * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(lx, fy + fh * 0.76, lr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPickup(ctx, layout, pItem) {
  const laneOff = pItem.lane - 1;
  const effOff = pItem.pullT > 0 ? laneOff + (game.laneX - laneOff) * pItem.pullT : laneOff;
  const p = project(layout, effOff, pItem.z);
  const bob = Math.sin(game.animTime * 6 + pItem.id) * 4 * p.scale;
  const lift = pItem.air ? Math.max(18, 56 * p.scale) : Math.max(6, 16 * p.scale);
  const cy = p.y - lift + bob;

  // 地面阴影（帮助清晰识别高空弧线金币）
  ctx.fillStyle = pItem.air ? 'rgba(253, 224, 71, 0.32)' : 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 1, Math.max(4, 9 * p.scale), Math.max(2, 3.2 * p.scale), 0, 0, Math.PI * 2);
  ctx.fill();

  if (pItem.kind === 'magnet') {
    const r = Math.max(7, 15 * p.scale);
    ctx.fillStyle = 'rgba(244, 114, 182, 0.3)';
    ctx.beginPath();
    ctx.arc(p.x, cy, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(p.x, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = Math.max(1.5, 2.2 * p.scale);
    ctx.stroke();
    ctx.font = 'bold ' + Math.max(9, Math.round(14 * p.scale)) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🧲', p.x, cy + 1);
    return;
  }

  // 旋转霓虹金币
  const spinX = Math.max(0.28, Math.abs(Math.cos(game.animTime * 4.5 + pItem.id * 0.7)));
  const r = Math.max(5.5, 12.5 * p.scale);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
  ctx.beginPath();
  ctx.arc(p.x, cy, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(p.x, cy);
  ctx.scale(spinX, 1);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = Math.max(1, 2 * p.scale);
  ctx.stroke();
  ctx.fillStyle = '#b45309';
  ctx.fillRect(-r * 0.16, -r * 0.42, r * 0.32, r * 0.84);
  ctx.restore();
}

function drawRunnerSprite(ctx, layout) {
  const groundP = project(layout, game.laneX, 0);
  const jumpPx = game.jumpY * (layout.isCompactH ? 56 : 72);
  const hoverBob = game.jumpY > 0.04 ? 0 : Math.sin(game.runPhase * 0.85) * 3.8;
  const px = groundP.x;
  const py = groundP.y - jumpPx + hoverBob;
  const isFever = game.feverLeft > 0;
  const invBlink = game.invulnTimer > 0 && Math.floor(game.animTime * 16) % 2 === 0;
  const spriteSize = layout.isCompactH ? 112 : 134;

  // 地面接触阴影 + 悬浮滑板霓虹倒影
  const shScale = clamp(1 - game.jumpY * 0.55, 0.36, 1);
  const glowR = 44 * shScale;
  const padGlow = ctx.createRadialGradient(groundP.x, groundP.y + 4, 4, groundP.x, groundP.y + 4, glowR);
  if (isFever) {
    padGlow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
    padGlow.addColorStop(0.5, 'rgba(232, 121, 249, 0.28)');
    padGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    padGlow.addColorStop(0, 'rgba(34, 211, 238, 0.45)');
    padGlow.addColorStop(0.55, 'rgba(14, 165, 233, 0.16)');
    padGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = padGlow;
  ctx.beginPath();
  ctx.ellipse(groundP.x, groundP.y + 5, glowR, 14 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(0, 0, 0, ' + (0.58 * shScale).toFixed(2) + ')';
  ctx.beginPath();
  ctx.ellipse(groundP.x, groundP.y + 4, 30 * shScale, 9 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(px, py);
  if (invBlink) ctx.globalAlpha = 0.5;

  // 根据当前状态动态切换 3D 动作帧
  let activeSprite = RUNNER_SPRITES.ride;
  let flipX = false;
  let extraRot = game.lean * 0.28;
  let scaleX = 1;
  let scaleY = 1;

  if (game.jumpY > 0.05) {
    activeSprite = RUNNER_SPRITES.jump;
    extraRot = game.lean * 0.35;
    scaleY = 1.03;
    scaleX = 0.98;
  } else if (Math.abs(game.lean) > 0.08) {
    activeSprite = RUNNER_SPRITES.lean;
    flipX = game.lean < 0;
    extraRot = game.lean * 0.16;
  } else {
    extraRot = Math.sin(game.runPhase * 0.45) * 0.032;
    const breath = Math.sin(game.runPhase * 0.85) * 0.014;
    scaleY = 1 + breath;
    scaleX = 1 - breath * 0.6;
  }

  // Fever 狂热光环
  if (isFever) {
    const auraR = spriteSize * 0.56 + Math.sin(game.animTime * 14) * 4;
    const fAura = ctx.createRadialGradient(0, -spriteSize * 0.45, 10, 0, -spriteSize * 0.45, auraR);
    fAura.addColorStop(0, 'rgba(253, 224, 71, 0.35)');
    fAura.addColorStop(0.55, 'rgba(232, 121, 249, 0.22)');
    fAura.addColorStop(1, 'rgba(232, 121, 249, 0)');
    ctx.fillStyle = fAura;
    ctx.beginPath();
    ctx.arc(0, -spriteSize * 0.45, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 滑板下方柔和等离子推进光晕（与 3D 渲染风格自然融合）
  const thrustR = (isFever ? 22 : game.jumpY > 0.05 ? 18 : 11) + Math.sin(game.animTime * 32) * 3;
  for (const fx of [-20, 20]) {
    const tGrad = ctx.createRadialGradient(fx, 0, 1, fx, 4, thrustR);
    if (isFever) {
      tGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      tGrad.addColorStop(0.4, 'rgba(253, 224, 71, 0.55)');
      tGrad.addColorStop(1, 'rgba(232, 121, 249, 0)');
    } else {
      tGrad.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
      tGrad.addColorStop(0.42, 'rgba(34, 211, 238, 0.42)');
      tGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    }
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.ellipse(fx, 4, thrustR * 0.62, thrustR * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(extraRot);
  ctx.scale(flipX ? -scaleX : scaleX, scaleY);

  if (activeSprite.ready && activeSprite.img) {
    ctx.drawImage(
      activeSprite.img,
      -spriteSize * 0.5,
      -spriteSize + 8,
      spriteSize,
      spriteSize,
    );
  } else {
    // 解码完成前的极简占位剪影（首帧兜底）
    roundRectPath(ctx, -20, -68, 40, 62, 12);
    ctx.fillStyle = 'rgba(14, 165, 233, 0.6)';
    ctx.fill();
  }

  ctx.restore();

  // 学霸护盾球罩（独立于翻转，始终居中包裹 3D 角色）
  if (game.shield) {
    const shR = spriteSize * 0.5 + Math.sin(game.animTime * 6) * 2.5;
    ctx.save();
    ctx.translate(px, py - spriteSize * 0.44);
    const shGrad = ctx.createRadialGradient(0, -shR * 0.2, shR * 0.2, 0, 0, shR);
    shGrad.addColorStop(0, 'rgba(125, 211, 252, 0.04)');
    shGrad.addColorStop(0.75, 'rgba(56, 189, 248, 0.14)');
    shGrad.addColorStop(1, 'rgba(125, 211, 252, 0.36)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(0, 0, shR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.88)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, shR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSpeedLines(ctx, layout) {
  const isFever = game.feverLeft > 0;
  const { width, height } = layout;
  ctx.save();
  for (let i = 0; i < game.speedLines.length; i++) {
    const sl = game.speedLines[i];
    const x = sl.xFrac * width;
    const y = sl.yFrac * height;
    ctx.strokeStyle = isFever
      ? 'rgba(244, 114, 182, 0.34)'
      : 'rgba(56, 189, 248, ' + (game.hasTappedOnce ? '0.18' : '0.08') + ')';
    ctx.lineWidth = isFever ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + sl.len * (isFever ? 1.6 : 1));
    ctx.stroke();
  }
  ctx.restore();
}

function drawEffects(ctx, layout, font) {
  // 冲击波圆环
  for (let i = 0; i < game.rings.length; i++) {
    const r = game.rings[i];
    const p = project(layout, r.laneOffset, r.z);
    const alpha = clamp(r.life / r.maxLife, 0, 1);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 16, r.r, r.r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 碎裂粒子
  for (let i = 0; i < game.particles.length; i++) {
    const pt = game.particles[i];
    const p = project(layout, pt.laneOffset, pt.z);
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(p.x + pt.ox, p.y - pt.yBoost + pt.oy, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 飘分文字
  for (let i = 0; i < game.popups.length; i++) {
    const pp = game.popups[i];
    const p = project(layout, pp.laneOffset, pp.z);
    ctx.globalAlpha = clamp(pp.life / pp.maxLife, 0, 1);
    ctx.font = 'bold ' + pp.size + 'px ' + font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = 'rgba(4, 7, 18, 0.9)';
    ctx.strokeText(pp.text, p.x, p.y - pp.yBoost);
    ctx.fillStyle = pp.color;
    ctx.fillText(pp.text, p.x, p.y - pp.yBoost);
  }
  ctx.globalAlpha = 1;
}

function drawJumpButton(ctx, layout, font) {
  const b = layout.jumpBtn;
  const nearLow = game.obstacles.some(
    (o) => o.kind === 'low_barrier' && !o.resolved && o.z > 0.08 && o.z < 0.45 && o.lane === game.lane,
  );
  const pulse = nearLow ? 1 + Math.sin(game.animTime * 16) * 0.06 : 1;

  ctx.save();
  ctx.translate(b.x + b.w * 0.5, b.y + b.h * 0.5);
  ctx.scale(pulse, pulse);
  roundRectPath(ctx, -b.w * 0.5, -b.h * 0.5, b.w, b.h, b.h * 0.5);
  ctx.fillStyle = game.jumpY > 0.05
    ? 'rgba(14, 116, 144, 0.92)'
    : nearLow
      ? 'rgba(217, 119, 6, 0.92)'
      : 'rgba(15, 23, 42, 0.84)';
  ctx.fill();
  ctx.strokeStyle = nearLow ? '#fde047' : '#22d3ee';
  ctx.lineWidth = nearLow ? 2.2 : 1.5;
  ctx.stroke();
  ctx.font = 'bold ' + (layout.isCompactH ? 11.5 : 12.5) + 'px ' + font;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▲ 跃', 0, 0.5);
  ctx.restore();
}

export function drawPlayfieldWorld(ctx, layout, font) {
  drawTrackSurface(ctx, layout);
  drawSpeedLines(ctx, layout);

  // 找出最近未结算的词门，保证其永远最清晰
  let primaryGateId = -1;
  let nearestZ = 99;
  for (let i = 0; i < game.gateRows.length; i++) {
    const g = game.gateRows[i];
    if (!g.resolved && g.z < nearestZ) {
      nearestZ = g.z;
      primaryGateId = g.id;
    }
  }

  // 画家算法：按 z 从远到近统一排序绘制
  const queue = [];
  for (let i = 0; i < game.gateRows.length; i++) {
    const g = game.gateRows[i];
    if (game.ended && !g.resolved) continue;
    queue.push({ z: g.z, draw: () => drawGateRow(ctx, layout, g, font, g.id === primaryGateId) });
  }
  for (let i = 0; i < game.obstacles.length; i++) {
    const o = game.obstacles[i];
    queue.push({
      z: o.z,
      draw: () => {
        if (o.kind === 'low_barrier') drawLowBarrier(ctx, layout, o, font);
        else drawTrain(ctx, layout, o);
      },
    });
  }
  for (let i = 0; i < game.pickups.length; i++) {
    const p = game.pickups[i];
    if (!p.collected) {
      queue.push({ z: p.z, draw: () => drawPickup(ctx, layout, p) });
    }
  }
  queue.push({ z: 0, draw: () => drawRunnerSprite(ctx, layout) });

  queue.sort((a, b) => b.z - a.z);
  for (let i = 0; i < queue.length; i++) {
    queue[i].draw();
  }

  drawEffects(ctx, layout, font);

  // 轻度受击红闪 / 正确绿光边缘提示
  if (game.redFlashTimer > 0) {
    ctx.fillStyle = 'rgba(244, 63, 94, ' + (game.redFlashTimer * 0.65).toFixed(2) + ')';
    ctx.fillRect(0, 0, layout.width, layout.height);
  } else if (game.greenFlashTimer > 0) {
    ctx.fillStyle = 'rgba(52, 211, 153, ' + (game.greenFlashTimer * 0.35).toFixed(2) + ')';
    ctx.fillRect(0, 0, layout.width, layout.height);
  }

  // 底部安全压暗遮罩（放在跳跃按钮之前，保证详情页跑者与按钮始终明亮清晰）
  const vTop = layout.isDetail ? Math.round(layout.height * 0.86) : Math.round(layout.height * 0.78);
  const vGrad = ctx.createLinearGradient(0, vTop, 0, layout.height);
  vGrad.addColorStop(0, 'rgba(4, 7, 18, 0)');
  vGrad.addColorStop(0.5, 'rgba(4, 7, 18, 0.72)');
  vGrad.addColorStop(1, 'rgba(3, 5, 14, 0.96)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, vTop, layout.width, layout.height - vTop);

  if (!game.ended) {
    drawJumpButton(ctx, layout, font);
  }
}

export function drawTopHudAndPrompt(ctx, layout, font, muted, isDetail) {
  const buttons = [];
  const { left, right, w, cx, top, row1H, barY, promptY, promptH, correctionY } = layout.hud;
  const meta = getTierMeta(game.cfg.tier);
  const isFever = game.feverLeft > 0;

  // 第一行：词库段位 + 生命/护盾/进度 + 静音按钮
  const tierW = isDetail ? Math.min(116, w * 0.34) : Math.min(98, w * 0.3);
  roundRectPath(ctx, left, top, tierW, row1H, row1H * 0.5);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.fill();
  ctx.strokeStyle = meta.colorHex;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + (layout.isCompactH ? 10.5 : 11.5) + 'px ' + font;
  ctx.fillStyle = '#f8fafc';
  const tierText = (isDetail ? '▾ ' : '') + meta.shortName + ' · ' + game.level + '关';
  ctx.fillText(tierText, left + tierW * 0.5, top + row1H * 0.5 + 0.5, tierW - 10);
  if (isDetail) {
    buttons.push({ id: 'tier', x: left - 4, y: top - 4, w: tierW + 8, h: row1H + 8 });
  }

  // 右侧静音键（矢量图标，全端清晰无 Emoji 偏移）
  const muteSize = row1H;
  const muteX = right - muteSize;
  roundRectPath(ctx, muteX, top, muteSize, muteSize, muteSize * 0.5);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.fill();
  ctx.strokeStyle = muted ? 'rgba(148, 163, 184, 0.45)' : 'rgba(34, 211, 238, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  drawSpeakerIcon(ctx, muteX + muteSize * 0.5, top + muteSize * 0.5, 14, muted ? '#94a3b8' : '#22d3ee', muted);
  buttons.push({ id: 'mute', x: muteX - 4, y: top - 4, w: muteSize + 8, h: muteSize + 8 });

  // 中部状态：红心 + 护盾 + 进度 + 米数
  const midL = left + tierW + 6;
  const midR = muteX - 6;
  const midW = Math.max(80, midR - midL);
  roundRectPath(ctx, midL, top, midW, row1H, row1H * 0.5);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  let heartsStr = '';
  for (let i = 0; i < MAX_HEARTS; i++) {
    heartsStr += i < game.hearts ? '❤' : '♡';
  }
  if (game.shield) heartsStr += '🛡';
  ctx.font = 'bold ' + (layout.isCompactH ? 10.5 : 11.5) + 'px ' + font;
  ctx.fillStyle = game.shield ? '#7dd3fc' : '#fb7185';
  ctx.textAlign = 'left';
  ctx.fillText(heartsStr, midL + 9, top + row1H * 0.5 + 0.5);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e2e8f0';
  const statStr = game.stepIdx + '/' + game.cfg.steps + ' · ' + Math.floor(game.distance) + 'm';
  ctx.fillText(statStr, midR - 9, top + row1H * 0.5 + 0.5, midW * 0.58);

  // 关卡/Fever 细能量条
  const barH = 5;
  roundRectPath(ctx, left, barY, w, barH, 3);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
  ctx.fill();
  const pct = isFever
    ? clamp(game.feverLeft / FEVER_DURATION, 0, 1)
    : clamp(game.stepIdx / Math.max(1, game.cfg.steps), 0, 1);
  if (pct > 0) {
    roundRectPath(ctx, left, barY, Math.max(8, w * pct), barH, 3);
    ctx.fillStyle = isFever ? '#f472b6' : meta.colorHex;
    ctx.fill();
  }

  // 单词题干卡（高对比度深玻质感）
  if (game.question) {
    const isRev = Boolean(game.question.isRevenge);
    roundRectPath(ctx, left, promptY + 3, w, promptH, 16);
    ctx.fillStyle = 'rgba(2, 6, 20, 0.5)';
    ctx.fill();

    roundRectPath(ctx, left, promptY, w, promptH, 16);
    ctx.fillStyle = isFever
      ? 'rgba(48, 12, 74, 0.92)'
      : isRev
        ? 'rgba(54, 34, 8, 0.94)'
        : 'rgba(9, 17, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = isFever ? '#f472b6' : isRev ? '#fbbf24' : '#22d3ee';
    ctx.lineWidth = isRev || isFever ? 2.2 : 1.6;
    ctx.stroke();

    // 发音圆钮（右侧矢量图标）
    const spkR = layout.isCompactH ? 15 : 17;
    const spkCx = right - spkR - 10;
    const spkCy = promptY + promptH * 0.5;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
    ctx.beginPath();
    ctx.arc(spkCx, spkCy, spkR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawSpeakerIcon(ctx, spkCx, spkCy, 15, '#a5f3fc', false);
    buttons.push({
      id: 'speak',
      x: spkCx - spkR - 6,
      y: spkCy - spkR - 6,
      w: (spkR + 6) * 2,
      h: (spkR + 6) * 2,
    });

    // 左上角连击 / 复仇 / 磁铁微徽章
    const tagTxt = isRev
      ? '★ 错词回头杀'
      : isFever
        ? '⚡ FEVER ×2'
        : game.combo >= 2
          ? '🔥 ' + game.combo + '连击'
          : game.magnetLeft > 0
            ? '🧲 吸金'
            : '得分 ' + game.score;
    ctx.textAlign = 'left';
    ctx.font = 'bold 10.5px ' + font;
    ctx.fillStyle = isRev ? '#fde047' : isFever ? '#f5d0fe' : game.combo >= 2 ? '#fb923c' : '#94a3b8';
    ctx.fillText(tagTxt, left + 12, promptY + 14);

    // 核心大字单词 / 释义
    const txtMaxW = w - spkR * 2 - 42;
    const pTxt = String(game.question.promptText || '');
    const baseFs = game.question.mode === 'en2zh'
      ? (layout.isCompactH ? 23 : 27)
      : (layout.isCompactH ? 18 : 21);
    const fs = pTxt.length > 12 ? baseFs - 5 : pTxt.length > 9 ? baseFs - 2 : baseFs;
    ctx.textAlign = 'center';
    ctx.font = 'bold ' + fs + 'px ' + font;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(pTxt, cx - 10, promptY + promptH * 0.45, txtMaxW);

    // 音标 / 词性副标题
    ctx.font = 'bold ' + (layout.isCompactH ? 10.5 : 11.5) + 'px ' + font;
    ctx.fillStyle = isRev ? '#fde68a' : '#7dd3fc';
    ctx.fillText(game.question.promptSub || '', cx - 10, promptY + promptH - 12, txtMaxW);

    // 右侧护盾/Fever 充能进度微提示（未满时显示）
    if (!isRev && !isFever && game.combo > 0 && game.combo < FEVER_COMBO_GOAL) {
      const goalTxt = game.combo < SHIELD_COMBO_GOAL
        ? '再' + (SHIELD_COMBO_GOAL - game.combo) + '护盾'
        : '再' + (FEVER_COMBO_GOAL - game.combo) + '冲刺';
      ctx.textAlign = 'left';
      ctx.font = 'bold 9.5px ' + font;
      ctx.fillStyle = 'rgba(148,163,184,0.85)';
      ctx.fillText(goalTxt, left + 12, promptY + promptH - 11);
    }
  }

  // 答错即时纠偏条（1.7 秒）
  if (game.correctionBanner) {
    const cb = game.correctionBanner;
    const ch = 26;
    const alpha = clamp(cb.timer / 0.35, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    roundRectPath(ctx, left + 6, correctionY, w - 12, ch, 13);
    ctx.fillStyle = 'rgba(136, 19, 55, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 11.5px ' + font;
    ctx.fillStyle = '#fff1f2';
    ctx.fillText(
      '正解: ' + cb.en + ' ' + cb.ipa + ' · ' + cb.fullZh,
      cx,
      correctionY + ch * 0.5 + 0.5,
      w - 28,
    );
    ctx.restore();
  }

  // 跳跃按钮热区
  if (!game.ended) {
    buttons.push({
      id: 'jump',
      x: layout.jumpBtn.x - 6,
      y: layout.jumpBtn.y - 6,
      w: layout.jumpBtn.w + 12,
      h: layout.jumpBtn.h + 12,
    });
  }

  return buttons;
}
