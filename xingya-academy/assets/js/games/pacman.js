import { clamp, esc, fitText, mountCanvas, roundRect, shuffle, starsFor } from "../core.js";

const W = 360, H = 430;
const CELL = 27, OX = 4.5, OY = 9;
const MAZE = [
  "#############",
  "#...........#",
  "#.##.###.##.#",
  "#.#.......#.#",
  "#.#.##.##.#.#",
  "#...#...#...#",
  "###.#.#.#.###",
  "#.....#.....#",
  "###.#.#.#.###",
  "#...#...#...#",
  "#.#.##.##.#.#",
  "#.#.......#.#",
  "#.##.###.##.#",
  "#...........#",
  "#############",
];
const ROWS = MAZE.length, COLS = MAZE[0].length;
const START = { x: 6, y: 13 };
const GHOST_START = [{ x: 3, y: 3, color: "#FF6B7A" }, { x: 9, y: 3, color: "#FFB347" }];
const TOKEN_CELLS = [{ x: 2, y: 7 }, { x: 5, y: 7 }, { x: 9, y: 7 }];
const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const keyDir = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };

export default class PacmanGame {
  constructor(host) {
    this.host = host; this.pack = host.pack;
    this.rounds = this.pack.rounds;
    this.roundIndex = 0;
    this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.correctCount = 0; this.wrongCount = 0;
    this.locked = true; this.ended = false;
    this.tokens = []; this.ghosts = [];
    this.invincibleUntil = 0;
    this.particles = [];
    this.player = { cx: START.x, cy: START.y, fromX: START.x, fromY: START.y, toX: START.x, toY: START.y, t: 0, dir: DIRS.left, nextDir: DIRS.left };
    this.raf = 0; this.lastT = 0; this.startAt = 0;
    this.host.addCleanup(() => this.destroy());
  }
  start() {
    this.view = mountCanvas(this.host.stage, W, H);
    this.ctx = this.view.ctx;
    const cv = this.view.canvas;
    cv.addEventListener("pointerdown", (e) => { this.swipe = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    cv.addEventListener("pointerup", (e) => {
      if (!this.swipe || this.locked || this.host.modalOpen || this.ended) { this.swipe = null; return; }
      const dx = e.clientX - this.swipe.x, dy = e.clientY - this.swipe.y; this.swipe = null;
      if (Math.hypot(dx, dy) < 16) return;
      if (Math.abs(dx) > Math.abs(dy)) this.setDir(dx > 0 ? "right" : "left"); else this.setDir(dy > 0 ? "down" : "up");
    });
    cv.addEventListener("pointercancel", () => { this.swipe = null; });
    this.host.onKey((e) => { if (keyDir[e.key]) { e.preventDefault(); this.setDir(keyDir[e.key]); } });
    this.buildControls();
    this.startAt = this.host.clock();
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, progress: 0, time: null });
    this.setupRound();
    this.loop();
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
        <span class="mini-label">怎么移动</span>
        <div class="bottom-hint">${this.host.game.icon ? "← 滑动屏幕或按方向键 →" : ""}<br>吃对答案豆，躲开幽灵</div>
      </div>`;
    this.host.bottom.querySelectorAll("[data-dir]").forEach((b) => {
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); this.setDir(b.dataset.dir); b.classList.add("pressed"); setTimeout(() => b.classList.remove("pressed"), 120); });
    });
  }
  setDir(name) {
    if (this.locked || this.host.modalOpen || this.ended) return;
    const d = DIRS[name]; if (!d) return;
    this.player.nextDir = d;
    this.host.sfx("tap");
  }
  get round() { return this.rounds[this.roundIndex]; }
  canMove(cx, cy, d) {
    const nx = cx + d.x, ny = cy + d.y;
    return nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && MAZE[ny][nx] !== "#";
  }
  setupRound() {
    const r = this.round;
    const opts = shuffle([...r.options]);
    this.tokens = TOKEN_CELLS.map((cell, i) => ({ x: cell.x, y: cell.y, t: opts[i].t, ok: opts[i].ok, alive: true }));
    this.resetGhosts();
    this.invincibleUntil = this.host.clock() + 1200;
    this.locked = false;
    this.updatePrompt();
    this.host.setHUD({ progress: this.roundIndex / this.rounds.length });
  }
  resetGhosts() {
    this.ghosts = GHOST_START.map((g, i) => ({ cx: g.x, cy: g.y, fromX: g.x, fromY: g.y, toX: g.x, toY: g.y, t: 0, dir: i === 0 ? DIRS.left : DIRS.right, color: g.color, speed: 2.55 + this.roundIndex * 0.12 }));
  }
  updatePrompt() {
    this.host.setPrompt({
      kicker: `第 ${this.roundIndex + 1} / ${this.rounds.length} 题 · 吃对答案豆`,
      text: this.round.q,
      sub: "迷宫里有三个答案豆，吃掉正确的那个；别碰到幽灵",
    });
  }
  resetPlayer() {
    const p = this.player;
    p.cx = START.x; p.cy = START.y; p.fromX = START.x; p.fromY = START.y; p.toX = START.x; p.toY = START.y; p.t = 0; p.dir = DIRS.left; p.nextDir = DIRS.left;
  }
  posOf(e) {
    if (e.t === 0) return { x: e.cx, y: e.cy };
    return { x: e.fromX + (e.toX - e.fromX) * e.t, y: e.fromY + (e.toY - e.fromY) * e.t };
  }
  advanceEntity(e, dist) {
    let move = dist, guard = 0;
    while (move > 0 && guard++ < 6) {
      if (e.t === 0) {
        if (e.chooseDir) e.chooseDir(e);
        if (e.nextDir && this.canMove(e.cx, e.cy, e.nextDir)) e.dir = e.nextDir;
        if (!this.canMove(e.cx, e.cy, e.dir)) break;
        e.fromX = e.cx; e.fromY = e.cy; e.toX = e.cx + e.dir.x; e.toY = e.cy + e.dir.y;
      }
      const need = 1 - e.t;
      if (move >= need) {
        move -= need; e.cx = e.toX; e.cy = e.toY; e.t = 0;
      } else { e.t += move; move = 0; }
    }
  }
  ghostChoose(g) {
    const opts = [];
    for (const d of Object.values(DIRS)) if (this.canMove(g.cx, g.cy, d)) opts.push(d);
    const noBack = opts.filter((d) => !(d.x === -g.dir.x && d.y === -g.dir.y));
    const pool = noBack.length ? noBack : opts;
    if (!pool.length) return;
    if (Math.random() < 0.35) {
      const p = this.posOf(this.player);
      pool.sort((a, b) => (Math.abs(g.cx + a.x - p.x) + Math.abs(g.cy + a.y - p.y)) - (Math.abs(g.cx + b.x - p.x) + Math.abs(g.cy + b.y - p.y)));
      g.dir = pool[0];
    } else g.dir = pool[Math.floor(Math.random() * pool.length)];
  }
  loop() {
    if (this.ended) return;
    const t = this.host.clock();
    const dt = Math.min(0.045, this.lastT ? (t - this.lastT) / 1000 : 0.016);
    this.lastT = t;
    if (!this.locked && !this.host.modalOpen) this.update(dt, t);
    this.draw(t);
    this.raf = requestAnimationFrame(() => this.loop());
  }
  update(dt, t) {
    const p = this.player;
    // 玩家移动
    let move = 5.1 * dt, guard = 0;
    while (move > 0 && guard++ < 5) {
      if (p.t === 0) {
        if (this.canMove(p.cx, p.cy, p.nextDir)) p.dir = p.nextDir;
        if (!this.canMove(p.cx, p.cy, p.dir)) break;
        p.fromX = p.cx; p.fromY = p.cy; p.toX = p.cx + p.dir.x; p.toY = p.cy + p.dir.y;
      }
      const need = 1 - p.t;
      if (move >= need) { move -= need; p.cx = p.toX; p.cy = p.toY; p.t = 0; }
      else { p.t += move; move = 0; }
    }
    const pp = this.posOf(p);
    // 幽灵移动
    for (const g of this.ghosts) {
      g.nextDir = null;
      g.chooseDir = (gg) => { gg.chooseDir = null; this.ghostChoose(gg); };
      this.advanceEntity(g, g.speed * dt);
    }
    // 吃答案豆
    for (const tk of this.tokens) {
      if (!tk.alive) continue;
      if (Math.abs(pp.x - tk.x) + Math.abs(pp.y - tk.y) < 0.72) { this.eatToken(tk); return; }
    }
    // 幽灵碰撞
    if (t > this.invincibleUntil) {
      for (const g of this.ghosts) {
        const gp = this.posOf(g);
        if (Math.hypot(pp.x - gp.x, pp.y - gp.y) < 0.62) { this.hitGhost(); return; }
      }
    }
  }
  hitGhost() {
    this.lives -= 1; this.combo = 1;
    this.host.setHUD({ lives: this.lives, maxLives: this.maxLives, combo: 1 });
    this.host.sfx("wrong");
    this.host.toast("被幽灵碰到了！生命 −1", 1400);
    if (this.lives <= 0) { this.locked = true; this.finish(false); return; }
    this.resetPlayer(); this.resetGhosts(); this.invincibleUntil = this.host.clock() + 1600;
    this.particles.push({ x: this.posOf(this.player).x, y: this.posOf(this.player).y, ring: true, life: 1 });
  }
  eatToken(tk) {
    const r = this.round;
    if (tk.ok) {
      tk.alive = false;
      this.correctCount += 1;
      this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 100 + (this.combo - 1) * 20;
      this.host.setHUD({ score: this.score, combo: this.combo });
      this.host.sfx(this.combo >= 3 ? "combo" : "correct");
      this.burst(tk.x, tk.y, ["#FFE27A", "#8FE184", "#FFFFFF", "#5CC8FF"], 16);
      this.locked = true;
      this.roundIndex += 1;
      this.host.setHUD({ progress: this.roundIndex / this.rounds.length });
      if (this.roundIndex >= this.rounds.length) {
        this.score += 150;
        this.host.setHUD({ score: this.score, progress: 1 });
        setTimeout(() => { if (!this.ended) this.finish(true); }, 650);
      } else {
        this.host.toast("吃对啦！下一道门打开了", 900);
        setTimeout(() => { if (!this.ended) { this.setupRound(); this.locked = false; } }, 850);
      }
    } else {
      tk.alive = false;
      this.wrongCount += 1; this.combo = 1; this.lives -= 1;
      this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
      this.host.sfx("wrong");
      this.locked = true;
      const fail = this.lives <= 0;
      const correct = r.options.find((o) => o.ok).t;
      this.host.feedback({
        correct: false,
        title: "吃错答案豆了",
        answer: `正确答案：<b>${esc(correct)}</b>`,
        explanation: r.explain,
        continueText: fail ? "查看结算" : "继续找答案",
        onContinue: () => {
          this.resetGhosts(); this.invincibleUntil = this.host.clock() + 1200;
          this.locked = false;
          if (fail) this.finish(false);
        },
      });
    }
  }
  burst(cx, cy, colors, n) {
    const x = OX + cx * CELL + CELL / 2, y = OY + cy * CELL + CELL / 2;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 90;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: colors[i % colors.length], r: 2 + Math.random() * 2.5 });
    }
  }

  draw(t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    // 背景
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#0B1233"); bg.addColorStop(0.55, "#162759"); bg.addColorStop(1, "#221A56");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // 星点
    for (let i = 0; i < 24; i++) {
      const sx = (i * 83 + 17) % W, sy = (i * 47 + 23) % H, tw = 0.35 + 0.35 * Math.sin(t * 1.5 + i);
      ctx.fillStyle = `rgba(190,215,255,${tw})`; ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 2) * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    // 通道底色与豆子
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (MAZE[r][c] === "#") continue;
      const x = OX + c * CELL, y = OY + r * CELL;
      ctx.fillStyle = "rgba(60,100,220,.12)"; roundRect(ctx, x + 1, y + 1, CELL - 2, CELL - 2, 7); ctx.fill();
      const isToken = TOKEN_CELLS.some((tc) => tc.x === c && tc.y === r);
      if (!isToken && !(c === START.x && r === START.y)) {
        ctx.fillStyle = "rgba(160,195,255,.42)"; ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2, 1.9, 0, Math.PI * 2); ctx.fill();
      }
    }
    // 墙
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (MAZE[r][c] !== "#") continue;
      const x = OX + c * CELL, y = OY + r * CELL;
      ctx.save();
      ctx.shadowColor = "rgba(77,125,255,.75)"; ctx.shadowBlur = 9;
      const wg = ctx.createLinearGradient(x, y, x, y + CELL);
      wg.addColorStop(0, "#5C84FF"); wg.addColorStop(0.5, "#3659E8"); wg.addColorStop(1, "#223DAE");
      roundRect(ctx, x + 1.2, y + 1.2, CELL - 2.4, CELL - 2.4, 7); ctx.fillStyle = wg; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(160,195,255,.65)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + 6, y + 5); ctx.lineTo(x + CELL - 8, y + 5); ctx.stroke();
      ctx.restore();
    }
    // 答案豆
    for (const tk of this.tokens) if (tk.alive) this.drawToken(tk, t);
    // 幽灵
    for (const g of this.ghosts) this.drawGhost(g, t);
    // 玩家
    this.drawPlayer(t);
    // 粒子
    for (const p of this.particles) {
      if (p.ring) {
        const q = 1 - p.life;
        ctx.save(); ctx.globalAlpha = p.life; ctx.strokeStyle = "#FFE27A"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.x, p.y, 12 + q * 40, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      } else {
        ctx.save(); ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
  }
  drawToken(tk, t) {
    const ctx = this.ctx;
    const cx = OX + tk.x * CELL + CELL / 2, cy = OY + tk.y * CELL + CELL / 2 + Math.sin(t * 2.4 + tk.x) * 1.5;
    const w = 72, h = 32;
    ctx.save();
    ctx.shadowColor = "rgba(255,220,120,.85)"; ctx.shadowBlur = 16;
    const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
    g.addColorStop(0, "#FFF8D9"); g.addColorStop(1, "#FFD166");
    roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 15); ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#7A4B00"; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - w / 2 + 12, cy - h / 2 + 5); ctx.lineTo(cx + w / 2 - 14, cy - h / 2 + 5); ctx.stroke();
    const size = fitText(ctx, tk.t, w - 12, 14.5, 9.5, 900);
    ctx.font = `900 ${size}px "PingFang SC","Noto Sans SC","Avenir Next",sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#4A2E00"; ctx.fillText(tk.t, cx, cy + 0.5);
    ctx.restore();
  }
  drawGhost(g, t) {
    const ctx = this.ctx;
    const p = this.posOf(g);
    const x = OX + p.x * CELL + CELL / 2, y = OY + p.y * CELL + CELL / 2 + Math.sin(t * 6 + g.cx) * 1.2;
    const r = 11.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(0, 11, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r, r * 0.75);
    ctx.lineTo(-r, 0);
    ctx.arc(0, -1, r, Math.PI, 0);
    ctx.lineTo(r, r * 0.75);
    for (let i = 0; i < 3; i++) {
      const sx = r - (i * 2 * r) / 3, ex = r - ((i + 1) * 2 * r) / 3;
      ctx.quadraticCurveTo((sx + ex) / 2, r * (i % 2 ? 0.45 : 1.15), ex, r * 0.75);
    }
    ctx.closePath();
    ctx.fillStyle = g.color; ctx.fill(); ctx.strokeStyle = "#1A2348"; ctx.lineWidth = 2.4; ctx.lineJoin = "round"; ctx.stroke();
    // 眼睛
    const pp = this.posOf(this.player);
    const dx = clamp(pp.x - p.x, -1, 1) * 1.6, dy = clamp(pp.y - p.y, -1, 1) * 1.6;
    for (const sx of [-4.2, 4.2]) {
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(sx, -2.5, 3.5, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1A2348"; ctx.beginPath(); ctx.arc(sx + dx, -2.5 + dy, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  drawPlayer(t) {
    const ctx = this.ctx;
    const p = this.posOf(this.player);
    const x = OX + p.x * CELL + CELL / 2, y = OY + p.y * CELL + CELL / 2;
    const blink = t < this.invincibleUntil && Math.floor(t / 120) % 2 === 0;
    const ang = Math.atan2(this.player.dir.y, this.player.dir.x);
    const mouth = 0.08 + Math.abs(Math.sin(t * 10)) * 0.28;
    ctx.save();
    ctx.translate(x, y);
    if (blink) ctx.globalAlpha = 0.35;
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(0, 11, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(ang);
    ctx.shadowColor = "rgba(255,212,59,.8)"; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 11.5, mouth, Math.PI * 2 - mouth); ctx.closePath();
    ctx.fillStyle = "#FFD43B"; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#7A5200"; ctx.lineWidth = 2.4; ctx.lineJoin = "round"; ctx.stroke();
    ctx.fillStyle = "#24304A"; ctx.beginPath(); ctx.arc(1.5, -6, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  finish(passed) {
    if (this.ended) return;
    this.ended = true;
    const attempts = this.correctCount + this.wrongCount;
    const accuracy = attempts ? this.correctCount / attempts : 0;
    const time = Math.max(0, this.host.clock() - this.startAt);
    this.host.finish({ passed, score: this.score, accuracy, maxCombo: this.maxCombo, time, stars: starsFor(passed, accuracy) }, 550);
  }
}
