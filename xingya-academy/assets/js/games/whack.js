import { clamp, esc, fitText, fmtTime, mountCanvas, roundRect, shuffle, starsFor } from "../core.js";

const W = 360, H = 480;
const COLS = [68, 180, 292];
const ROWS = [252, 332, 412];
const TOTAL_TIME = 45000;

export default class WhackGame {
  constructor(host) {
    this.host = host; this.pack = host.pack;
    this.rounds = this.pack.rounds;
    this.roundIndex = 0;
    this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.correctHits = 0; this.wrongHits = 0;
    this.timeLeft = TOTAL_TIME;
    this.locked = false; this.ended = false;
    this.moles = []; this.particles = []; this.floaters = [];
    this.targetsLeft = 0;
    this.raf = 0; this.lastReal = 0; this.lastTimeStr = "";
    this.host.addCleanup(() => this.destroy());
  }
  start() {
    this.view = mountCanvas(this.host.stage, W, H);
    this.ctx = this.view.ctx;
    this.view.canvas.addEventListener("pointerdown", (e) => this.onTap(e));
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, time: fmtTime(TOTAL_TIME), timeLow: false, progress: 0 });
    this.setupRound();
    this.loop();
  }
  destroy() { this.ended = true; cancelAnimationFrame(this.raf); if (this.view) this.view.destroy(); }
  get round() { return this.rounds[this.roundIndex]; }
  setupRound() {
    this.locked = false;
    const r = this.round;
    const holes = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, r.moles.length);
    const items = shuffle(r.moles);
    const now = this.host.clock();
    this.moles = holes.map((hole, i) => ({
      hole, col: hole % 3, row: Math.floor(hole / 3),
      t: items[i].t, ok: items[i].ok,
      state: "up", t0: now + i * 90 + 120, hitAt: 0,
    }));
    this.targetsLeft = this.moles.filter((m) => m.ok).length;
    this.updatePrompt();
    this.host.setHUD({ progress: (this.roundIndex + (this.moles.filter((m) => m.ok && m.state !== "up").length) / this.moles.filter((m) => m.ok).length) / this.rounds.length });
  }
  updatePrompt() {
    this.host.setPrompt({
      kicker: `第 ${this.roundIndex + 1} / ${this.rounds.length} 轮 · 看准再敲`,
      text: this.round.prompt,
      sub: `还剩 <b>${this.targetsLeft}</b> 个正确目标 · 敲错会扣一颗心`,
    });
  }
  onTap(e) {
    if (this.locked || this.host.modalOpen || this.ended) return;
    const p = this.view.pos(e);
    const now = this.host.clock();
    // 从后往前找（后面的行视觉上更靠前）
    const candidates = this.moles.filter((m) => m.state === "up" && now >= m.t0).sort((a, b) => b.row - a.row);
    for (const m of candidates) {
      const cx = COLS[m.col], hy = ROWS[m.row];
      if (Math.abs(p.x - cx) <= 46 && p.y >= hy - 104 && p.y <= hy + 10) { this.hit(m, cx, hy); return; }
    }
  }
  hit(m, cx, hy) {
    m.hitAt = this.host.clock();
    if (m.ok) {
      m.state = "hit"; m.hitAt = this.host.clock();
      this.correctHits += 1; this.targetsLeft -= 1;
      this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
      const gain = 100 + (this.combo - 1) * 20;
      this.score += gain;
      this.host.setHUD({ score: this.score, combo: this.combo });
      this.host.sfx(this.combo >= 3 ? "combo" : "hit");
      this.burst(cx, hy - 46, ["#FFD166", "#FF8E9B", "#8BE184", "#FFFFFF"], 12);
      this.floater("+" + gain, cx, hy - 88, "#FFE27A");
      const total = this.moles.filter((x) => x.ok).length;
      this.host.setHUD({ progress: (this.roundIndex + (total - this.targetsLeft) / total) / this.rounds.length });
      this.updatePrompt();
      if (this.targetsLeft <= 0) this.clearRound();
    } else {
      m.state = "wrong";
      this.wrongHits += 1; this.combo = 1; this.lives -= 1;
      this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
      this.host.sfx("wrong");
      this.locked = true;
      const fail = this.lives <= 0;
      const rightOnes = this.moles.filter((x) => x.ok).map((x) => x.t);
      this.host.feedback({
        correct: false,
        title: "敲错啦！",
        answer: `应该敲：<b>${rightOnes.map(esc).join("、")}</b>`,
        explanation: this.round.explain,
        continueText: fail ? "查看结算" : "继续敲",
        onContinue: () => {
          m.state = "gone";
          this.locked = false;
          if (fail) this.finish(false);
        },
      });
    }
  }
  clearRound() {
    this.locked = true;
    this.roundIndex += 1;
    this.score += 80;
    this.host.setHUD({ score: this.score, progress: this.roundIndex / this.rounds.length });
    this.host.sfx("correct");
    if (this.roundIndex >= this.rounds.length) {
      const bonus = Math.round(this.timeLeft / 1000) * 3;
      this.score += bonus;
      this.host.setHUD({ score: this.score, progress: 1 });
      this.host.toast("全部敲中！", 900);
      setTimeout(() => { if (!this.ended) this.finish(true); }, 650);
    } else {
      this.host.toast("这一轮全部敲中！", 800);
      setTimeout(() => { if (!this.ended) this.setupRound(); }, 650);
    }
  }
  timeUp() {
    if (this.locked || this.ended) return;
    this.locked = true; this.ended = true; // 阻止继续操作
    const r = this.round;
    const rightOnes = r.moles.filter((x) => x.ok).map((x) => x.t);
    this.host.feedback({
      correct: false,
      title: "时间到啦！",
      answer: `这一轮要敲的是：<b>${rightOnes.map(esc).join("、")}</b>`,
      explanation: r.explain,
      continueText: "查看结算",
      onContinue: () => { this.ended = false; this.finish(false); },
    });
  }
  burst(x, y, colors, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 3.4;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.6, life: 1, color: colors[i % colors.length], r: 2 + Math.random() * 2.6 });
    }
  }
  floater(text, x, y, color) { this.floaters.push({ text, x, y, life: 1, color }); }

  loop() {
    if (this.ended) return;
    const nowReal = performance.now();
    const realDt = this.lastReal ? Math.min(0.05, (nowReal - this.lastReal) / 1000) : 0.016;
    this.lastReal = nowReal;
    if (!this.locked && !this.host.modalOpen) this.timeLeft = Math.max(0, this.timeLeft - realDt * 1000);
    const ts = fmtTime(this.timeLeft);
    if (ts !== this.lastTimeStr) {
      this.lastTimeStr = ts;
      this.host.setHUD({ time: ts, timeLow: this.timeLeft <= 10000 });
    }
    if (this.timeLeft <= 0 && !this.locked) { this.timeUp(); }
    const now = this.host.clock();
    for (const p of this.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.16; p.life -= realDt * 1.6; }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) { f.y -= 30 * realDt; f.life -= realDt * 1.2; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    this.draw(now);
    this.raf = requestAnimationFrame(() => this.loop());
  }

  draw(now) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    // 天空
    const sky = ctx.createLinearGradient(0, 0, 0, 220);
    sky.addColorStop(0, "#8FD8FF"); sky.addColorStop(1, "#E7F9E1");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // 太阳
    ctx.save();
    ctx.fillStyle = "#FFE27A"; ctx.beginPath(); ctx.arc(302, 62, 30, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(302, 62, 42, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = "#24304A"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(302, 62, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // 云
    const t = now / 1000;
    this.cloud(64 + Math.sin(t * 0.2) * 8, 66, 1);
    this.cloud(196 + Math.sin(t * 0.16 + 1) * 10, 96, 0.78);
    // 远山
    ctx.fillStyle = "#A7DE8B"; ctx.beginPath(); ctx.moveTo(0, 190); ctx.quadraticCurveTo(70, 118, 150, 186); ctx.quadraticCurveTo(220, 130, 300, 184); ctx.quadraticCurveTo(340, 150, 360, 174); ctx.lineTo(360, 240); ctx.lineTo(0, 240); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#86CE74"; ctx.beginPath(); ctx.moveTo(0, 208); ctx.quadraticCurveTo(90, 160, 190, 210); ctx.quadraticCurveTo(280, 172, 360, 206); ctx.lineTo(360, 250); ctx.lineTo(0, 250); ctx.closePath(); ctx.fill();
    // 草地
    const grass = ctx.createLinearGradient(0, 188, 0, H);
    grass.addColorStop(0, "#9FDD6C"); grass.addColorStop(1, "#5BB348");
    ctx.fillStyle = grass; ctx.fillRect(0, 188, W, H - 188);
    // 草纹
    ctx.strokeStyle = "rgba(46,130,55,.35)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    for (let i = 0; i < 22; i++) {
      const gx = (i * 53 + 17) % W, gy = 212 + ((i * 37) % 250);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx - 3, gy - 7, gx - 5, gy - 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx + 3, gy); ctx.quadraticCurveTo(gx + 6, gy - 6, gx + 9, gy - 8); ctx.stroke();
    }
    // 木栅栏
    ctx.save(); ctx.globalAlpha = 0.9;
    for (let x = 10; x < W; x += 34) { roundRect(ctx, x, 208, 12, 40, 4); ctx.fillStyle = "#F4D8A8"; ctx.fill(); ctx.strokeStyle = "#8A5A2B"; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.fillStyle = "#EAC58D"; ctx.fillRect(0, 220, W, 8); ctx.strokeStyle = "#8A5A2B"; ctx.lineWidth = 2.5; ctx.strokeRect(0, 220, W, 8);
    ctx.restore();
    // 洞口（后层）
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) this.drawHole(COLS[c], ROWS[r], false);
    // 地鼠（按行排序）
    const active = this.moles.filter((m) => m.state !== "gone" && now >= m.t0).sort((a, b) => a.row - b.row);
    for (const m of active) this.drawMole(m, now);
    // 洞口前沿
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) this.drawHole(COLS[c], ROWS[r], true);
    // 粒子
    for (const p of this.particles) {
      ctx.save(); ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    for (const f of this.floaters) {
      ctx.save(); ctx.globalAlpha = clamp(f.life * 1.4, 0, 1); ctx.font = '900 22px "Avenir Next","PingFang SC",sans-serif'; ctx.textAlign = "center";
      ctx.lineWidth = 5; ctx.strokeStyle = "rgba(30,50,20,.5)"; ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y); ctx.restore();
    }
  }
  cloud(x, y, s) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.beginPath(); ctx.arc(-22, 4, 16, 0, Math.PI * 2); ctx.arc(0, -6, 22, 0, Math.PI * 2); ctx.arc(26, 4, 17, 0, Math.PI * 2); ctx.arc(4, 10, 20, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  drawHole(cx, cy, front) {
    const ctx = this.ctx;
    ctx.save();
    if (!front) {
      ctx.fillStyle = "rgba(40,80,30,.25)"; ctx.beginPath(); ctx.ellipse(cx, cy + 7, 44, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5A3A20"; ctx.beginPath(); ctx.ellipse(cx, cy, 42, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#24150C"; ctx.beginPath(); ctx.ellipse(cx, cy + 1, 35, 12, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = "#3E6F2A"; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(cx, cy + 3, 42, 15, 0, 0.08 * Math.PI, 0.92 * Math.PI); ctx.stroke();
      ctx.fillStyle = "#7BCB5B"; ctx.beginPath(); ctx.ellipse(cx, cy + 2, 41, 14, 0, 0.05 * Math.PI, 0.95 * Math.PI); ctx.lineTo(cx + 38, cy + 2); ctx.ellipse(cx, cy - 2, 36, 10, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = "#5EAA45"; ctx.beginPath(); ctx.ellipse(cx, cy + 7, 42, 12, 0, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = "#3E6F2A"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(cx, cy + 7, 42, 12, 0, 0, Math.PI); ctx.stroke();
    }
    ctx.restore();
  }
  drawMole(m, now) {
    const ctx = this.ctx;
    const cx = COLS[m.col], hy = ROWS[m.row];
    let up = clamp((now - m.t0) / 230, 0, 1);
    const e = 1 - Math.pow(1 - up, 3);
    let yoff = (1 - e) * 66;
    let squash = 1, alpha = 1, shake = 0;
    if (m.state === "hit") {
      const p = clamp((now - m.hitAt) / 280, 0, 1);
      squash = 1 - p * 0.45; alpha = 1 - p * 0.7; yoff += p * 16;
    } else if (m.state === "wrong") {
      shake = Math.sin(now / 28) * 3.5;
    }
    if (m.state === "hit" && now - m.hitAt > 300) return;
    ctx.save();
    // 裁剪：只显示洞口以上的部分
    ctx.beginPath(); ctx.rect(cx - 60, hy - 130, 120, 132); ctx.clip();
    ctx.translate(cx + shake, hy + 8 + yoff);
    ctx.scale(1, squash);
    ctx.globalAlpha = alpha;
    // 身体
    ctx.fillStyle = "#9B6744"; ctx.strokeStyle = "#3B2416"; ctx.lineWidth = 3.2; ctx.lineJoin = "round";
    roundRect(ctx, -31, -74, 62, 86, 30); ctx.fill(); ctx.stroke();
    // 肚皮
    ctx.fillStyle = "#E8C39E"; ctx.beginPath(); ctx.ellipse(0, -22, 20, 26, 0, 0, Math.PI * 2); ctx.fill();
    // 耳朵
    for (const sx of [-27, 27]) { ctx.fillStyle = "#9B6744"; ctx.beginPath(); ctx.arc(sx, -64, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#FFB3B8"; ctx.beginPath(); ctx.arc(sx, -64, 3.6, 0, Math.PI * 2); ctx.fill(); }
    // 眼睛
    ctx.fillStyle = "#24304A"; ctx.beginPath(); ctx.arc(-11, -54, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(11, -54, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-12.5, -55.5, 1.5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(9.5, -55.5, 1.5, 0, Math.PI * 2); ctx.fill();
    // 腮红
    ctx.fillStyle = "rgba(255,140,140,.65)"; ctx.beginPath(); ctx.ellipse(-21, -45, 5, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(21, -45, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    // 鼻子
    ctx.fillStyle = "#FF8E9B"; ctx.strokeStyle = "#3B2416"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, -45, 6, 4.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 胡须
    ctx.strokeStyle = "rgba(59,36,22,.6)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-10, -42); ctx.lineTo(-24, -46); ctx.moveTo(-10, -39); ctx.lineTo(-24, -36); ctx.moveTo(10, -42); ctx.lineTo(24, -46); ctx.moveTo(10, -39); ctx.lineTo(24, -36); ctx.stroke();
    // 小爪子
    ctx.fillStyle = "#C98E63"; ctx.strokeStyle = "#3B2416"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(-25, -12, 8, 6, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(25, -12, 8, 6, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 字牌
    ctx.save(); ctx.translate(0, -18);
    ctx.fillStyle = "#FFF8E8"; ctx.strokeStyle = "#24304A"; ctx.lineWidth = 3;
    roundRect(ctx, -38, -19, 76, 36, 11); ctx.fill(); ctx.stroke();
    if (m.state === "wrong") { ctx.fillStyle = "rgba(255,107,94,.22)"; roundRect(ctx, -38, -19, 76, 36, 11); ctx.fill(); }
    if (m.state === "hit") { ctx.fillStyle = "rgba(79,195,107,.25)"; roundRect(ctx, -38, -19, 76, 36, 11); ctx.fill(); }
    const size = fitText(ctx, m.t, 66, 17, 9, 900);
    ctx.font = `900 ${size}px "PingFang SC","Noto Sans SC","Avenir Next",sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#24304A"; ctx.fillText(m.t, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  finish(passed) {
    if (this.ended) return;
    this.ended = true;
    const attempts = this.correctHits + this.wrongHits;
    const accuracy = attempts ? this.correctHits / attempts : 0;
    const time = TOTAL_TIME - this.timeLeft;
    this.host.finish({ passed, score: this.score, accuracy, maxCombo: this.maxCombo, time, stars: starsFor(passed, accuracy) }, 500);
  }
}
