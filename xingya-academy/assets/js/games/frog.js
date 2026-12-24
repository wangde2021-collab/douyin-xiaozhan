import { clamp, esc, fitText, mountCanvas, roundRect, starsFor } from "../core.js";

const W = 360, H = 560;
const LANE_X = [73, 180, 287];
const laneY = (i) => 432 - i * 72;

export default class FrogGame {
  constructor(host) {
    this.host = host; this.pack = host.pack;
    this.rounds = this.pack.rounds;
    this.roundIndex = 0;
    this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.correctCount = 0; this.wrongCount = 0;
    this.frogX = 180; this.frogY = 512;
    this.frog = { x: 180, y: 512, fromX: 180, fromY: 512, toX: 180, toY: 512, hopStart: 0, hopDur: 1, hopping: false, splash: 0 };
    this.lilies = [];
    this.locked = false; this.ended = false;
    this.particles = []; this.floaters = [];
    this.raf = 0; this.startAt = 0;
    this.bob = [0, 0, 0];
    this.hover = -1; this.solvedIndex = -1;
    this.host.addCleanup(() => this.destroy());
  }
  start() {
    this.view = mountCanvas(this.host.stage, W, H);
    this.ctx = this.view.ctx;
    this.view.canvas.addEventListener("pointerdown", (e) => this.onTap(e));
    this.startAt = this.host.clock();
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, progress: 0, time: null });
    this.updatePrompt();
    this.loop();
  }
  destroy() {
    this.ended = true;
    cancelAnimationFrame(this.raf);
    if (this.view) this.view.destroy();
  }
  get round() { return this.rounds[this.roundIndex]; }
  updatePrompt() {
    this.host.setPrompt({
      kicker: `第 ${this.roundIndex + 1} / ${this.rounds.length} 题 · 踩着答案过河`,
      text: this.round.q,
      sub: "点一下写着正确答案的浮木，小青蛙就会跳上去",
    });
  }
  onTap(e) {
    if (this.locked || this.host.modalOpen || this.ended) return;
    const p = this.view.pos(e);
    const y0 = laneY(this.roundIndex);
    for (let i = 0; i < 3; i++) {
      const cx = LANE_X[i], cy = y0 + this.bob[i];
      if (Math.abs(p.x - cx) <= 51 && Math.abs(p.y - cy) <= 26) { this.choose(i); return; }
    }
  }
  choose(i) {
    const r = this.round;
    const opt = r.options[i];
    const lane = laneY(this.roundIndex);
    if (i === r.answer) {
      this.locked = true;
      this.correctCount += 1;
      this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 100 + (this.combo - 1) * 20;
      this.host.setHUD({ score: this.score, combo: this.combo });
      this.host.sfx("jump");
      this.startHop(LANE_X[i], lane + this.bob[i], 430, () => {
        this.lilies.push({ x: LANE_X[i], y: lane }); this.solvedIndex = this.roundIndex;
        this.burst(LANE_X[i], lane, ["#FFE27A", "#8FE184", "#FFFFFF"], 10);
        this.floater(`+${100 + (this.combo - 2) * 20}`, LANE_X[i], lane - 30, "#FFE27A");
        this.host.sfx("pop");
        const wasLast = this.roundIndex >= this.rounds.length - 1;
        if (wasLast) {
          this.score += 200;
          this.host.setHUD({ score: this.score, progress: 1 });
          setTimeout(() => {
            if (this.ended) return;
            this.startHop(180, 54, 520, () => {
              this.burst(180, 54, ["#FFD166", "#FF6B5E", "#5CC8FF", "#8BE184"], 22);
              this.finish(true);
            }, 56);
          }, 300);
        } else {
          setTimeout(() => {
            if (this.ended) return;
            this.roundIndex += 1;
            this.locked = false;
            this.frog.x = this.frogX; this.frog.y = this.frogY;
            this.host.setHUD({ progress: this.roundIndex / this.rounds.length });
            this.updatePrompt();
          }, 420);
        }
      });
    } else {
      this.locked = true;
      this.wrongCount += 1; this.combo = 1; this.lives -= 1;
      this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
      this.host.sfx("splash");
      this.frog.splash = 1; this.frog.splashStart = this.host.clock();
      this.splashAt = { x: LANE_X[i], y: lane };
      this.ripples = [{ x: LANE_X[i], y: lane, start: this.host.clock() }];
      const fail = this.lives <= 0;
      const correctText = r.options[r.answer];
      setTimeout(() => {
        if (this.ended) return;
        this.host.feedback({
          correct: false,
          title: "扑通！选错浮木了",
          answer: `正确答案：<b>${esc(correctText)}</b>`,
          explanation: r.explain,
          continueText: fail ? "查看结算" : "爬回岸边，再试一次",
          onContinue: () => {
            this.frog.splash = 0; this.frog.x = this.frogX; this.frog.y = this.frogY;
            this.locked = false;
            if (fail) this.finish(false);
          },
        });
      }, 360);
    }
  }
  startHop(tx, ty, dur, onDone, arc = 34) {
    this.frog.fromX = this.frog.x; this.frog.fromY = this.frog.y;
    this.frog.toX = tx; this.frog.toY = ty;
    this.frog.hopStart = this.host.clock(); this.frog.hopDur = dur; this.frog.hopping = true;
    this.frog.arc = arc; this.hopDone = onDone;
  }
  burst(x, y, colors, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 1.2 + Math.random() * 3.2;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2, life: 1, color: colors[i % colors.length], r: 2 + Math.random() * 3 });
    }
  }
  floater(text, x, y, color) { this.floaters.push({ text, x, y, life: 1, color }); }

  loop() {
    if (this.ended) return;
    const t = this.host.clock() / 1000;
    const dt = Math.min(0.05, this.lastT ? t - this.lastT : 0.016);
    this.lastT = t;
    // 浮木轻微起伏
    for (let i = 0; i < 3; i++) this.bob[i] = Math.sin(t * 2.1 + i * 1.7) * 2.2;
    // 青蛙跳跃插值
    const f = this.frog;
    if (f.hopping) {
      const p = clamp((this.host.clock() - f.hopStart) / f.hopDur, 0, 1);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      f.x = f.fromX + (f.toX - f.fromX) * e;
      f.y = f.fromY + (f.toY - f.fromY) * e - Math.sin(p * Math.PI) * (f.arc || 34);
      if (p >= 1) {
        f.hopping = false; f.x = f.toX; f.y = f.toY; this.frogX = f.x; this.frogY = f.y;
        const cb = this.hopDone; this.hopDone = null; if (cb) cb();
      }
    }
    // 粒子
    for (const p of this.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.14; p.life -= dt * 1.5; }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const fl of this.floaters) { fl.y -= 28 * dt; fl.life -= dt * 1.1; }
    this.floaters = this.floaters.filter((fl) => fl.life > 0);
    if (this.ripples) for (const r of this.ripples) r.life = (this.host.clock() - r.start) / 900;
    if (this.ripples) this.ripples = this.ripples.filter((r) => r.life < 1);
    this.draw(t);
    this.raf = requestAnimationFrame(() => this.loop());
  }

  draw(t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    // 河水
    const wg = ctx.createLinearGradient(0, 70, 0, 500);
    wg.addColorStop(0, "#2FA9B7"); wg.addColorStop(0.45, "#4BC5CE"); wg.addColorStop(1, "#2F9EB4");
    ctx.fillStyle = wg; ctx.fillRect(0, 0, W, H);
    // 水纹
    ctx.save();
    for (let i = 0; i < 10; i++) {
      const yy = 92 + i * 42 + Math.sin(t * 0.8 + i) * 4;
      const xx = ((i * 97 + t * 14) % (W + 80)) - 40;
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = "#D6FBFF"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 14, yy - 4, xx + 28, yy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(xx + 36, yy + 9); ctx.quadraticCurveTo(xx + 46, yy + 6, xx + 56, yy + 9); ctx.stroke();
    }
    ctx.restore();
    // 远处荷叶装饰
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const lx = [40, 318, 56, 300, 200][i], ly = [110, 180, 330, 390, 470][i] + Math.sin(t + i) * 2;
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#3FAE7A"; ctx.beginPath(); ctx.ellipse(lx, ly, 16, 7, -0.15, 0.25, Math.PI * 2); ctx.lineTo(lx, ly); ctx.fill();
      ctx.strokeStyle = "#1E8059"; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.restore();
    // 已踩过的荷叶
    for (const l of this.lilies) this.drawLily(l.x, l.y);
    // 当前浮木
    if (this.roundIndex < this.rounds.length && this.solvedIndex !== this.roundIndex) {
      const r = this.round;
      const y0 = laneY(this.roundIndex);
      for (let i = 0; i < 3; i++) {
        this.drawLog(LANE_X[i], y0 + this.bob[i], r.options[i], i, t);
      }
    }
    // 水花
    if (this.ripples) {
      for (const r of this.ripples) {
        const p = r.life;
        ctx.save(); ctx.globalAlpha = 1 - p; ctx.strokeStyle = "#E8FFFF"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(r.x, r.y + 4, 16 + p * 36, 7 + p * 14, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    // 上下岸
    this.drawBank(false); this.drawBank(true);
    // 粒子
    for (const p of this.particles) {
      ctx.save(); ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    // 青蛙
    const f = this.frog;
    if (f.splash > 0) {
      const p = clamp((this.host.clock() - f.splashStart) / 420, 0, 1);
      ctx.save(); ctx.translate(f.x, f.y + p * 14); ctx.rotate(p * 0.5); ctx.scale(1 - p * 0.25, 1 - p * 0.25); ctx.globalAlpha = 1 - p * 0.7;
      this.drawFrog(0, 0, f.hopping ? clamp(1 + Math.sin(clamp((this.host.clock() - f.hopStart) / f.hopDur, 0, 1) * Math.PI) * 0.08, 0.9, 1.1) : 1);
      ctx.restore();
    } else {
      const stretch = f.hopping ? Math.sin(clamp((this.host.clock() - f.hopStart) / f.hopDur, 0, 1) * Math.PI) : 0;
      ctx.save(); ctx.translate(f.x, f.y - 2); ctx.scale(1 + stretch * 0.05, 1 + stretch * 0.08);
      this.drawFrog(0, 0, 1);
      ctx.restore();
    }
    // 漂浮分数
    for (const fl of this.floaters) {
      ctx.save(); ctx.globalAlpha = clamp(fl.life * 1.4, 0, 1); ctx.font = '900 22px "Avenir Next","PingFang SC",sans-serif'; ctx.textAlign = "center";
      ctx.lineWidth = 5; ctx.strokeStyle = "rgba(20,40,40,.55)"; ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x, fl.y); ctx.restore();
    }
  }

  drawBank(top) {
    const ctx = this.ctx;
    const y = top ? 0 : 484, h = top ? 80 : 76;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    if (top) { g.addColorStop(0, "#A8E46F"); g.addColorStop(1, "#63BF4C"); }
    else { g.addColorStop(0, "#75C95A"); g.addColorStop(1, "#4FA845"); }
    ctx.fillStyle = g;
    ctx.beginPath();
    if (top) {
      ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 62);
      for (let x = W; x >= 0; x -= 24) ctx.quadraticCurveTo(x - 12, 76 + (Math.round(x / 24) % 2 ? 6 : 0), x - 24, 62);
      ctx.lineTo(0, 62); ctx.closePath();
    } else {
      ctx.moveTo(0, H); ctx.lineTo(W, H); ctx.lineTo(W, 512);
      for (let x = W; x >= 0; x -= 24) ctx.quadraticCurveTo(x - 12, 498 - (Math.round(x / 24) % 2 ? 6 : 0), x - 24, 512);
      ctx.lineTo(0, 512); ctx.closePath();
    }
    ctx.fill();
    ctx.strokeStyle = "rgba(26,80,42,.35)"; ctx.lineWidth = 3; ctx.stroke();
    // 草叶
    ctx.strokeStyle = "#2E8B45"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const gx = 18 + i * 42 + (top ? 6 : 0);
      const gy = top ? 64 : 508;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx - 4, gy - 8, gx - 7, gy - 11); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx + 4, gy); ctx.quadraticCurveTo(gx + 8, gy - 7, gx + 11, gy - 9); ctx.stroke();
    }
    // 小花
    const flowers = top ? [[24, 26, "#FF8E9B"], [130, 18, "#FFE27A"], [248, 30, "#FFFFFF"]] : [[38, 538, "#FFE27A"], [146, 548, "#FF8E9B"], [326, 536, "#FFFFFF"], [230, 542, "#FFB84D"]];
    for (const [fx, fy, c] of flowers) {
      ctx.fillStyle = c; for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4; ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 4.5, fy + Math.sin(a) * 4.5, 3.2, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#FFB020"; ctx.beginPath(); ctx.arc(fx, fy, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    if (top) {
      // 对岸木牌
      ctx.save();
      ctx.fillStyle = "#8B5A2B"; ctx.fillRect(64, 34, 7, 38);
      roundRect(ctx, 36, 20, 94, 34, 9); ctx.fillStyle = "#FFF3D6"; ctx.fill(); ctx.strokeStyle = "#5C3516"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#6B3A0E"; ctx.font = '900 18px "PingFang SC","Noto Sans SC",sans-serif'; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("对 岸", 83, 38);
      ctx.restore();
      // 终点旗
      ctx.save();
      ctx.strokeStyle = "#5A3A1A"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(300, 70); ctx.lineTo(300, 12); ctx.stroke();
      ctx.fillStyle = "#FF6B5E"; ctx.beginPath(); ctx.moveTo(300, 14); ctx.lineTo(342, 24); ctx.lineTo(300, 38); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#7C1F17"; ctx.lineWidth = 2.5; ctx.lineJoin = "round"; ctx.stroke();
      ctx.fillStyle = "#FFE27A"; ctx.beginPath(); ctx.arc(314, 25, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      // 起点小木牌
      ctx.save();
      roundRect(ctx, 252, 522, 82, 28, 8); ctx.fillStyle = "rgba(255,248,232,.9)"; ctx.fill(); ctx.strokeStyle = "#5C3516"; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = "#6B3A0E"; ctx.font = '800 12px "PingFang SC","Noto Sans SC",sans-serif'; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("起点 · 出发", 293, 536);
      ctx.restore();
    }
  }

  drawLily(x, y) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y + 1);
    ctx.fillStyle = "rgba(10,80,90,.22)"; ctx.beginPath(); ctx.ellipse(0, 6, 43, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#58C777"; ctx.beginPath(); ctx.ellipse(0, 0, 42, 15, 0, 0.32, Math.PI * 2 - 0.12); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#2C8D4B"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(-10, -4, 20, 5, 0, Math.PI, Math.PI * 1.8); ctx.stroke();
    ctx.restore();
  }

  drawLog(x, y, label, i, t) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.4 + i) * 0.012);
    ctx.fillStyle = "rgba(5,60,75,.25)"; roundRect(ctx, -49, 12, 98, 26, 13); ctx.fill();
    const g = ctx.createLinearGradient(0, -23, 0, 23);
    g.addColorStop(0, "#E4A967"); g.addColorStop(0.5, "#C88A4B"); g.addColorStop(1, "#A86A32");
    roundRect(ctx, -49, -23, 98, 46, 14); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = "#5B3616"; ctx.lineWidth = 3; ctx.stroke();
    // 木纹
    ctx.strokeStyle = "rgba(92,53,22,.35)"; ctx.lineWidth = 2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-38, -13); ctx.quadraticCurveTo(-18, -17, 4, -13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-34, 14); ctx.quadraticCurveTo(-8, 17, 16, 13); ctx.stroke();
    // 年轮端点
    ctx.fillStyle = "#E9B97A"; ctx.beginPath(); ctx.ellipse(-39, 0, 7, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#7A4A20"; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-39, 0, 3, 8, 0, 0, Math.PI * 2); ctx.stroke();
    // 小叶子
    ctx.fillStyle = "#6FD36F"; ctx.beginPath(); ctx.ellipse(40, -25, 8, 4, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#2F7D3A"; ctx.lineWidth = 2; ctx.stroke();
    // 文字
    const size = fitText(ctx, label, 78, 16, 9, 900);
    ctx.font = `900 ${size}px "PingFang SC","Noto Sans SC","Avenir Next",sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,247,230,.55)"; ctx.strokeText(label, 0, 1);
    ctx.fillStyle = "#3B2208"; ctx.fillText(label, 0, 1);
    ctx.restore();
  }

  drawFrog(x, y, scale) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    // 影子
    ctx.fillStyle = "rgba(8,50,60,.25)"; ctx.beginPath(); ctx.ellipse(0, 18, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
    // 后腿
    ctx.fillStyle = "#4FBE58"; ctx.strokeStyle = "#1E5E2A"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(-22, 8, 12, 9, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(22, 8, 12, 9, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 身体
    ctx.fillStyle = "#6FD36F"; ctx.beginPath(); ctx.ellipse(0, 0, 26, 21, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#DFF7B5"; ctx.beginPath(); ctx.ellipse(0, 8, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
    // 眼睛
    for (const sx of [-11, 11]) {
      ctx.fillStyle = "#6FD36F"; ctx.beginPath(); ctx.arc(sx, -17, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(sx, -17, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#24304A"; ctx.beginPath(); ctx.arc(sx + (sx < 0 ? 1 : -1), -17, 3.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(sx - 1.5, -19, 1.3, 0, Math.PI * 2); ctx.fill();
    }
    // 腮红与嘴
    ctx.fillStyle = "#FF9AA2"; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(-18, 1, 5, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(18, 1, 5, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = "#1E5E2A"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(0, 2, 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
  }

  finish(passed) {
    if (this.ended) return;
    this.ended = true;
    const attempts = this.correctCount + this.wrongCount;
    const accuracy = attempts ? this.correctCount / attempts : 0;
    const time = Math.max(0, this.host.clock() - this.startAt);
    this.host.finish({ passed, score: this.score, accuracy, maxCombo: this.maxCombo, time, stars: starsFor(passed, accuracy) }, 650);
  }
}
