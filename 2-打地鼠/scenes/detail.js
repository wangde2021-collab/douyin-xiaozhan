import {
  IELTS_START_LEVEL,
  KAOYAN_CORE_START_LEVEL,
  TIERS,
  TOTAL_LEVELS,
  getTierMeta,
} from '../data/vocab.js';
import {
  computeLayout,
  drawPlayfieldWorld,
  drawTopHudAndPrompt,
  game,
  paintFullBackground,
  startLevel,
  tickGame,
  whackHoleAt,
} from '../game/mole.js';
import { roundRectPath } from '../game/sprites.js';
import { isMuted, setMuted, speakWord, unlockAudio } from '../lib/audio.js';

const MAX_TRAIL = 20;

export function createDetail(appCtx) {
  let layout = null;
  let mode = game.ended ? 'result' : 'play'; // 'play' | 'tiers' | 'result'
  let dragId = null;
  let lastDragHole = -1;
  let trail = [];
  let buttons = [];

  function findButtonAt(p) {
    if (!p) return null;
    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b;
    }
    return null;
  }

  function swipeWhack(p) {
    if (trail.length >= MAX_TRAIL) trail.shift();
    trail.push({ x: p.x, y: p.y, t: 0 });
    const { centers, holeScale } = layout.board;
    for (let i = 0; i < centers.length; i++) {
      const c = centers[i];
      if (Math.abs(p.x - c.x) <= 48 * holeScale && Math.abs(p.y - (c.y - 16 * holeScale)) <= 42 * holeScale) {
        if (lastDragHole !== i) {
          lastDragHole = i;
          whackHoleAt(layout, p, appCtx.store);
        }
        return;
      }
    }
    lastDragHole = -1;
  }

  return {
    layout(width, height, snapshot) {
      layout = computeLayout(width, height, snapshot, true);
      dragId = null;
      lastDragHole = -1;
    },

    cancel() {
      dragId = null;
      lastDragHole = -1;
      trail = [];
    },

    playable() {
      return Boolean(layout && game.question);
    },

    update(dt) {
      const freeze = mode !== 'play';
      tickGame(dt, appCtx.store, freeze);
      if (game.ended && mode === 'play') mode = 'result';
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].t += dt;
        if (trail[i].t >= 0.25) trail.splice(i, 1);
      }
    },

    pointer(type, point, id) {
      if (!layout || !point) return false;

      if (type === 'pointerdown') {
        unlockAudio();
        const btn = findButtonAt(point);
        if (btn) {
          if (btn.id === 'mute') {
            setMuted(!isMuted());
            appCtx.store.changed();
          } else if (btn.id === 'speak' && game.question) {
            speakWord(game.question.target.en);
          } else if (btn.id === 'tier') {
            mode = mode === 'tiers' ? 'play' : 'tiers';
          } else if (btn.id === 'backPlay') {
            mode = game.ended ? 'result' : 'play';
          } else if (btn.id === 'replay') {
            const nextLv = btn.level !== undefined ? btn.level : game.won ? (game.level >= TOTAL_LEVELS ? 1 : game.level + 1) : game.level;
            startLevel(nextLv, appCtx.store);
            mode = 'play';
          } else if (btn.id === 'openTiers') {
            mode = 'tiers';
          } else if (btn.id === 'selectLv') {
            startLevel(btn.level, appCtx.store);
            mode = 'play';
          } else if (btn.id === 'randTier') {
            const meta = getTierMeta(btn.tierId);
            const lv = meta.startLevel + Math.floor(Math.random() * (meta.endLevel - meta.startLevel + 1));
            startLevel(lv, appCtx.store);
            mode = 'play';
          } else if (btn.id === 'speakWord' && btn.en) {
            speakWord(btn.en);
          }
          return true;
        }

        if (mode === 'play') {
          dragId = id;
          lastDragHole = -1;
          if (point.y >= layout.board.top && point.y <= layout.board.bottom) {
            if (trail.length >= MAX_TRAIL) trail.shift();
            trail.push({ x: point.x, y: point.y, t: 0 });
          }
          return whackHoleAt(layout, point, appCtx.store);
        }
        return false;
      }

      if (mode !== 'play' || id !== dragId) return false;
      if (type === 'pointermove') {
        if (point.y >= layout.board.top && point.y <= layout.board.bottom) {
          swipeWhack(point);
          return true;
        }
        return false;
      }
      dragId = null;
      lastDragHole = -1;
      return false;
    },

    render(ctx, canvas, dpr) {
      if (!layout) return;
      paintFullBackground(ctx, canvas, layout);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buttons = [];

      if (mode === 'play') {
        if (game.shakeTimer > 0) {
          const ox = (Math.random() - 0.5) * game.shakeAmp * 2;
          const oy = (Math.random() - 0.5) * game.shakeAmp * 1.3;
          ctx.translate(ox, oy);
        }
        drawPlayfieldWorld(ctx, layout, appCtx.font);

        // 详情页专属滑锤金光拖尾
        for (let i = 0; i < trail.length; i++) {
          const d = trail[i];
          ctx.fillStyle = 'rgba(253, 224, 71, ' + (0.65 * (1 - d.t / 0.25)).toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(d.x, d.y, 12 * (1 - d.t * 2), 0, Math.PI * 2);
          ctx.fill();
        }

        buttons = drawTopHudAndPrompt(ctx, layout, appCtx.font, isMuted());

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 11px ' + appCtx.font;
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.fillText('支持点击或按住滑锤连敲 · 点左上角切换考研/雅思', layout.board.cx, layout.botLimit - 30, layout.hud.w);
        return;
      }

      if (mode === 'tiers') {
        drawTierPicker(ctx, layout, appCtx.font, buttons);
        return;
      }

      drawResultView(ctx, layout, appCtx.font, buttons);
    },
  };
}

function drawTierPicker(ctx, layout, font, buttons) {
  const { left, w } = layout.hud;
  const topY = layout.topLimit + 4;
  const botY = layout.botLimit - 10;
  const cardH = Math.min(540, botY - topY);

  roundRectPath(ctx, left, topY + 4, w, cardH, 20);
  ctx.fillStyle = 'rgba(6, 18, 12, 0.45)';
  ctx.fill();
  roundRectPath(ctx, left, topY, w, cardH, 20);
  ctx.fillStyle = '#fffaf0';
  ctx.fill();
  ctx.strokeStyle = '#ff8a3d';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 18px ' + font;
  ctx.fillStyle = '#24304a';
  ctx.fillText('选择词库与段位 (全 8,073 词)', left + w * 0.5, topY + 26);

  let y = topY + 50;
  const rowW = w - 24;
  const rx = left + 12;

  for (let i = 0; i < TIERS.length; i++) {
    const t = TIERS[i];
    const hasQuick = t.id === 'kaoyan' || t.id === 'ielts';
    const rh = hasQuick ? 92 : 64;
    const savedLv = Math.max(t.startLevel, Math.min(t.endLevel, game.tierProgress[t.id] || t.startLevel));
    const isCur = game.cfg.tier === t.id;

    roundRectPath(ctx, rx, y, rowW, rh, 14);
    ctx.fillStyle = isCur ? '#fff1da' : '#ffffff';
    ctx.fill();
    ctx.strokeStyle = isCur ? '#ff8a3d' : 'rgba(36,48,74,0.12)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = t.colorHex;
    ctx.beginPath();
    ctx.arc(rx + 14, y + 22, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.font = 'bold 14.5px ' + font;
    ctx.fillStyle = '#24304a';
    ctx.fillText(t.name, rx + 26, y + 22);

    ctx.font = 'bold 11px ' + font;
    ctx.fillStyle = '#7c8599';
    ctx.fillText(t.subtitle, rx + 14, y + 43, rowW - 110);

    const bw = 88;
    const bh = 34;
    const bx = rx + rowW - bw - 8;
    const by = y + 10;
    roundRectPath(ctx, bx, by + 2, bw, bh, 11);
    ctx.fillStyle = '#c2540c';
    ctx.fill();
    roundRectPath(ctx, bx, by, bw, bh, 11);
    ctx.fillStyle = '#ff8a3d';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px ' + font;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('进第' + savedLv + '关', bx + bw * 0.5, by + bh * 0.5);
    buttons.push({ id: 'selectLv', level: savedLv, x: bx - 4, y: by - 5, w: bw + 8, h: 44 });

    if (t.id === 'kaoyan') {
      const qy = y + 56;
      const q1 = { id: 'selectLv', level: t.startLevel, label: '基础(11关)', bg: '#f59e0b', x: rx + 10, w: 80 };
      const q2 = { id: 'selectLv', level: KAOYAN_CORE_START_LEVEL, label: '必考(261关)', bg: '#ea580c', x: rx + 96, w: 88 };
      const q3 = { id: 'randTier', tierId: 'kaoyan', label: '随机1关', bg: '#24304a', x: rx + 190, w: Math.min(76, rowW - 198) };
      for (const q of [q1, q2, q3]) {
        roundRectPath(ctx, q.x, qy, q.w, 28, 9);
        ctx.fillStyle = q.bg;
        ctx.fill();
        ctx.font = 'bold 11px ' + font;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(q.label, q.x + q.w * 0.5, qy + 14);
        buttons.push({ ...q, y: qy - 8, h: 44 });
      }
    } else if (t.id === 'ielts') {
      const qy = y + 56;
      const q1 = { id: 'selectLv', level: IELTS_START_LEVEL, label: '第1课(447关)', bg: '#9333ea', x: rx + 10, w: 96 };
      const q2 = { id: 'randTier', tierId: 'ielts', label: '随机1关', bg: '#24304a', x: rx + 112, w: 84 };
      for (const q of [q1, q2]) {
        roundRectPath(ctx, q.x, qy, q.w, 28, 9);
        ctx.fillStyle = q.bg;
        ctx.fill();
        ctx.font = 'bold 11px ' + font;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(q.label, q.x + q.w * 0.5, qy + 14);
        buttons.push({ ...q, y: qy - 8, h: 44 });
      }
    }
    y += rh + 8;
  }

  const backW = rowW;
  const backH = 44;
  const backY = topY + cardH - backH - 12;
  roundRectPath(ctx, rx, backY, backW, backH, 13);
  ctx.fillStyle = '#24304a';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = 'bold 14.5px ' + font;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('返回游戏画面', left + w * 0.5, backY + backH * 0.5);
  buttons.push({ id: 'backPlay', x: rx, y: backY, w: backW, h: backH });
}

function drawResultView(ctx, layout, font, buttons) {
  const { left, w } = layout.hud;
  const topY = layout.topLimit + 4;
  const botY = layout.botLimit - 10;
  const cardH = Math.min(540, botY - topY);

  roundRectPath(ctx, left, topY + 4, w, cardH, 20);
  ctx.fillStyle = 'rgba(6, 18, 12, 0.45)';
  ctx.fill();
  roundRectPath(ctx, left, topY, w, cardH, 20);
  ctx.fillStyle = '#fffaf0';
  ctx.fill();
  ctx.strokeStyle = game.won ? '#22c55e' : '#ff8a3d';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const cx = left + w * 0.5;
  const meta = getTierMeta(game.cfg.tier);
  const acc = game.attempts > 0 ? Math.round((game.hits / game.attempts) * 100) : 100;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px ' + font;
  ctx.fillStyle = game.won ? '#15803d' : '#e11d48';
  ctx.fillText(game.won ? '★ 第 ' + game.level + ' 关过关！' : '⏱ ' + game.reasonText, cx, topY + 28);

  ctx.font = 'bold 12px ' + font;
  ctx.fillStyle = '#64748b';
  ctx.fillText(meta.name + ' · 准确率 ' + acc + '% · 最高 ' + game.bestScore, cx, topY + 50, w - 24);

  // 段位进度条卡（展示本路线进度，充实结算卡中部信息）
  const rx = left + 12;
  const rw = w - 24;
  roundRectPath(ctx, rx, topY + 66, rw, 50, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(36,48,74,0.1)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const cols = [
    { val: String(game.score), lbl: '本局得分', c: '#24304a' },
    { val: '×' + game.maxCombo, lbl: '最高连击', c: '#ff7a22' },
    { val: game.wrongWords.length + ' 词', lbl: '失误词', c: '#e11d48' },
  ];
  for (let i = 0; i < cols.length; i++) {
    const colX = rx + rw * ((i + 0.5) / 3);
    ctx.font = 'bold 16px ' + font;
    ctx.fillStyle = cols[i].c;
    ctx.fillText(cols[i].val, colX, topY + 84);
    ctx.font = 'bold 10.5px ' + font;
    ctx.fillStyle = '#7c8599';
    ctx.fillText(cols[i].lbl, colX, topY + 104);
  }

  // 路线段位进度条
  const tierTotal = Math.max(1, meta.endLevel - meta.startLevel + 1);
  const tierDone = Math.max(1, Math.min(tierTotal, game.level - meta.startLevel + 1));
  const tierPct = tierDone / tierTotal;
  const progY = topY + 124;
  roundRectPath(ctx, rx, progY, rw, 34, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(36,48,74,0.1)';
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = 'bold 11.5px ' + font;
  ctx.fillStyle = '#24304a';
  ctx.fillText(meta.shortName + '路线进度：第 ' + tierDone + '/' + tierTotal + ' 关', rx + 10, progY + 12, rw - 72);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff7a22';
  ctx.fillText(Math.round(tierPct * 100) + '%', rx + rw - 10, progY + 12);
  roundRectPath(ctx, rx + 10, progY + 23, rw - 20, 5, 2.5);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  roundRectPath(ctx, rx + 10, progY + 23, Math.max(8, (rw - 20) * tierPct), 5, 2.5);
  ctx.fillStyle = meta.colorHex;
  ctx.fill();

  // 中部词汇回顾区（错词少或零失误时，顺接本关已答对词汇并支持点击发音，避免中部大片留白）
  const maxSlots = Math.max(1, Math.floor((cardH - 294) / 46));
  const wrongShown = game.wrongWords.slice(0, maxSlots);
  const wrongSet = new Set(game.wrongWords.map((wItem) => wItem.en));
  const masteredPool = (game.correctWords || []).filter((wItem) => !wrongSet.has(wItem.en));
  let curY = progY + 48;

  if (wrongShown.length > 0) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px ' + font;
    ctx.fillStyle = '#24304a';
    ctx.fillText('📖 错词速记（点击播放英文发音）', rx, curY);
    curY += 14;
    for (let i = 0; i < wrongShown.length; i++) {
      const item = wrongShown[i];
      const ry = curY + i * 44;
      roundRectPath(ctx, rx, ry, rw, 40, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(225,29,72,0.22)';
      ctx.stroke();

      ctx.fillStyle = '#ff8a3d';
      ctx.beginPath();
      ctx.arc(rx + 18, ry + 20, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = 'bold 10.5px ' + font;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('🔊', rx + 18, ry + 20.5);

      ctx.textAlign = 'left';
      ctx.font = 'bold 13.5px ' + font;
      ctx.fillStyle = '#1e293b';
      ctx.fillText(item.en + ' ' + (item.ipa || ''), rx + 34, ry + 20, rw * 0.45);

      ctx.textAlign = 'right';
      ctx.font = 'bold 12px ' + font;
      ctx.fillStyle = '#e11d48';
      ctx.fillText(item.pos + ' ' + item.fullZh, rx + rw - 10, ry + 20, rw * 0.42);
      buttons.push({ id: 'speakWord', en: item.en, x: rx, y: ry, w: rw, h: 40 });
    }
    curY += wrongShown.length * 44 + 8;
  } else {
    roundRectPath(ctx, rx, curY - 4, rw, 36, 10);
    ctx.fillStyle = '#ecfdf5';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = 'bold 13.5px ' + font;
    ctx.fillStyle = '#059669';
    ctx.fillText('✨ 本关零失误！手速与词汇表现超赞', cx, curY + 14);
    curY += 44;
  }

  const remainPx = topY + cardH - 110 - curY;
  const masteredSlots = Math.floor((remainPx - 16) / 44);
  if (masteredSlots > 0 && masteredPool.length > 0) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px ' + font;
    ctx.fillStyle = '#0f766e';
    ctx.fillText('✅ 本关答对词汇（点击复习发音）', rx, curY);
    curY += 14;
    const shownOk = masteredPool.slice(0, masteredSlots);
    for (let i = 0; i < shownOk.length; i++) {
      const item = shownOk[i];
      const ry = curY + i * 44;
      roundRectPath(ctx, rx, ry, rw, 40, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(22,163,74,0.2)';
      ctx.stroke();

      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(rx + 18, ry + 20, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = 'bold 10.5px ' + font;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('🔊', rx + 18, ry + 20.5);

      ctx.textAlign = 'left';
      ctx.font = 'bold 13.5px ' + font;
      ctx.fillStyle = '#1e293b';
      ctx.fillText(item.en + ' ' + (item.ipa || ''), rx + 34, ry + 20, rw * 0.45);

      ctx.textAlign = 'right';
      ctx.font = 'bold 12px ' + font;
      ctx.fillStyle = '#15803d';
      ctx.fillText(item.pos + ' ' + item.fullZh, rx + rw - 10, ry + 20, rw * 0.42);
      buttons.push({ id: 'speakWord', en: item.en, x: rx, y: ry, w: rw, h: 40 });
    }
  }

  // 底部按钮区（全满足 >= 88×88 设计尺寸热区）
  const btnAreaTop = topY + cardH - 104;
  roundRectPath(ctx, rx, btnAreaTop + 3, rw, 44, 13);
  ctx.fillStyle = game.won ? '#15803d' : '#c2540c';
  ctx.fill();
  roundRectPath(ctx, rx, btnAreaTop, rw, 44, 13);
  ctx.fillStyle = game.won ? '#22c55e' : '#ff8a3d';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = 'bold 15.5px ' + font;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(game.won ? '下一关 (第 ' + Math.min(TOTAL_LEVELS, game.level + 1) + ' 关) →' : '再来这一关', cx, btnAreaTop + 22);
  buttons.push({ id: 'replay', x: rx, y: btnAreaTop, w: rw, h: 46 });

  const tierBtnY = btnAreaTop + 52;
  roundRectPath(ctx, rx, tierBtnY, rw, 44, 13);
  ctx.fillStyle = '#24304a';
  ctx.fill();
  ctx.font = 'bold 13.5px ' + font;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('切换词库与段位（中学 / 考研 / 雅思）', cx, tierBtnY + 22, rw - 24);
  buttons.push({ id: 'openTiers', x: rx, y: tierBtnY, w: rw, h: 44 });
}
