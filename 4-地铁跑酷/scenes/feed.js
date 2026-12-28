import {
  drawPlayfieldWorld,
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
      tickGame(dt, appCtx.store, false);
    },

    handleKey(code) {
      if (game.ended) {
        if (code === 'KeyR' || code === 'Enter' || code === 'Space') {
          startLevel(game.won ? game.level + 1 : game.level, appCtx.store);
          return true;
        }
        return false;
      }
      if (code === 'ArrowLeft' || code === 'KeyA') return shiftLane(-1, appCtx.store);
      if (code === 'ArrowRight' || code === 'KeyD') return shiftLane(1, appCtx.store);
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') return triggerJump(appCtx.store);
      return false;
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
          if (hb.id === 'jump') {
            return triggerJump(appCtx.store);
          }
          press = {
            id,
            target: hb.id,
            x: ev.clientX || 0,
            y: ev.clientY || 0,
            t: ev.timeStamp || Date.now(),
          };
          return false;
        }
        if (!game.ended && point.y >= layout.track.playTop - 6 && point.y <= layout.botLimit) {
          const lane = getLaneFromPoint(layout, point.x);
          return switchToLane(lane, appCtx.store);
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
          startLevel(game.won ? game.level + 1 : game.level, appCtx.store);
          return true;
        }
      }
      return false;
    },

    render(ctx, canvas, dpr) {
      if (!layout) return;
      paintFullBackground(ctx, canvas, layout);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (game.shakeTimer > 0) {
        const ox = (Math.random() - 0.5) * game.shakeAmp * 2;
        const oy = (Math.random() - 0.5) * game.shakeAmp * 1.3;
        ctx.translate(ox, oy);
      }

      drawPlayfieldWorld(ctx, layout, appCtx.font);
      hudButtons = drawTopHudAndPrompt(ctx, layout, appCtx.font, isMuted(), false);

      // 底部玩法提示胶囊（位于抖音安全区之上）
      if (!game.ended) {
        const isSmall = layout.isCompactH || layout.width < 345;
        const bw = Math.min(layout.hud.w - 6, 324);
        const bh = isSmall ? 24 : 28;
        const bx = layout.track.cx - bw * 0.5;
        const by = layout.bannerY - bh * 0.5;
        roundRectPath(ctx, bx, by, bw, bh, bh * 0.5);
        ctx.fillStyle = game.feverLeft > 0 ? 'rgba(134, 25, 143, 0.92)' : 'rgba(9, 17, 42, 0.88)';
        ctx.fill();
        ctx.strokeStyle = game.feverLeft > 0 ? '#f0abfc' : 'rgba(34, 211, 238, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.font = 'bold ' + (isSmall ? 10 : 11) + 'px ' + appCtx.font;
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tipTxt =
          game.feverLeft > 0
            ? '⚡ FEVER 无敌冲刺中 · 双倍得分 & 自动撞障！'
            : '⚡ 点左/中/右轨切道 · 点当前轨或 ▲ 跃起跨障';
        ctx.fillText(tipTxt, layout.track.cx, by + bh * 0.5 + 0.5, bw - 14);
      }

      // Feed 局终画布内赛博结算卡
      replayRect = null;
      if (game.ended) {
        const cw = Math.min(layout.hud.w, 308);
        const ch = 204;
        const cx = layout.track.cx - cw * 0.5;
        const cy = (layout.track.horizonY + layout.track.playerY) * 0.5 - ch * 0.5;

        roundRectPath(ctx, cx, cy + 5, cw, ch, 20);
        ctx.fillStyle = 'rgba(2, 6, 20, 0.55)';
        ctx.fill();
        roundRectPath(ctx, cx, cy, cw, ch, 20);
        ctx.fillStyle = 'rgba(9, 15, 38, 0.96)';
        ctx.fill();
        ctx.strokeStyle = game.won ? '#34d399' : '#fb7185';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 20px ' + appCtx.font;
        ctx.fillStyle = game.won ? '#6ee7b7' : '#fda4af';
        ctx.fillText(game.won ? '★ 第 ' + game.level + ' 关冲刺通关！' : '⚡ ' + game.reasonText, layout.track.cx, cy + 36, cw - 20);

        const acc = game.attempts > 0 ? Math.round((game.hits / game.attempts) * 100) : 100;
        ctx.font = 'bold 13.5px ' + appCtx.font;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(
          '得分 ' + game.score + ' · ' + Math.floor(game.distance) + 'm · 正确率 ' + acc + '%',
          layout.track.cx,
          cy + 72,
          cw - 24,
        );

        ctx.font = 'bold 11.5px ' + appCtx.font;
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(
          '错词 ' + game.wrongWords.length + ' · 进入详情可换词库与复听错词',
          layout.track.cx,
          cy + 100,
          cw - 24,
        );

        const bw = Math.min(208, cw - 36);
        const bh = 46;
        const bx = layout.track.cx - bw * 0.5;
        const by = cy + 130;
        roundRectPath(ctx, bx, by + 3, bw, bh, 15);
        ctx.fillStyle = game.won ? '#047857' : '#0369a1';
        ctx.fill();
        roundRectPath(ctx, bx, by, bw, bh, 15);
        ctx.fillStyle = game.won ? '#10b981' : '#0ea5e9';
        ctx.fill();
        ctx.font = 'bold 16.5px ' + appCtx.font;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(game.won ? '继续下一关 →' : '再来一局', layout.track.cx, by + bh * 0.5);
        replayRect = { x: bx, y: by, w: bw, h: bh };
      }
    },
  };
}
