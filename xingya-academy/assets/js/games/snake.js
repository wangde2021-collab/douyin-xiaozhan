import { clamp, esc, fitText, mountCanvas, roundRect, shuffle, starsFor } from "../core.js";

const W = 360, H = 430;
const N = 13, CELL = 26, BX = (W - N * CELL) / 2, BY = 64;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const KEYMAP = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };
const FRUIT_COLORS = [["#FFE27A", "#F5A623"], ["#FF9BB5", "#E04B7C"], ["#8FE7C0", "#1FA98A"], ["#9CCBFF", "#3D7FE0"], ["#C9B1FF", "#7551E0"]];

export default class SnakeGame {
  constructor(host) {
    this.host = host; this.pack = host.pack; this.rounds = this.pack.rounds;
    this.roundIndex = 0; this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.correctHits = 0; this.wrongHits = 0;
    this.locked = true; this.ended = false;
    this.snake = []; this.dir = { x: 1, y: 0 }; this.turn = null;
    this.pellets = []; this.progress = 0; this.stepTimer = 0; this.interval = 0.19;
    this.particles = [];
    this.raf = 0; this.lastT = 0; this.startAt = 0;
    this.host.addCleanup(() => this.destroy());
  }
  start() {
    this.view = mountCanvas(this.host.stage, W, H); this.ctx = this.view.ctx;
    const cv = this.view.canvas;
    cv.addEventListener("pointerdown", (e) => { this.swipe = { x: e.clientX, y: e.clientY }; });
    cv.addEventListener("pointerup", (e) => {
      if (!this.swipe) return;
      const dx = e.clientX - this.swipe.x, dy = e.clientY - this.swipe.y; this.swipe = null;
      if (Math.hypot(dx, dy) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) this.setDir(dx > 0 ? "right" : "left"); else this.setDir(dy > 0 ? "down" : "up");
    });
    cv.addEventListener("pointercancel", () => { this.swipe = null; });
    this.host.onKey((e) => { if (KEYMAP[e.key]) { e.preventDefault(); this.setDir(KEYMAP[e.key]); } });
    this.buildControls();
    this.startAt = this.host.clock();
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, progress: 0, time: null });
    this.setupRound(); this.loop();
  }
  destroy() { this.ended = true; cancelAnimationFrame(this.raf); if (this.view) this.view.destroy(); }
  buildControls() {
    this.host.bottom.innerHTML = `
      <div class="dpad">
        <button class="ctrl-btn up" data-dir="up" aria-label="上">↑</button>
        <button class="ctrl-btn left" data-dir="left" aria-label="左">←</button>
        <div class="dpad-center">●</div>
        <button class="ctrl-btn right" data-dir="right" aria-label="右">→</button>
        <button class="ctrl-btn down" data-dir="down" aria-label="下">↓</button>
      </div>
      <div class="control-side">
        <span class="mini-label">怎么转向</span>
        <div class="bottom-hint">滑动屏幕或按方向键<br>按题目顺序吃，别吃错也别撞墙</div>
      </div>`;
    this.host.bottom.querySelectorAll("[data-dir]").forEach((b) => {
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); this.setDir(b.dataset.dir); b.classList.add("pressed"); setTimeout(() => b.classList.remove("pressed"), 120); });
    });
  }
  setDir(name) {
    if (this.locked || this.host.modalOpen || this.ended) return;
    const d = DIRS[name]; if (!d) return;
    if (d[0] === -this.dir.x && d[1] === -this.dir.y) return;
    this.turn = { x: d[0], y: d[1] };
    if (!this.started) { this.started = true; this.stepTimer = 0; }
    this.host.sfx("tap");
  }
  get round() { return this.rounds[this.roundIndex]; }
  setupRound() {
    this.snake = [{ x: 3, y: 6 }, { x: 2, y: 6 }]; this.dir = { x: 1, y: 0 }; this.turn = null;
    this.progress = 0; this.stepTimer = 0; this.interval = Math.max(0.145, 0.2 - this.roundIndex * 0.012);
    this.pellets = []; this.particles = [];
    const r = this.round;
    const items = shuffle([...r.seq.map((t, i) => ({ t, ok: true, order: i })), ...r.decoys.map((t) => ({ t, ok: false }))]);
    for (const it of items) this.placePellet(it);
    this.locked = false;
    this.host.setPrompt({ kicker: `第 ${this.roundIndex + 1} / ${this.rounds.length} 题 · 按顺序吃`, text: `按顺序吃掉：${r.seq.join(" → ")}`, sub: "滑动屏幕或按方向键开始｜按顺序吃，吃错、撞墙或咬到自己都会扣生命" });
    this.host.setHUD({ progress: this.roundIndex / this.rounds.length });
  }
  occupiedCell(x, y) {
    if (this.snake.some((s) => s.x === x && s.y === y)) return true;
    return this.pellets.some((p) => p.x === x && p.y === y);
  }
  placePellet(item) {
    for (let i = 0; i < 600; i++) {
      const x = Math.floor(Math.random() * N), y = Math.floor(Math.random() * N);
      if (this.occupiedCell(x, y)) continue;
      if (Math.abs(x - 3) + Math.abs(y - 6) < 4) continue;
      if (this.pellets.some((p) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) < 2)) continue;
      const lines = Array.from(item.t).length > 2 ? this.wrapLabel(item.t) : [item.t];
      this.pellets.push({ x, y, t: item.t, ok: item.ok, order: item.order, lines, w: lines.length > 1 ? 48 : Math.max(24, 13 + Array.from(item.t).length * 10), h: lines.length > 1 ? 27 : 22 });
      return;
    }
    // 兜底：放宽间距
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (this.occupiedCell(x, y)) continue;
      const lines = Array.from(item.t).length > 2 ? this.wrapLabel(item.t) : [item.t];
      this.pellets.push({ x, y, t: item.t, ok: item.ok, order: item.order, lines, w: lines.length > 1 ? 48 : 24, h: lines.length > 1 ? 27 : 22 });
      return;
    }
  }
  wrapLabel(t) {
    const arr = Array.from(t);
    if (arr.length <= 2) return [t];
    const cut = Math.ceil(arr.length / 2);
    return [arr.slice(0, cut).join(""), arr.slice(cut).join("")];
  }
  resetSnake() {
    this.snake = [{ x: 3, y: 6 }, { x: 2, y: 6 }]; this.dir = { x: 1, y: 0 }; this.turn = null; this.stepTimer = 0; this.started = false;
  }
  loop() {
    if (this.ended) return;
    const t = this.host.clock();
    const dt = Math.min(0.045, this.lastT ? (t - this.lastT) / 1000 : 0.016); this.lastT = t;
    if (!this.locked && !this.host.modalOpen) {
      if (this.started) {
        this.stepTimer += dt;
        if (this.stepTimer >= this.interval) { this.stepTimer = 0; this.step(); }
      }
      for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt * 1.6; }
      this.particles = this.particles.filter((p) => p.life > 0);
    }
    this.draw(t); this.raf = requestAnimationFrame(() => this.loop());
  }
  step() {
    if (this.locked) return;
    if (this.turn) { this.dir = this.turn; this.turn = null; }
    const head = this.snake[0];
    const nh = { x: head.x + this.dir.x, y: head.y + this.dir.y };
    if (nh.x < 0 || nh.x >= N || nh.y < 0 || nh.y >= N) { this.crash("撞到墙了！生命 −1"); return; }
    const willEat = this.pellets.find((p) => p.x === nh.x && p.y === nh.y);
    const body = willEat && willEat.ok && willEat.order === this.progress ? this.snake : this.snake.slice(0, -1);
    if (body.some((s) => s.x === nh.x && s.y === nh.y)) { this.crash("咬到自己了！生命 −1"); return; }
    this.snake.unshift(nh);
    if (willEat && willEat.ok && willEat.order === this.progress) {
      this.pellets = this.pellets.filter((p) => p !== willEat);
      this.progress += 1; this.correctHits += 1;
      this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 100 + (this.combo - 1) * 20;
      this.host.setHUD({ score: this.score, combo: this.combo, progress: (this.roundIndex + this.progress / this.round.seq.length) / this.rounds.length });
      this.host.sfx(this.combo >= 3 ? "combo" : "pop");
      const p = this.cellPos(nh.x, nh.y); this.burst(p.x, p.y, ["#FFE27A", "#8FE7C0", "#FFFFFF"], 10);
      if (this.progress >= this.round.seq.length) { this.clearRound(); return; }
    } else {
      this.snake.pop();
      if (willEat) this.eatWrong(willEat);
    }
  }
  cellPos(x, y) { return { x: BX + x * CELL + CELL / 2, y: BY + y * CELL + CELL / 2 }; }
  crash(msg) {
    this.lives -= 1; this.combo = 1;
    this.host.setHUD({ lives: this.lives, maxLives: this.maxLives, combo: 1 });
    this.host.sfx("wrong"); this.host.toast(msg, 1300);
    if (this.lives <= 0) { this.locked = true; this.finish(false); return; }
    this.resetSnake();
  }
  eatWrong(pellet) {
    this.pellets = this.pellets.filter((p) => p !== pellet);
    this.wrongHits += 1; this.combo = 1; this.lives -= 1;
    this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
    this.host.sfx("wrong"); this.locked = true;
    const fail = this.lives <= 0; const r = this.round;
    this.host.feedback({
      correct: false, title: pellet.ok ? "吃早啦，顺序不对" : "吃到干扰豆了",
      answer: `正确顺序：<b>${esc(r.seq.join(" → "))}</b>`,
      explanation: r.explain, continueText: fail ? "查看结算" : "继续按顺序吃",
      onContinue: () => {
        if (fail) { this.finish(false); return; }
        this.resetSnake();
        if (pellet.ok) this.placePellet({ t: pellet.t, ok: true, order: pellet.order });
        this.locked = false;
      },
    });
  }
  clearRound() {
    this.locked = true; this.score += 120;
    const next = this.roundIndex + 1;
    this.host.setHUD({ score: this.score, progress: next / this.rounds.length });
    this.host.sfx("correct");
    if (next >= this.rounds.length) {
      this.score += 150; this.host.setHUD({ score: this.score, progress: 1 });
      setTimeout(() => { if (!this.ended) this.finish(true); }, 700);
    } else {
      this.host.toast("顺序全对！", 800);
      setTimeout(() => { if (!this.ended) { this.roundIndex = next; this.setupRound(); this.locked = false; } }, 900);
    }
  }
  burst(x, y, colors, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 110; this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: colors[i % colors.length], r: 2 + Math.random() * 2.3 }); }
  }
  draw(t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#082A2E"); bg.addColorStop(0.5, "#0F3F3A"); bg.addColorStop(1, "#132B45");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 22; i++) { const sx = (i * 83 + 19) % W, sy = (i * 47 + 11) % H; ctx.fillStyle = `rgba(170,255,220,${0.08 + 0.16 * Math.abs(Math.sin(t * 1.3 + i))})`; ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 2) * 0.6, 0, Math.PI * 2); ctx.fill(); }
    this.drawSequence(t);
    // 棋盘
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;
    roundRect(ctx, BX - 6, BY - 6, N * CELL + 12, N * CELL + 12, 16); ctx.fillStyle = "rgba(6,28,34,.86)"; ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(120,230,190,.35)"; ctx.lineWidth = 2; roundRect(ctx, BX - 6, BY - 6, N * CELL + 12, N * CELL + 12, 16); ctx.stroke();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const x = BX + c * CELL, y = BY + r * CELL;
      ctx.fillStyle = (r + c) % 2 ? "rgba(90,200,170,.06)" : "rgba(90,200,170,.11)";
      roundRect(ctx, x + 1.5, y + 1.5, CELL - 3, CELL - 3, 5); ctx.fill();
    }
    // 果子
    for (const p of this.pellets) this.drawPellet(p, t);
    // 蛇
    this.drawSnake(t);
    for (const p of this.particles) { ctx.save(); ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  }
  drawSequence(t) {
    const ctx = this.ctx; const seq = this.round.seq;
    const widths = seq.map((s) => Math.min(74, Math.max(38, Array.from(s).length * 12 + 14)));
    const gap = 5, total = widths.reduce((a, b) => a + b, 0) + gap * (seq.length - 1);
    let x = W / 2 - total / 2; const y = 10, h = 42;
    seq.forEach((s, i) => {
      const w = widths[i]; const done = i < this.progress, cur = i === this.progress;
      ctx.save();
      if (cur) { ctx.shadowColor = "rgba(255,220,100,.8)"; ctx.shadowBlur = 14 + Math.sin(t * 5) * 4; }
      let c1 = "rgba(255,255,255,.12)", c2 = "rgba(255,255,255,.06)", stroke = "rgba(255,255,255,.22)", color = "rgba(235,255,248,.8)";
      if (done) { c1 = "#7EE0B8"; c2 = "#2AA888"; stroke = "#D8FFF0"; color = "#06382C"; }
      else if (cur) { c1 = "#FFE680"; c2 = "#FFB02E"; stroke = "#FFF7D6"; color = "#5A3600"; }
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, c1); g.addColorStop(1, c2);
      roundRect(ctx, x, y, w, h, 13); ctx.fillStyle = g; ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = stroke; ctx.lineWidth = cur ? 2.4 : 1.6; ctx.stroke();
      const size = fitText(ctx, s, w - 12, 13, 9, 900);
      ctx.font = `900 ${size}px "PingFang SC","Noto Sans SC",sans-serif`; ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(s, x + w / 2, y + h / 2 + 0.5);
      ctx.restore();
      x += w + gap;
    });
  }
  drawPellet(p, t) {
    const ctx = this.ctx; const c = this.cellPos(p.x, p.y); const bob = Math.sin(t * 2.6 + p.x + p.y) * 1.2;
    const [c1, c2] = FRUIT_COLORS[(p.x * 7 + p.y * 3) % FRUIT_COLORS.length];
    const w = p.w, h = p.h;
    ctx.save();
    ctx.shadowColor = c1; ctx.shadowBlur = 10;
    const g = ctx.createLinearGradient(0, c.y - h / 2 + bob, 0, c.y + h / 2 + bob); g.addColorStop(0, "#FFFDF2"); g.addColorStop(1, "#FFE9B8");
    roundRect(ctx, c.x - w / 2, c.y - h / 2 + bob, w, h, h / 2); ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = c2; ctx.lineWidth = 2.2; ctx.stroke();
    // 叶子
    ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(c.x + 3, c.y - h / 2 + bob - 1, 5, 2.6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2E5A1C"; ctx.fillRect(c.x, c.y - h / 2 + bob - 4, 1.8, 4);
    if (p.lines.length > 1) {
      ctx.font = '900 10.5px "PingFang SC","Noto Sans SC",sans-serif'; ctx.fillStyle = "#4A2B00"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(p.lines[0], c.x, c.y + bob - 6); ctx.fillText(p.lines[1], c.x, c.y + bob + 6.5);
    } else {
      const size = fitText(ctx, p.t, w - 10, 14, 8.5, 900);
      ctx.font = `900 ${size}px "Avenir Next","PingFang SC","Noto Sans SC",sans-serif`; ctx.fillStyle = "#4A2B00"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(p.t, c.x, c.y + bob + 0.5);
    }
    ctx.restore();
  }
  drawSnake(t) {
    const ctx = this.ctx;
    for (let i = this.snake.length - 1; i >= 0; i--) {
      const s = this.snake[i]; const c = this.cellPos(s.x, s.y);
      const isHead = i === 0; const r = isHead ? 11 : 10 - Math.min(2, i * 0.15);
      ctx.save();
      if (isHead) { ctx.shadowColor = "rgba(130,255,170,.8)"; ctx.shadowBlur = 14; }
      const g = ctx.createLinearGradient(0, c.y - r, 0, c.y + r); g.addColorStop(0, isHead ? "#A8F5A0" : "#67D88F"); g.addColorStop(1, isHead ? "#2FB56B" : "#1C8C64");
      ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = "#0B4A3A"; ctx.lineWidth = 2; ctx.stroke();
      if (isHead) {
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(c.x - 4 + this.dir.x * 3, c.y - 3 + this.dir.y * 3, 3.2, 0, Math.PI * 2); ctx.arc(c.x + 4 + this.dir.x * 3, c.y - 3 + this.dir.y * 3, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#123D2E"; ctx.beginPath(); ctx.arc(c.x - 4 + this.dir.x * 4, c.y - 3 + this.dir.y * 4, 1.5, 0, Math.PI * 2); ctx.arc(c.x + 4 + this.dir.x * 4, c.y - 3 + this.dir.y * 4, 1.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  finish(passed) {
    if (this.ended) return;
    this.ended = true;
    const attempts = this.correctHits + this.wrongHits;
    const accuracy = attempts ? this.correctHits / attempts : 0;
    this.host.finish({ passed, score: this.score, accuracy, maxCombo: this.maxCombo, time: Math.max(0, this.host.clock() - this.startAt), stars: starsFor(passed, accuracy) }, 550);
  }
}
