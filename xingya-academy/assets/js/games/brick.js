import { clamp, esc, mountCanvas, roundRect, starsFor } from "../core.js";

const W = 360, H = 560;
const PADDLE = { y: 506, w: 86, h: 14 };
const BRICK_W = 104, BRICK_H = 78, BRICK_Y = 150, BRICK_GAP = 10;

function layoutText(ctx, text, maxW, maxSize, weight, family) {
  for (let size = maxSize; size >= 11; size -= 1) {
    ctx.font = `${weight} ${size}px ${family}`;
    const tokens = text.includes(" ") ? text.split(" ") : Array.from(text);
    const lines = []; let cur = "";
    for (const tk of tokens) {
      const sep = text.includes(" ") && cur ? " " : "";
      const test = cur + sep + tk;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = tk; }
      else cur = test;
    }
    if (cur) lines.push(cur);
    if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= maxW + 0.5)) return { size, lines };
  }
  return { size: 11, lines: [text.slice(0, 6)] };
}

export default class BrickGame {
  constructor(host) {
    this.host = host; this.pack = host.pack; this.rounds = this.pack.rounds;
    this.roundIndex = 0; this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.correctHits = 0; this.wrongHits = 0;
    this.locked = true; this.ended = false;
    this.paddle = { x: W / 2, targetX: W / 2 };
    this.ball = { x: W / 2, y: PADDLE.y - 12, vx: 0, vy: 0, r: 9, attached: true, launchTimer: 0.8, trail: [] };
    this.bricks = []; this.particles = [];
    this.questionDone = false; this.keyLeft = false; this.keyRight = false;
    this.raf = 0; this.lastT = 0; this.startAt = 0;
    this.host.addCleanup(() => this.destroy());
  }
  start() {
    this.view = mountCanvas(this.host.stage, W, H); this.ctx = this.view.ctx;
    const cv = this.view.canvas;
    const setX = (e) => { this.paddle.targetX = clamp(this.view.pos(e).x, PADDLE.w / 2, W - PADDLE.w / 2); };
    cv.addEventListener("pointerdown", (e) => { setX(e); this.tryLaunch(); });
    cv.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "touch") setX(e); });
    this.host.onKey((e) => {
      if (e.key === "ArrowLeft" || e.key === "a") { this.keyLeft = true; e.preventDefault(); }
      if (e.key === "ArrowRight" || e.key === "d") { this.keyRight = true; e.preventDefault(); }
      if (e.key === " " || e.key === "ArrowUp") { this.tryLaunch(); e.preventDefault(); }
    });
    const up = (e) => { if (e.key === "ArrowLeft" || e.key === "a") this.keyLeft = false; if (e.key === "ArrowRight" || e.key === "d") this.keyRight = false; };
    window.addEventListener("keyup", up);
    this.host.addCleanup(() => window.removeEventListener("keyup", up));
    this.host.bottom.innerHTML = `
      <div class="ctrl-row">
        <button class="ctrl-btn wide" data-move="left" aria-label="向左">◀</button>
        <div class="bottom-hint">左右拖动挡板接球<br>点击屏幕可提前发球</div>
        <button class="ctrl-btn wide" data-move="right" aria-label="向右">▶</button>
      </div>`;
    this.host.bottom.querySelectorAll("[data-move]").forEach((b) => {
      const key = b.dataset.move === "left" ? "keyLeft" : "keyRight";
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); this[key] = true; b.classList.add("pressed"); });
      const end = () => { this[key] = false; b.classList.remove("pressed"); };
      b.addEventListener("pointerup", end); b.addEventListener("pointercancel", end); b.addEventListener("pointerleave", end);
    });
    this.startAt = this.host.clock();
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, progress: 0, time: null });
    this.setupRound(); this.loop();
  }
  destroy() { this.ended = true; cancelAnimationFrame(this.raf); if (this.view) this.view.destroy(); }
  get round() { return this.rounds[this.roundIndex]; }
  setupRound() {
    const r = this.round;
    const xs = [14, 128, 242];
    this.bricks = r.options.map((text, i) => ({ x: xs[i], y: BRICK_Y, w: BRICK_W, h: BRICK_H, text, ok: i === r.answer, alive: true, shake: 0, hue: i }));
    this.questionDone = false; this.particles = [];
    this.resetBall();
    this.locked = false;
    this.host.setPrompt({ kicker: `第 ${this.roundIndex + 1} / ${this.rounds.length} 题 · 打中正确砖块`, text: r.q, sub: "拖动挡板接住小球，把球打到正确答案的砖块上" });
    this.host.setHUD({ progress: this.roundIndex / this.rounds.length });
  }
  resetBall() {
    const b = this.ball;
    b.x = this.paddle.x; b.y = PADDLE.y - b.r - 2; b.vx = 0; b.vy = 0; b.attached = true; b.launchTimer = 0.9; b.trail = [];
  }
  tryLaunch() {
    const b = this.ball;
    if (!b.attached || this.locked || this.host.modalOpen || this.ended) return;
    const ang = (-Math.PI / 2) + (Math.random() * 0.7 - 0.35);
    const sp = 315 + this.roundIndex * 22;
    b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp; b.attached = false;
    this.host.sfx("jump");
  }
  loop() {
    if (this.ended) return;
    const t = this.host.clock();
    const dt = Math.min(0.04, this.lastT ? (t - this.lastT) / 1000 : 0.016); this.lastT = t;
    if (!this.locked && !this.host.modalOpen) this.update(dt);
    this.draw(t); this.raf = requestAnimationFrame(() => this.loop());
  }
  update(dt) {
    const p = this.paddle, b = this.ball;
    if (this.keyLeft) p.targetX -= 380 * dt;
    if (this.keyRight) p.targetX += 380 * dt;
    p.targetX = clamp(p.targetX, PADDLE.w / 2, W - PADDLE.w / 2);
    p.x += (p.targetX - p.x) * Math.min(1, dt * 18);
    if (b.attached) {
      b.x = p.x; b.y = PADDLE.y - b.r - 2; b.launchTimer -= dt;
      if (b.launchTimer <= 0) this.tryLaunch();
    } else {
      b.trail.unshift({ x: b.x, y: b.y }); if (b.trail.length > 10) b.trail.pop();
      b.x += b.vx * dt; b.y += b.vy * dt;
      // 墙壁
      if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); this.host.sfx("tap"); }
      if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); this.host.sfx("tap"); }
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); this.host.sfx("tap"); }
      // 挡板
      if (b.vy > 0 && b.y + b.r >= PADDLE.y && b.y - b.r <= PADDLE.y + PADDLE.h && Math.abs(b.x - p.x) <= PADDLE.w / 2 + b.r) {
        b.y = PADDLE.y - b.r;
        const off = clamp((b.x - p.x) / (PADDLE.w / 2), -1, 1);
        const ang = off * 1.05;
        const sp = Math.min(470, Math.hypot(b.vx, b.vy) * 1.015);
        b.vx = Math.sin(ang) * sp; b.vy = -Math.cos(ang) * sp;
        this.host.sfx("hit"); this.burst(b.x, PADDLE.y, ["#FFD166", "#FFFFFF"], 5);
      }
      // 砖块
      for (const br of this.bricks) {
        if (!br.alive) continue;
        const nx = clamp(b.x, br.x, br.x + br.w), ny = clamp(b.y, br.y, br.y + br.h);
        const dx = b.x - nx, dy = b.y - ny;
        if (dx * dx + dy * dy < b.r * b.r) {
          // 反弹
          const ox = b.x - (br.x + br.w / 2), oy = b.y - (br.y + br.h / 2);
          if (Math.abs(ox) / (br.w / 2 + b.r) > Math.abs(oy) / (br.h / 2 + b.r)) b.vx = ox > 0 ? Math.abs(b.vx) : -Math.abs(b.vx);
          else b.vy = oy > 0 ? Math.abs(b.vy) : -Math.abs(b.vy);
          b.x += b.vx * dt * 1.6; b.y += b.vy * dt * 1.6;
          this.hitBrick(br); return;
        }
      }
      // 掉底
      if (b.y - b.r > H + 10) this.missBall();
    }
    // 粒子
    for (const pt of this.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 160 * dt; pt.life -= dt * 1.5; }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const br of this.bricks) br.shake = Math.max(0, br.shake - dt * 5);
  }
  hitBrick(br) {
    const r = this.round;
    if (br.ok) {
      br.alive = false; this.questionDone = true;
      this.correctHits += 1; this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 120 + (this.combo - 1) * 25;
      this.host.setHUD({ score: this.score, combo: this.combo });
      this.host.sfx(this.combo >= 3 ? "combo" : "correct");
      this.burst(br.x + br.w / 2, br.y + br.h / 2, ["#7BE3C4", "#FFE27A", "#FFFFFF", "#66C7FF"], 18);
      this.ball.vx = 0; this.ball.vy = 0; this.locked = true;
      const next = this.roundIndex + 1;
      this.host.setHUD({ progress: next / this.rounds.length });
      if (next >= this.rounds.length) {
        this.score += 150; this.host.setHUD({ score: this.score, progress: 1 });
        setTimeout(() => { if (!this.ended) this.finish(true); }, 750);
      } else {
        this.host.toast("答对啦！下一块砖升起来了", 850);
        setTimeout(() => { if (!this.ended) { this.roundIndex = next; this.setupRound(); this.locked = false; } }, 950);
      }
    } else {
      br.alive = false;
      this.wrongHits += 1; this.combo = 1; this.lives -= 1;
      this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
      this.host.sfx("wrong");
      this.burst(br.x + br.w / 2, br.y + br.h / 2, ["#FF6B7A", "#FFB347", "#FFFFFF"], 12);
      this.ball.vx = 0; this.ball.vy = 0; this.locked = true;
      const fail = this.lives <= 0;
      this.host.feedback({
        correct: false, title: "打错砖块了",
        answer: `正确答案：<b>${esc(r.options[r.answer])}</b>`,
        explanation: r.explain, continueText: fail ? "查看结算" : "继续这一题",
        onContinue: () => { if (fail) { this.finish(false); } else { this.resetBall(); this.locked = false; } },
      });
    }
  }
  missBall() {
    this.lives -= 1; this.combo = 1;
    this.host.setHUD({ lives: this.lives, maxLives: this.maxLives, combo: 1 });
    this.host.sfx("wrong");
    if (this.lives <= 0) { this.locked = true; this.finish(false); return; }
    this.host.toast("球掉下去了，生命 −1", 1200);
    this.resetBall();
  }
  burst(x, y, colors, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 140; this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: colors[i % colors.length], r: 2 + Math.random() * 3 }); }
  }
  draw(t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#101A46"); bg.addColorStop(0.55, "#1B2C6B"); bg.addColorStop(1, "#2B1B5C");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) { const sx = (i * 89 + 11) % W, sy = (i * 61 + 33) % H; ctx.fillStyle = `rgba(190,210,255,${0.12 + 0.18 * Math.abs(Math.sin(t + i))})`; ctx.beginPath(); ctx.arc(sx, sy, 1.1 + (i % 2) * 0.7, 0, Math.PI * 2); ctx.fill(); }
    this.drawQuestion(t);
    for (const br of this.bricks) if (br.alive) this.drawBrick(br, t);
    // 挡板
    const p = this.paddle;
    ctx.save(); ctx.shadowColor = "rgba(255,196,84,.75)"; ctx.shadowBlur = 18;
    const pg = ctx.createLinearGradient(0, PADDLE.y, 0, PADDLE.y + PADDLE.h); pg.addColorStop(0, "#FFE680"); pg.addColorStop(1, "#FF9F43");
    roundRect(ctx, p.x - PADDLE.w / 2, PADDLE.y, PADDLE.w, PADDLE.h, 7); ctx.fillStyle = pg; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#6B3E00"; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.55)"; roundRect(ctx, p.x - PADDLE.w / 2 + 8, PADDLE.y + 3, PADDLE.w - 16, 3, 1.5); ctx.fill();
    ctx.restore();
    // 球尾迹
    const b = this.ball;
    for (let i = b.trail.length - 1; i >= 0; i--) { const q = b.trail[i]; ctx.fillStyle = `rgba(140,220,255,${0.05 + 0.03 * (b.trail.length - i)})`; ctx.beginPath(); ctx.arc(q.x, q.y, b.r * (0.4 + 0.5 * (1 - i / b.trail.length)), 0, Math.PI * 2); ctx.fill(); }
    // 球
    ctx.save(); ctx.shadowColor = "rgba(140,225,255,.9)"; ctx.shadowBlur = 16;
    const bg2 = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, b.r); bg2.addColorStop(0, "#FFFFFF"); bg2.addColorStop(0.6, "#BFEFFF"); bg2.addColorStop(1, "#58B8FF");
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fillStyle = bg2; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#1B4C88"; ctx.lineWidth = 2.2; ctx.stroke(); ctx.restore();
    // 粒子
    for (const pt of this.particles) { ctx.save(); ctx.globalAlpha = clamp(pt.life, 0, 1); ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  }
  drawQuestion(t) {
    const ctx = this.ctx;
    const x = 14, y = 12, w = W - 28, h = 86;
    ctx.save();
    ctx.shadowColor = "rgba(255,206,100,.55)"; ctx.shadowBlur = 16;
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "#FFF6DC"); g.addColorStop(1, "#FFD98A");
    roundRect(ctx, x, y, w, h, 18); ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#7A4A00"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.6)"; roundRect(ctx, x + 12, y + 5, w - 24, 4, 2); ctx.fill();
    // 标签
    ctx.fillStyle = "#7A4A00"; roundRect(ctx, x + 14, y - 9, 52, 20, 10); ctx.fill();
    ctx.font = '800 11px "PingFang SC","Noto Sans SC",sans-serif'; ctx.fillStyle = "#FFF6DC"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("题目", x + 40, y + 1.5);
    const cur = this.rounds[Math.min(this.roundIndex, this.rounds.length - 1)];
    const q = cur.q;
    const lay = layoutText(ctx, q, w - 34, 20, 900, '"PingFang SC","Noto Sans SC",sans-serif');
    ctx.font = `900 ${lay.size}px "PingFang SC","Noto Sans SC",sans-serif`; ctx.fillStyle = "#4A2B00"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const lh = lay.size * 1.22; const startY = y + h / 2 + 4 - ((lay.lines.length - 1) * lh) / 2;
    lay.lines.forEach((line, i) => ctx.fillText(line, x + w / 2, startY + i * lh));
    ctx.restore();
    if (this.questionDone) {
      ctx.save(); ctx.fillStyle = "#28B487"; ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x + w - 24, y + 22, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 4.5; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(x + w - 32, y + 22); ctx.lineTo(x + w - 26, y + 28); ctx.lineTo(x + w - 15, y + 15); ctx.stroke(); ctx.restore();
    }
  }
  drawBrick(br, t) {
    const ctx = this.ctx;
    const shake = br.shake > 0 ? Math.sin(t * 60) * br.shake * 3 : 0;
    const x = br.x + shake, y = br.y, w = br.w, h = br.h;
    const palettes = [["#3ED0B8", "#1B9A94"], ["#5AA8FF", "#2D66D9"], ["#A27CFF", "#6A3ED6"]];
    const [c1, c2] = palettes[br.hue % 3];
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.32)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, c1); g.addColorStop(1, c2);
    roundRect(ctx, x, y, w, h, 16); ctx.fillStyle = g; ctx.fill();
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.22)"; roundRect(ctx, x + 9, y + 7, w - 18, 9, 5); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.16)"; roundRect(ctx, x + 8, y + h - 13, w - 16, 6, 3); ctx.fill();
    const lay = layoutText(ctx, br.text, w - 22, 20, 900, '"PingFang SC","Noto Sans SC",sans-serif');
    ctx.font = `900 ${lay.size}px "PingFang SC","Noto Sans SC",sans-serif`; ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const lh = lay.size * 1.2; const sy = y + h / 2 + 2 - ((lay.lines.length - 1) * lh) / 2;
    lay.lines.forEach((line, i) => { ctx.shadowColor = "rgba(0,0,0,.3)"; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1.5; ctx.fillText(line, x + w / 2, sy + i * lh); });
    ctx.restore();
  }

  finish(passed) {
    if (this.ended) return;
    this.ended = true;
    const attempts = this.correctHits + this.wrongHits;
    const accuracy = attempts ? this.correctHits / attempts : 0;
    this.host.finish({ passed, score: this.score, accuracy, maxCombo: this.maxCombo, time: Math.max(0, this.host.clock() - this.startAt), stars: starsFor(passed, accuracy) }, 550);
  }
}
