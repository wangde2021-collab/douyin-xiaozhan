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

    pointer(type, point, id, ev) {
      if (!layout || !point) return false;

      if (type === 'pointerdown') {
        unlockAudio();
        if (game.ended && replayRect) {
          if (point.x >= replayRect.x && point.x <= replayRect.x + replayRect.w && point.y >= replayRect.y && point.y <= replayRect.y + replayRect.h) {
            press = { id, target: 'replay', x: ev.clientX || 0, y: ev.clientY || 0, t: ev.timeStamp || Date.now() };
            return false;
          }
        }
        const hb = findButtonAt(point, hudButtons);
        if (hb) {
          press = { id, target: hb.id, x: ev.clientX || 0, y: ev.clientY || 0, t: ev.timeStamp || Date.now() };
          return false;
        }
        if (!game.ended) {
          return whackHoleAt(layout, point, appCtx.store);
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
          startLevel(nextLv, appCtx.store);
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
      hudButtons = drawTopHudAndPrompt(ctx, layout, appCtx.font, isMuted());

      // Feed 常驻底部玩法提示横幅（紧贴安全区上方，适配小屏宽度与高度）
      if (!game.ended) {
        const isSmall = layout.height < 640 || layout.width < 345;
        const bw = Math.min(layout.board.right - layout.board.left - 4, 308);
        const bh = isSmall ? 24 : 30;
        const bx = layout.board.cx - bw * 0.5;
        const by = layout.bannerY - bh * 0.5;
        roundRectPath(ctx, bx, by + 2, bw, bh, bh * 0.5);
        ctx.fillStyle = 'rgba(4, 18, 10, 0.45)';
        ctx.fill();
        roundRectPath(ctx, bx, by, bw, bh, bh * 0.5);
        ctx.fillStyle = game.feverLeft > 0 ? 'rgba(180, 83, 9, 0.92)' : 'rgba(9, 34, 20, 0.88)';
        ctx.fill();
        ctx.strokeStyle = game.feverLeft > 0 ? '#fde047' : 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.font = 'bold ' + (isSmall ? 10.5 : 12) + 'px ' + appCtx.font;
        ctx.fillStyle = '#fffdf7';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tipTxt =
          game.feverLeft > 0
            ? '🔥 狂热连击中 · 全部词牌双倍得分！'
            : '🔨 点对词牌得分 · 👑 金鼠双倍+2秒 · 💣 炸弹别敲';
        ctx.fillText(tipTxt, layout.board.cx, by + bh * 0.5 + 0.5, bw - 14);
      }

      // Feed 局终画布内直接结算卡（无全屏暗罩弹窗）
      replayRect = null;
      if (game.ended) {
        const cw = Math.min(layout.hud.w, 300);
        const ch = 196;
        const cx = layout.board.cx - cw * 0.5;
        const cy = (layout.board.top + layout.board.bottom) * 0.5 - ch * 0.5;

        roundRectPath(ctx, cx, cy + 4, cw, ch, 20);
        ctx.fillStyle = 'rgba(6, 18, 12, 0.42)';
        ctx.fill();
        roundRectPath(ctx, cx, cy, cw, ch, 20);
        ctx.fillStyle = '#fffaf0';
        ctx.fill();
        ctx.strokeStyle = '#ff8a3d';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 20px ' + appCtx.font;
        ctx.fillStyle = game.won ? '#16a34a' : '#e11d48';
        ctx.fillText(game.won ? '★ 第 ' + game.level + ' 关过关！' : '⏱ ' + game.reasonText, layout.board.cx, cy + 34);

        const acc = game.attempts > 0 ? Math.round((game.hits / game.attempts) * 100) : 100;
        ctx.font = 'bold 14px ' + appCtx.font;
        ctx.fillStyle = '#24304a';
        ctx.fillText(
          '得分 ' + game.score + ' · 准确率 ' + acc + '% · 错词 ' + game.wrongWords.length,
          layout.board.cx,
          cy + 68,
          cw - 24,
        );

        ctx.font = 'bold 11.5px ' + appCtx.font;
        ctx.fillStyle = '#64748b';
        ctx.fillText('进入详情页可换段位与复习错词', layout.board.cx, cy + 96, cw - 24);

        const bw = Math.min(200, cw - 36);
        const bh = 46;
        const bx = layout.board.cx - bw * 0.5;
        const by = cy + 124;
        roundRectPath(ctx, bx, by + 3, bw, bh, 15);
        ctx.fillStyle = game.won ? '#15803d' : '#c2540c';
        ctx.fill();
        roundRectPath(ctx, bx, by, bw, bh, 15);
        ctx.fillStyle = game.won ? '#22c55e' : '#ff8a3d';
        ctx.fill();
        ctx.font = 'bold 17px ' + appCtx.font;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(game.won ? '继续下一关 →' : '再来一局', layout.board.cx, by + bh * 0.5);
        replayRect = { x: bx, y: by, w: bw, h: bh };
      }
    },
  };
}
