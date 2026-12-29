import {
  getTierMeta,
  IELTS_START_LEVEL,
  KAOYAN_CORE_START_LEVEL,
  TIERS,
  TOTAL_LEVELS,
} from '../data/vocab.js';
import {
  drawPlayfieldWorld,
  drawSpeakerIcon,
  drawTopHudAndPrompt,
  paintFullBackground,
  roundRectPath,
} from '../game/renderer.js';
import {
  computeLayout,
  game,
  getLaneFromPoint,
  shiftLane,
  startLevel,
  switchToLane,
  tickGame,
  triggerJump,
} from '../game/runner.js';
import { isMuted, setMuted, speakWord, unlockAudio } from '../lib/audio.js';

export function createDetail(appCtx) {
  let layout = null;
  let mode = game.ended ? 'result' : 'play'; // 'play' | 'tiers' | 'result'
  let gesture = null;
  let buttons = [];

  function findButtonAt(p) {
    if (!p) return null;
    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b;
    }
    return null;
  }

  return {
    layout(width, height, snapshot) {
      layout = computeLayout(width, height, snapshot, true);
      gesture = null;
    },

    cancel() {
      gesture = null;
    },

    playable() {
      return Boolean(layout && game.question);
    },

    update(dt) {
      const freeze = mode !== 'play';
      tickGame(dt, appCtx.store, freeze);
      if (game.ended && mode === 'play') mode = 'result';
    },

    handleKey(code) {
      if (mode === 'result') {
        if (code === 'KeyR' || code === 'Enter' || code === 'Space') {
          const nextLv = game.won ? Math.min(TOTAL_LEVELS, game.level + 1) : game.level;
          startLevel(nextLv, appCtx.store);
          mode = 'play';
          return true;
        }
        return false;
      }
      if (mode !== 'play') return false;
      if (code === 'ArrowLeft' || code === 'KeyA') return shiftLane(-1, appCtx.store);
      if (code === 'ArrowRight' || code === 'KeyD') return shiftLane(1, appCtx.store);
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') return triggerJump(appCtx.store);
      return false;
    },

    pointer(type, point, id, ev) {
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
          } else if (btn.id === 'jump') {
            return triggerJump(appCtx.store);
          } else if (btn.id === 'tier') {
            mode = mode === 'tiers' ? 'play' : 'tiers';
          } else if (btn.id === 'backPlay') {
            mode = game.ended ? 'result' : 'play';
          } else if (btn.id === 'replay') {
            const nextLv =
              btn.level !== undefined
                ? btn.level
                : game.won
                  ? game.level >= TOTAL_LEVELS
                    ? 1
                    : game.level + 1
                  : game.level;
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

        if (mode === 'play' && point.y >= layout.track.playTop - 6 && point.y <= layout.botLimit) {
          gesture = {
            id,
            x: point.x,
            y: point.y,
            t: (ev && ev.timeStamp) || Date.now(),
            swiped: false,
          };
          return false;
        }
        return false;
      }

      if (mode !== 'play' || !gesture || gesture.id !== id) return false;

      if (type === 'pointermove') {
        if (gesture.swiped) return false;
        const dx = point.x - gesture.x;
        const dy = point.y - gesture.y;
        if (Math.hypot(dx, dy) >= 26) {
          gesture.swiped = true;
          if (dy < -24 && Math.abs(dy) > Math.abs(dx)) {
            return triggerJump(appCtx.store);
          }
          if (Math.abs(dx) >= Math.abs(dy)) {
            return shiftLane(dx > 0 ? 1 : -1, appCtx.store);
          }
        }
        return false;
      }

      if (type === 'pointerup') {
        const g = gesture;
        gesture = null;
        const elapsed = ((ev && ev.timeStamp) || Date.now()) - g.t;
        if (!g.swiped && elapsed < 420) {
          const lane = getLaneFromPoint(layout, point.x);
          return switchToLane(lane, appCtx.store);
        }
        return false;
      }

      gesture = null;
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
        buttons = drawTopHudAndPrompt(ctx, layout, appCtx.font, isMuted(), true);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 11px ' + appCtx.font;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
        ctx.fillText(
          '点击或左右滑变道 · 上滑或点 ▲ 跳跃 · 左上角切词库',
          layout.track.cx,
          layout.bannerY,
          layout.hud.w,
        );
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
  const { left, w, cx } = layout.hud;
  const botY = layout.botLimit - 12;
  const availH = botY - (layout.topLimit + 6);
  const cardH = Math.min(462, availH);
  const topY = layout.topLimit + 6 + Math.max(0, Math.round((availH - cardH) * 0.4));

  roundRectPath(ctx, left, topY + 5, w, cardH, 20);
  ctx.fillStyle = 'rgba(2, 6, 20, 0.6)';
  ctx.fill();
  roundRectPath(ctx, left, topY, w, cardH, 20);
  ctx.fillStyle = 'rgba(9, 15, 38, 0.96)';
  ctx.fill();
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 18px ' + font;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('选择高校实景词库线路（8,073 词）', cx, topY + 28, w - 20);

  let y = topY + 54;
  const rowW = w - 24;
  const rx = left + 12;

  for (let i = 0; i < TIERS.length; i++) {
    const t = TIERS[i];
    const hasQuick = t.id === 'kaoyan' || t.id === 'ielts';
    const rh = hasQuick ? 92 : 64;
    const savedLv = Math.max(t.startLevel, Math.min(t.endLevel, game.tierProgress[t.id] || t.startLevel));
    const isCur = game.cfg.tier === t.id;

    roundRectPath(ctx, rx, y, rowW, rh, 14);
    ctx.fillStyle = isCur ? 'rgba(14, 116, 144, 0.25)' : 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = isCur ? t.colorHex : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = isCur ? 1.8 : 1.2;
    ctx.stroke();

    ctx.fillStyle = t.colorHex;
    ctx.beginPath();
    ctx.arc(rx + 14, y + 22, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.font = 'bold 14.5px ' + font;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(t.name, rx + 26, y + 22);

    ctx.font = 'bold 11px ' + font;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(t.subtitle, rx + 14, y + 43, rowW - 110);

    const bw = 88;
    const bh = 34;
    const bx = rx + rowW - bw - 8;
    const by = y + 10;
    roundRectPath(ctx, bx, by + 2, bw, bh, 11);
    ctx.fillStyle = '#0369a1';
    ctx.fill();
    roundRectPath(ctx, bx, by, bw, bh, 11);
    ctx.fillStyle = '#0ea5e9';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px ' + font;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('进第' + savedLv + '关', bx + bw * 0.5, by + bh * 0.5);
    buttons.push({ id: 'selectLv', level: savedLv, x: bx - 4, y: by - 5, w: bw + 8, h: 44 });

    if (t.id === 'kaoyan') {
      const qy = y + 56;
      const q1 = { id: 'selectLv', level: t.startLevel, label: '基础(11关)', bg: '#d97706', x: rx + 10, w: 80 };
      const q2 = { id: 'selectLv', level: KAOYAN_CORE_START_LEVEL, label: '必考(261关)', bg: '#ea580c', x: rx + 96, w: 88 };
      const q3 = { id: 'randTier', tierId: 'kaoyan', label: '随机1关', bg: '#334155', x: rx + 190, w: Math.min(76, rowW - 198) };
      for (const q of [q1, q2, q3]) {
        roundRectPath(ctx, q.x, qy, q.w, 28, 9);
        ctx.fillStyle = q.bg;
        ctx.fill();
        ctx.font = 'bold 11px ' + font;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(q.label, q.x + q.w * 0.5, qy + 14);
        buttons.push({ ...q, y: qy - 6, h: 40 });
      }
    } else if (t.id === 'ielts') {
      const qy = y + 56;
      const q1 = { id: 'selectLv', level: IELTS_START_LEVEL, label: '第1课(447关)', bg: '#7e22ce', x: rx + 10, w: 96 };
      const q2 = { id: 'randTier', tierId: 'ielts', label: '随机1关', bg: '#334155', x: rx + 112, w: 84 };
      for (const q of [q1, q2]) {
        roundRectPath(ctx, q.x, qy, q.w, 28, 9);
        ctx.fillStyle = q.bg;
        ctx.fill();
        ctx.font = 'bold 11px ' + font;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(q.label, q.x + q.w * 0.5, qy + 14);
        buttons.push({ ...q, y: qy - 6, h: 40 });
      }
    }
    y += rh + 8;
  }

  const backW = rowW;
  const backH = 44;
  const backY = topY + cardH - backH - 12;
  roundRectPath(ctx, rx, backY, backW, backH, 13);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = 'bold 14.5px ' + font;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('返回跑酷画面', cx, backY + backH * 0.5);
  buttons.push({ id: 'backPlay', x: rx, y: backY, w: backW, h: backH });
}

function drawResultView(ctx, layout, font, buttons) {
  const { left, w, cx } = layout.hud;
  const topY = layout.topLimit + 6;
  const botY = layout.botLimit - 12;
  const cardH = Math.min(560, botY - topY);

  roundRectPath(ctx, left, topY + 5, w, cardH, 20);
  ctx.fillStyle = 'rgba(2, 6, 20, 0.6)';
  ctx.fill();
  roundRectPath(ctx, left, topY, w, cardH, 20);
  ctx.fillStyle = 'rgba(9, 15, 38, 0.96)';
  ctx.fill();
  ctx.strokeStyle = game.won ? '#34d399' : '#fb7185';
  ctx.lineWidth = 2;
  ctx.stroke();

  const meta = getTierMeta(game.cfg.tier);
  const acc = game.attempts > 0 ? Math.round((game.hits / game.attempts) * 100) : 100;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px ' + font;
  ctx.fillStyle = game.won ? '#6ee7b7' : '#fda4af';
  ctx.fillText(game.won ? '★ 第 ' + game.level + ' 关冲刺通关！' : '⚡ ' + game.reasonText, cx, topY + 30, w - 20);

  ctx.font = 'bold 11.5px ' + font;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    meta.name + ' · 正确率 ' + acc + '% · 最高 ' + game.bestScore,
    cx,
    topY + 52,
    w - 24,
  );

  // 数据统计 4 格
  const rx = left + 12;
  const rw = w - 24;
  roundRectPath(ctx, rx, topY + 68, rw, 52, 12);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const cols = [
    { val: String(game.score), lbl: '得分', c: '#f8fafc' },
    { val: Math.floor(game.distance) + 'm', lbl: '里程', c: '#22d3ee' },
    { val: '×' + game.maxCombo, lbl: '最高连击', c: '#fbbf24' },
    { val: game.wrongWords.length + ' 词', lbl: '失误词', c: '#fb7185' },
  ];
  for (let i = 0; i < cols.length; i++) {
    const colX = rx + rw * ((i + 0.5) / cols.length);
    ctx.font = 'bold 15px ' + font;
    ctx.fillStyle = cols[i].c;
    ctx.fillText(cols[i].val, colX, topY + 86);
    ctx.font = 'bold 10px ' + font;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(cols[i].lbl, colX, topY + 106);
  }

  // 线路进度条
  const tierTotal = Math.max(1, meta.endLevel - meta.startLevel + 1);
  const tierDone = Math.max(1, Math.min(tierTotal, game.level - meta.startLevel + 1));
  const tierPct = tierDone / tierTotal;
  const progY = topY + 128;
  roundRectPath(ctx, rx, progY, rw, 34, 10);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = 'bold 11.5px ' + font;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(meta.shortName + '线路进度：第 ' + tierDone + '/' + tierTotal + ' 关', rx + 10, progY + 12, rw - 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = meta.colorHex;
  ctx.fillText(Math.round(tierPct * 100) + '%', rx + rw - 10, progY + 12);
  roundRectPath(ctx, rx + 10, progY + 23, rw - 20, 5, 2.5);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  roundRectPath(ctx, rx + 10, progY + 23, Math.max(8, (rw - 20) * tierPct), 5, 2.5);
  ctx.fillStyle = meta.colorHex;
  ctx.fill();

  // 错词速记卡（点击朗读）
  const maxSlots = Math.max(1, Math.floor((cardH - 300) / 44));
  const wrongShown = game.wrongWords.slice(0, maxSlots);
  const wrongSet = new Set(game.wrongWords.map((item) => item.en));
  const masteredPool = (game.correctWords || []).filter((item) => !wrongSet.has(item.en));
  let curY = progY + 48;

  if (wrongShown.length > 0) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px ' + font;
    ctx.fillStyle = '#fda4af';
    ctx.fillText('📖 本局错词速记（点击播放发音）', rx, curY);
    curY += 14;
    for (let i = 0; i < wrongShown.length; i++) {
      const item = wrongShown[i];
      const ry = curY + i * 44;
      roundRectPath(ctx, rx, ry, rw, 39, 10);
      ctx.fillStyle = 'rgba(136, 19, 55, 0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(rx + 18, ry + 19.5, 10.5, 0, Math.PI * 2);
      ctx.fill();
      drawSpeakerIcon(ctx, rx + 18, ry + 19.5, 11.5, '#ffffff', false);

      ctx.textAlign = 'left';
      ctx.font = 'bold 13px ' + font;
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(item.en + ' ' + (item.ipa || ''), rx + 34, ry + 19.5, rw * 0.46);

      ctx.textAlign = 'right';
      ctx.font = 'bold 12px ' + font;
      ctx.fillStyle = '#fda4af';
      ctx.fillText(item.pos + ' ' + item.fullZh, rx + rw - 10, ry + 19.5, rw * 0.4);
      buttons.push({ id: 'speakWord', en: item.en, x: rx, y: ry, w: rw, h: 39 });
    }
    curY += wrongShown.length * 44 + 8;
  } else {
    roundRectPath(ctx, rx, curY - 4, rw, 36, 10);
    ctx.fillStyle = 'rgba(6, 78, 59, 0.45)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px ' + font;
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText('✨ 本关零失误！反应速度与词感拉满', cx, curY + 14);
    curY += 44;
  }

  const remainPx = topY + cardH - 110 - curY;
  const masteredSlots = Math.floor((remainPx - 16) / 44);
  if (masteredSlots > 0 && masteredPool.length > 0) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px ' + font;
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText('✅ 已攻克词汇（点击复听发音）', rx, curY);
    curY += 14;
    const shownOk = masteredPool.slice(0, masteredSlots);
    for (let i = 0; i < shownOk.length; i++) {
      const item = shownOk[i];
      const ry = curY + i * 44;
      roundRectPath(ctx, rx, ry, rw, 39, 10);
      ctx.fillStyle = 'rgba(6, 78, 59, 0.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(rx + 18, ry + 19.5, 10.5, 0, Math.PI * 2);
      ctx.fill();
      drawSpeakerIcon(ctx, rx + 18, ry + 19.5, 11.5, '#ffffff', false);

      ctx.textAlign = 'left';
      ctx.font = 'bold 13px ' + font;
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(item.en + ' ' + (item.ipa || ''), rx + 34, ry + 19.5, rw * 0.46);

      ctx.textAlign = 'right';
      ctx.font = 'bold 12px ' + font;
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText(item.pos + ' ' + item.fullZh, rx + rw - 10, ry + 19.5, rw * 0.4);
      buttons.push({ id: 'speakWord', en: item.en, x: rx, y: ry, w: rw, h: 39 });
    }
  }

  // 底部按钮区
  const btnAreaTop = topY + cardH - 104;
  roundRectPath(ctx, rx, btnAreaTop + 3, rw, 44, 13);
  ctx.fillStyle = game.won ? '#047857' : '#0369a1';
  ctx.fill();
  roundRectPath(ctx, rx, btnAreaTop, rw, 44, 13);
  ctx.fillStyle = game.won ? '#10b981' : '#0ea5e9';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = 'bold 15.5px ' + font;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    game.won ? '下一关 (第 ' + Math.min(TOTAL_LEVELS, game.level + 1) + ' 关) →' : '再来这一关',
    cx,
    btnAreaTop + 22,
  );
  buttons.push({ id: 'replay', x: rx, y: btnAreaTop, w: rw, h: 46 });

  const tierBtnY = btnAreaTop + 52;
  roundRectPath(ctx, rx, tierBtnY, rw, 44, 13);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = 'bold 13.5px ' + font;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('切换词库与段位（中学 / 四六级 / 考研 / 雅思）', cx, tierBtnY + 22, rw - 20);
  buttons.push({ id: 'openTiers', x: rx, y: tierBtnY, w: rw, h: 44 });
}
