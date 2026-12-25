import {
  computeLayout,
  drawRiverWorld,
  drawTopHudAndPrompt,
  game,
  jumpToPadAt,
  paintFullBackground,
  startLevel,
  tickGame,
} from '../game/frog.js';
import { roundRectPath } from '../game/sprites.js';
import { isMuted, setMuted, speakWord, unlockAudio } from '../lib/audio.js';

const TAP_SLOP = 20;
const TAP_TIME = 750;

export function createFeed(appCtx) {
  let layout = null;
  let hudButtons = [];
  let replayRect = null;
  let press = null;

  function findButtonAt(p, list) {
    if (!p) return null;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b;
    }
    return null;
  }

  return {
    layout(width, height, snapshot) {
      layout = computeLayout(width, height, snapshot, false);
      press = null;
    },

    cancel() {
      press = null;
    },

    playable() {
      return Boolean(layout && game.question);
    },

    update(dt) {
      tickGame(dt, appCtx.store, false, layout);
    },

    pointer(type, point, id, ev) {
      if (!layout || !point) return false;

      if (type === 'pointerdown') {
        unlockAudio();
        if (game.ended && replayRect) {
          if (
            point.x >= replayRect.x &&
            point.x <= replayRect.x + replayRect.w &&
            point.y >= replayRect.y &&
            point.y <= replayRect.y + replayRect.h
          ) {
            press = {
              id,
              target: 'replay',
              x: ev.clientX || 0,
              y: ev.clientY || 0,
              t: ev.timeStamp || Date.now(),
            };
            return false;
          }
        }
        const hb = findButtonAt(point, hudButtons);
        if (hb) {
          press = {
            id,
            target: hb.id,
            x: ev.clientX || 0,
            y: ev.clientY || 0,
            t: ev.timeStamp || Date.now(),
          };
          return false;
        }
        if (!game.ended) {
          return jumpToPadAt(layout, point, appCtx.store);
        }
        return false;
      }

      if (!press || press.id !== id) return false;
      const dx = (ev.clientX || 0) - press.x;
      const dyVal = (ev.clientY || 0) - press.y;
      const moved = Math.hypot(dx, dyVal) > TAP_SLOP;
      const expired = (ev.timeStamp || Date.now()) - press.t > TAP_TIME;

      if (type === 'pointercancel' || moved || expired) {
        press = null;
        return false;
      }

      if (type === 'pointerup') {
        const target = press.target;
        press = null;
        if (target === 'mute') {
          setMuted(!isMuted());
          appCtx.store.changed();
          return true;
        }
        if (target === 'speak' && game.question) {
          speakWord(game.question.target.en);
          return true;
        }
        if (target === 'replay') {
          const nextLv = game.won ? game.level + 1 : game.level;
          startLevel(nextLv, appCtx.store, layout);
          return true;
        }
      }
      return false;
    },

    render(ctx, canvas, dpr) {
      if (!layout) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      paintFullBackground(ctx, layout);
      drawRiverWorld(ctx, layout, appCtx.font);
      hudButtons = drawTopHudAndPrompt(ctx, layout, appCtx.font, {
        isDetail: false,
        muted: isMuted(),
      });

      replayRect = null;
      if (game.ended) {
        const cardW = Math.min(286, layout.riverRight - layout.riverLeft - 8);
        const cardH = 224;
        const cardX = layout.riverLeft + (layout.riverRight - layout.riverLeft - cardW) / 2;
        const cardY = layout.riverTop + (layout.riverBottom - layout.riverTop - cardH) / 2;

        ctx.fillStyle = 'rgba(2, 16, 23, 0.72)';
        ctx.fillRect(0, 0, layout.width, layout.height);

        roundRectPath(ctx, cardX, cardY, cardW, cardH, 20);
        ctx.fillStyle = 'rgba(6, 28, 36, 0.96)';
        ctx.fill();
        ctx.strokeStyle = game.won ? '#4ade80' : '#fbbf24';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 22px ${appCtx.font}`;
        ctx.fillStyle = game.won ? '#86efac' : '#fde68a';
        ctx.fillText(
          game.won ? '🎉 成功跳过河！' : '💦 爱心用光啦！',
          cardX + cardW / 2,
          cardY + 38,
        );

        ctx.font = `700 15px ${appCtx.font}`;
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(
          `得分 ${game.score}  ·  最高 ${game.bestScore}`,
          cardX + cardW / 2,
          cardY + 78,
        );

        ctx.font = `600 13px ${appCtx.font}`;
        ctx.fillStyle = '#99f6e4';
        const wrongCount = game.wrongWords.length;
        ctx.fillText(
          `答对 ${game.correctCount}/${game.config.steps} 步  ·  最高连击 x${game.bestCombo}`,
          cardX + cardW / 2,
          cardY + 108,
        );

        if (wrongCount > 0) {
          ctx.fillStyle = '#fca5a5';
          ctx.font = `600 12px ${appCtx.font}`;
          ctx.fillText(`本局错词 ${wrongCount} 个（进入详情页听音复习）`, cardX + cardW / 2, cardY + 134);
        }

        const btnW = cardW - 44;
        const btnH = 44;
        const btnX = cardX + 22;
        const btnY = cardY + cardH - 62;
        roundRectPath(ctx, btnX, btnY, btnW, btnH, 14);
        ctx.fillStyle = game.won ? '#16a34a' : '#0284c7';
        ctx.fill();
        ctx.strokeStyle = game.won ? '#bbf7d0' : '#bae6fd';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.font = `800 16px ${appCtx.font}`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(game.won ? '下一关 ›' : '再跳一次', btnX + btnW / 2, btnY + btnH / 2 + 1);
        replayRect = { x: btnX, y: btnY, w: btnW, h: btnH };
      }

      ctx.restore();
    },
  };
}
