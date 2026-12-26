import {
  IELTS_START_LEVEL,
  KAOYAN_CORE_START_LEVEL,
  TIERS,
  TOTAL_LEVELS,
  getTierMeta,
} from '../data/vocab.js';
import {
  computeLayout,
  drawRiverWorld,
  drawTopHudAndPrompt,
  game,
  jumpToPadAt,
  paintFullBackground,
  startLevel,
  startRandomChallenge,
  tickGame,
} from '../game/frog.js';
import { roundRectPath } from '../game/sprites.js';
import { isMuted, setMuted, speakWord, unlockAudio } from '../lib/audio.js';

export function createDetail(appCtx) {
  let layout = null;
  let mode = game.ended ? 'result' : 'play'; // 'play' | 'tiers' | 'result'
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
    },

    cancel() {},

    playable() {
      return Boolean(layout && game.question);
    },

    update(dt) {
      const freeze = mode !== 'play';
      tickGame(dt, appCtx.store, freeze, layout);
      if (game.ended && mode === 'play') mode = 'result';
    },

    pointer(type, point) {
      if (!layout || !point || type !== 'pointerdown') return false;
      unlockAudio();

      const btn = findButtonAt(point);
      if (btn) {
        if (btn.id === 'mute') {
          setMuted(!isMuted());
          appCtx.store.changed();
          return true;
        }
        if (btn.id === 'speak' && game.question) {
          speakWord(game.question.target.en);
          return true;
        }
        if (btn.id === 'tier') {
          mode = mode === 'tiers' ? (game.ended ? 'result' : 'play') : 'tiers';
          return true;
        }
        if (btn.id === 'backPlay') {
          mode = game.ended ? 'result' : 'play';
          return true;
        }
        if (btn.id === 'replay') {
          const nextLv = game.won ? game.level + 1 : game.level;
          startLevel(nextLv, appCtx.store, layout);
          mode = 'play';
          return true;
        }
        if (btn.id === 'openTiers') {
          mode = 'tiers';
          return true;
        }
        if (btn.id === 'jumpLv' && typeof btn.level === 'number') {
          startLevel(btn.level, appCtx.store, layout);
          mode = 'play';
          return true;
        }
        if (btn.id === 'randomLv') {
          startRandomChallenge(appCtx.store, layout);
          mode = 'play';
          return true;
        }
        if (btn.id === 'speakWrong' && btn.word) {
          speakWord(btn.word);
          return true;
        }
      }

      if (mode === 'play' && !game.ended) {
        return jumpToPadAt(layout, point, appCtx.store);
      }
      return false;
    },

    render(ctx, canvas, dpr) {
      if (!layout) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      paintFullBackground(ctx, layout);
      drawRiverWorld(ctx, layout, appCtx.font);
      buttons = drawTopHudAndPrompt(ctx, layout, appCtx.font, {
        isDetail: true,
        muted: isMuted(),
      });

      if (mode === 'tiers') {
        renderTierPicker(ctx);
      } else if (mode === 'result') {
        renderResultOverlay(ctx);
      }

      ctx.restore();
    },
  };

  function renderTierPicker(ctx) {
    ctx.fillStyle = 'rgba(2, 16, 23, 0.78)';
    ctx.fillRect(0, 0, layout.width, layout.height);

    const cardW = Math.min(344, layout.riverRight - layout.riverLeft);
    const cardH = Math.min(440, layout.safeBottom - layout.safeTop - 28);
    const cardX = layout.riverLeft + (layout.riverRight - layout.riverLeft - cardW) / 2;
    const cardY = layout.safeTop + (layout.safeBottom - layout.safeTop - cardH) / 2 - 8;

    roundRectPath(ctx, cardX, cardY, cardW, cardH, 20);
    ctx.fillStyle = 'rgba(6, 28, 36, 0.97)';
    ctx.fill();
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `800 18px ${appCtx.font}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('选择词库或直达关卡', cardX + 18, cardY + 28);

    const closeW = 58;
    const closeH = 28;
    const closeX = cardX + cardW - closeW - 14;
    const closeY = cardY + 14;
    roundRectPath(ctx, closeX, closeY, closeW, closeH, 10);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.fill();
    ctx.font = `700 12px ${appCtx.font}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('返回', closeX + closeW / 2, closeY + closeH / 2 + 0.5);
    buttons.push({ id: 'backPlay', x: closeX, y: closeY, w: closeW, h: closeH });

    const presets = [
      { label: '中学高频', sub: getTierMeta('school').subtitle, lv: 1, color: TIERS[0].colorHex },
      { label: '四六级核心', sub: getTierMeta('cet').subtitle, lv: 6, color: TIERS[1].colorHex },
      {
        label: '考研基础段 (11–260)',
        sub: `共 250 关 · 已通关 ${game.tierProgress.kaoyan || 0} 关`,
        lv: 11,
        color: TIERS[2].colorHex,
      },
      {
        label: '考研必考段 (261–446)',
        sub: `直达第 ${KAOYAN_CORE_START_LEVEL} 关 · 共 186 关核心高频`,
        lv: KAOYAN_CORE_START_LEVEL,
        color: '#fb923c',
      },
      {
        label: '雅思真经 (447–809)',
        sub: `直达第 ${IELTS_START_LEVEL} 关 · 共 ${TOTAL_LEVELS - IELTS_START_LEVEL + 1} 关课程顺序`,
        lv: IELTS_START_LEVEL,
        color: TIERS[3].colorHex,
      },
    ];

    let rowY = cardY + 56;
    const rowH = 58;
    for (let i = 0; i < presets.length; i++) {
      const p = presets[i];
      const rx = cardX + 16;
      const rw = cardW - 32;
      const isCurrent =
        (p.lv === 1 && game.tier === 'school') ||
        (p.lv === 6 && game.tier === 'cet') ||
        (p.lv === 11 && game.tier === 'kaoyan' && game.level < KAOYAN_CORE_START_LEVEL) ||
        (p.lv === KAOYAN_CORE_START_LEVEL && game.level >= KAOYAN_CORE_START_LEVEL && game.tier === 'kaoyan') ||
        (p.lv === IELTS_START_LEVEL && game.tier === 'ielts');

      roundRectPath(ctx, rx, rowY, rw, rowH - 8, 12);
      ctx.fillStyle = isCurrent ? 'rgba(13, 74, 70, 0.92)' : 'rgba(15, 36, 46, 0.9)';
      ctx.fill();
      ctx.strokeStyle = isCurrent ? p.color : 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = isCurrent ? 2 : 1.1;
      ctx.stroke();

      ctx.fillStyle = p.color;
      roundRectPath(ctx, rx + 10, rowY + 12, 5, rowH - 32, 2.5);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.font = `800 14.5px ${appCtx.font}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(p.label, rx + 24, rowY + 17);

      ctx.font = `600 11.5px ${appCtx.font}`;
      ctx.fillStyle = '#99f6e4';
      ctx.fillText(p.sub, rx + 24, rowY + 35);

      ctx.textAlign = 'right';
      ctx.font = `700 12px ${appCtx.font}`;
      ctx.fillStyle = p.color;
      ctx.fillText(`第${p.lv}关 ›`, rx + rw - 12, rowY + 25);

      buttons.push({ id: 'jumpLv', level: p.lv, x: rx, y: rowY, w: rw, h: rowH - 8 });
      rowY += rowH;
    }

    // 底部随机挑一关按钮
    const rndW = cardW - 32;
    const rndH = 44;
    const rndX = cardX + 16;
    const rndY = cardY + cardH - rndH - 14;
    roundRectPath(ctx, rndX, rndY, rndW, rndH, 12);
    ctx.fillStyle = '#0369a1';
    ctx.fill();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `800 14.5px ${appCtx.font}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('🎲 随机抽一关挑战', rndX + rndW / 2, rndY + rndH / 2 + 1);
    buttons.push({ id: 'randomLv', x: rndX, y: rndY, w: rndW, h: rndH });
  }

  function renderResultOverlay(ctx) {
    ctx.fillStyle = 'rgba(2, 16, 23, 0.78)';
    ctx.fillRect(0, 0, layout.width, layout.height);

    const hasWrong = game.wrongWords.length > 0;
    const cardW = Math.min(340, layout.riverRight - layout.riverLeft);
    const maxWrongRows = Math.min(4, game.wrongWords.length);
    const cardH = (hasWrong ? 228 + maxWrongRows * 46 : 210);
    const cardX = layout.riverLeft + (layout.riverRight - layout.riverLeft - cardW) / 2;
    const cardY = Math.max(
      layout.safeTop + 10,
      layout.safeTop + (layout.safeBottom - layout.safeTop - cardH) / 2 - 6,
    );

    roundRectPath(ctx, cardX, cardY, cardW, cardH, 20);
    ctx.fillStyle = 'rgba(6, 28, 36, 0.97)';
    ctx.fill();
    ctx.strokeStyle = game.won ? '#4ade80' : '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 21px ${appCtx.font}`;
    ctx.fillStyle = game.won ? '#86efac' : '#fde68a';
    ctx.fillText(
      game.won ? '🎉 成功跳过河！' : '💦 爱心用光啦！',
      cardX + cardW / 2,
      cardY + 34,
    );

    ctx.font = `700 15px ${appCtx.font}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(
      `本关得分 ${game.score}  ·  最高分 ${game.bestScore}`,
      cardX + cardW / 2,
      cardY + 68,
    );

    ctx.font = `600 13px ${appCtx.font}`;
    ctx.fillStyle = '#99f6e4';
    ctx.fillText(
      `答对 ${game.correctCount}/${game.config.steps} 步  ·  最高连击 x${game.bestCombo}`,
      cardX + cardW / 2,
      cardY + 95,
    );

    if (hasWrong) {
      ctx.textAlign = 'left';
      ctx.font = `700 12.5px ${appCtx.font}`;
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(`错词回顾 (${game.wrongWords.length}) — 点击可发音`, cardX + 18, cardY + 124);

      let wy = cardY + 140;
      for (let i = 0; i < maxWrongRows; i++) {
        const wItem = game.wrongWords[i];
        const rx = cardX + 16;
        const rw = cardW - 32;
        const rh = 40;
        roundRectPath(ctx, rx, wy, rw, rh, 10);
        ctx.fillStyle = 'rgba(15, 36, 46, 0.92)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.font = `800 14px ${appCtx.font}`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(wItem.en, rx + 10, wy + 13);

        ctx.font = `600 11.5px ${appCtx.font}`;
        ctx.fillStyle = '#cbd5e1';
        const meaning = `${wItem.pos ? wItem.pos + ' ' : ''}${wItem.zh}`;
        ctx.fillText(meaning.slice(0, 22), rx + 10, wy + 29);

        ctx.textAlign = 'right';
        ctx.font = `700 13px ${appCtx.font}`;
        ctx.fillStyle = '#4ade80';
        ctx.fillText('🔊', rx + rw - 10, wy + 20);

        buttons.push({ id: 'speakWrong', word: wItem.en, x: rx, y: wy, w: rw, h: rh });
        wy += 46;
      }
    }

    const btnY = cardY + cardH - 58;
    const btnGap = 10;
    const halfW = (cardW - 32 - btnGap) / 2;
    const leftX = cardX + 16;
    const rightX = leftX + halfW + btnGap;

    roundRectPath(ctx, leftX, btnY, halfW, 42, 12);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `700 14px ${appCtx.font}`;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('换词库/选关', leftX + halfW / 2, btnY + 21.5);
    buttons.push({ id: 'openTiers', x: leftX, y: btnY, w: halfW, h: 42 });

    roundRectPath(ctx, rightX, btnY, halfW, 42, 12);
    ctx.fillStyle = game.won ? '#16a34a' : '#0284c7';
    ctx.fill();
    ctx.strokeStyle = game.won ? '#bbf7d0' : '#bae6fd';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.font = `800 14.5px ${appCtx.font}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(game.won ? '下一关 ›' : '再跳一次', rightX + halfW / 2, btnY + 21.5);
    buttons.push({ id: 'replay', x: rightX, y: btnY, w: halfW, h: 42 });
  }
}
