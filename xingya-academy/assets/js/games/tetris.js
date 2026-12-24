import { clamp, esc, mountCanvas, roundRect, shuffle, starsFor } from "../core.js";

const W = 360, H = 560;
const COLS = 7, ROWS = 12, CELL = 32;
const BX = (W - COLS * CELL) / 2, BY = 104;
const PALETTE = [
  ["#FF8A80", "#E04848"], ["#FFD166", "#E39A1A"], ["#7EE0C3", "#1FA98A"], ["#6FC3FF", "#2B7DE0"],
  ["#B39DFF", "#6C4BE0"], ["#FF9EC4", "#DB4E8E"], ["#9BE370", "#4E9E2E"], ["#FFB570", "#DD7420"],
];

export default class TetrisGame {
  constructor(host) {
    this.host = host; this.pack = host.pack; this.rounds = this.pack.rounds;
    this.roundIndex = 0; this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.correctHits = 0; this.overflows = 0;
    this.locked = true; this.ended = false;
    this.board = []; this.piece = null; this.queue = []; this.particles = [];
    this.dropTimer = 0; this.gravity = 0.62;
    this.raf = 0; this.lastT = 0; this.startAt = 0;
    this.host.addCleanup(() => this.destroy());
  }
  start() {
    this.view = mountCanvas(this.host.stage, W, H); this.ctx = this.view.ctx;
    this.host.onKey((e) => {
      if (e.key === "ArrowLeft" || e.key === "a") { e.preventDefault(); this.act("left"); }
      if (e.key === "ArrowRight" || e.key === "d") { e.preventDefault(); this.act("right"); }
      if (e.key === "ArrowDown" || e.key === "s") { e.preventDefault(); this.act("down"); }
      if (e.key === " " || e.key === "ArrowUp" || e.key === "w") { e.preventDefault(); this.act("drop"); }
    });
    this.host.bottom.innerHTML = `
      <div class="ctrl-row">
        <button class="ctrl-btn wide" data-act="left" aria-label="左移"><span class="stack">◀<small>左移</small></span></button>
        <button class="ctrl-btn wide" data-act="down" aria-label="下移"><span class="stack">▼<small>下移</small></span></button>
        <button class="ctrl-btn wide" data-act="right" aria-label="右移"><span class="stack">▶<small>右移</small></span></button>
        <button class="ctrl-btn wide accent" data-act="drop" aria-label="落下"><span class="stack">落下<small>直落</small></span></button>
      </div>`;
    this.host.bottom.querySelectorAll("[data-act]").forEach((b) => {
      let timer = null, hold = null;
      const act = b.dataset.act;
      const stop = () => { clearTimeout(hold); clearInterval(timer); timer = null; b.classList.remove("pressed"); };
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault(); b.classList.add("pressed"); this.act(act);
        if (act !== "drop") { hold = setTimeout(() => { timer = setInterval(() => this.act(act), 110); }, 260); }
      });
      b.addEventListener("pointerup", stop); b.addEventListener("pointercancel", stop); b.addEventListener("pointerleave", stop);
      this.host.addCleanup(stop);
    });
    this.startAt = this.host.clock();
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, progress: 0, time: null });
    this.setupRound(); this.loop();
  }
  destroy() { this.ended = true; cancelAnimationFrame(this.raf); if (this.view) this.view.destroy(); }
  get round() { return this.rounds[this.roundIndex]; }
  makeQueue() {
    const target = Array.from(this.round.target);
    const decoyPool = [];
    for (const r of this.rounds) for (const ch of Array.from(r.target)) if (!target.includes(ch)) decoyPool.push(ch);
    const decoys = shuffle(decoyPool).slice(0, 3);
    return shuffle([...target.map((ch) => ({ ch, ok: true })), ...decoys.map((ch) => ({ ch, ok: false }))]);
  }
  setupRound() {
    this.board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.queue = this.makeQueue(); this.particles = []; this.piece = null;
    this.dropTimer = 0; this.gravity = Math.max(0.4, 0.62 - this.roundIndex * 0.04);
    this.locked = false;
    this.host.setPrompt({ kicker: `第 ${this.roundIndex + 1} / ${this.rounds.length} 题 · 拼出目标`, text: `拼出「${this.round.target}」`, sub: `提示：${this.round.hint}｜横排或竖排连成目标即可消除` });
    this.host.setHUD({ progress: this.roundIndex / this.rounds.length });
    this.spawn();
  }
  nextToken() {
    if (!this.queue.length) this.queue = this.makeQueue();
    return this.queue.shift();
  }
  spawn() {
    if (this.locked || this.ended) return;
    const token = this.nextToken();
    const col = [3, 2, 4, 1, 5, 0, 6].find((c) => !this.board[0][c]);
    if (col === undefined) { this.overflow(); return; }
    this.piece = { col, row: 0, ch: token.ch, ok: token.ok };
    this.dropTimer = 0;
  }
  canMove(dc, dr) {
    const p = this.piece; if (!p) return false;
    const nc = p.col + dc, nr = p.row + dr;
    if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) return false;
    return !this.board[nr][nc];
  }
  act(kind) {
    if (this.locked || this.host.modalOpen || this.ended || !this.piece) return;
    if (kind === "left") { if (this.canMove(-1, 0)) { this.piece.col -= 1; this.host.sfx("tap"); } }
    else if (kind === "right") { if (this.canMove(1, 0)) { this.piece.col += 1; this.host.sfx("tap"); } }
    else if (kind === "down") {
      if (this.canMove(0, 1)) { this.piece.row += 1; this.dropTimer = 0; this.host.sfx("tap"); }
      else this.lockPiece();
    } else if (kind === "drop") {
      while (this.canMove(0, 1)) this.piece.row += 1;
      this.lockPiece();
    }
  }
  lockPiece() {
    const p = this.piece; if (!p) return;
    this.board[p.row][p.col] = { ch: p.ch, ok: p.ok, flash: 0 };
    this.piece = null; this.host.sfx("hit");
    const match = this.findMatch();
    if (match) this.clearMatch(match);
    else this.spawn();
  }
  findMatch() {
    const target = this.round.target;
    for (let r = 0; r < ROWS; r++) {
      let line = "";
      for (let c = 0; c < COLS; c++) line += this.board[r][c] ? this.board[r][c].ch : "·";
      const idx = line.indexOf(target);
      if (idx >= 0) return Array.from({ length: target.length }, (_, i) => [r, idx + i]);
    }
    for (let c = 0; c < COLS; c++) {
      let line = "";
      for (let r = 0; r < ROWS; r++) line += this.board[r][c] ? this.board[r][c].ch : "·";
      const idx = line.indexOf(target);
      if (idx >= 0) return Array.from({ length: target.length }, (_, i) => [idx + i, c]);
    }
    return null;
  }
  clearMatch(cells) {
    this.locked = true;
    this.correctHits += 1; this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += 120 + (this.combo - 1) * 25;
    this.host.setHUD({ score: this.score, combo: this.combo });
    this.host.sfx(this.combo >= 3 ? "combo" : "correct");
    for (const [r, c] of cells) {
      const b = this.board[r][c];
      if (b) this.burst(BX + c * CELL + CELL / 2, BY + r * CELL + CELL / 2, [PALETTE[b.ch.charCodeAt(0) % PALETTE.length][0], "#FFFFFF", "#FFE27A"], 9);
      this.board[r][c] = null;
    }
    const next = this.roundIndex + 1;
    this.host.setHUD({ progress: next / this.rounds.length });
    if (next >= this.rounds.length) {
      this.score += 150; this.host.setHUD({ score: this.score, progress: 1 });
      setTimeout(() => { if (!this.ended) this.finish(true); }, 800);
    } else {
      this.host.toast(`拼出 ${this.round.target} ！`, 850);
      setTimeout(() => { if (!this.ended) { this.roundIndex = next; this.setupRound(); this.locked = false; } }, 950);
    }
  }
  overflow() {
    this.piece = null; this.overflows += 1; this.combo = 1; this.lives -= 1;
    this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
    this.host.sfx("wrong"); this.locked = true;
    const fail = this.lives <= 0; const r = this.round;
    this.host.feedback({
      correct: false, title: "方块堆到顶了",
      answer: `正确拼法：<b>${esc(r.target)}</b>`,
      explanation: `${r.hint}。${r.explain}`, continueText: fail ? "查看结算" : "清空方块再来",
      onContinue: () => { if (fail) this.finish(false); else { this.setupRound(); this.locked = false; } },
    });
  }
  burst(x, y, colors, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130; this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: colors[i % colors.length], r: 2 + Math.random() * 2.5 }); }
  }
  loop() {
    if (this.ended) return;
    const t = this.host.clock();
    const dt = Math.min(0.045, this.lastT ? (t - this.lastT) / 1000 : 0.016); this.lastT = t;
    if (!this.locked && !this.host.modalOpen) {
      if (this.piece) {
        this.dropTimer += dt;
        if (this.dropTimer >= this.gravity) {
          this.dropTimer = 0;
          if (this.canMove(0, 1)) this.piece.row += 1; else this.lockPiece();
        }
      }
      for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt * 1.5; }
      this.particles = this.particles.filter((p) => p.life > 0);
    }
    this.draw(t); this.raf = requestAnimationFrame(() => this.loop());
  }
  draw(t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#0F1B45"); bg.addColorStop(0.55, "#1B2E6E"); bg.addColorStop(1, "#2A1B5E");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) { const sx = (i * 79 + 23) % W, sy = (i * 59 + 13) % H; ctx.fillStyle = `rgba(190,215,255,${0.1 + 0.2 * Math.abs(Math.sin(t * 1.2 + i))})`; ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 2) * 0.6, 0, Math.PI * 2); ctx.fill(); }
    this.drawTarget(t);
    // 棋盘
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    roundRect(ctx, BX - 9, BY - 9, COLS * CELL + 18, ROWS * CELL + 18, 18); ctx.fillStyle = "rgba(8,16,46,.82)"; ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(130,170,255,.4)"; ctx.lineWidth = 2; roundRect(ctx, BX - 9, BY - 9, COLS * CELL + 18, ROWS * CELL + 18, 18); ctx.stroke();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const x = BX + c * CELL, y = BY + r * CELL;
      ctx.fillStyle = (r + c) % 2 ? "rgba(90,130,230,.08)" : "rgba(90,130,230,.13)";
      roundRect(ctx, x + 1.5, y + 1.5, CELL - 3, CELL - 3, 6); ctx.fill();
      const b = this.board[r][c]; if (b) this.drawTile(x + 1.5, y + 1.5, CELL - 3, b.ch, false, t);
    }
    if (this.piece) {
      const x = BX + this.piece.col * CELL, y = BY + this.piece.row * CELL;
      // 落点阴影
      let gr = this.piece.row; while (gr + 1 < ROWS && !this.board[gr + 1][this.piece.col]) gr++;
      if (gr !== this.piece.row) { ctx.save(); ctx.globalAlpha = 0.18; roundRect(ctx, x + 1.5, BY + gr * CELL + 1.5, CELL - 3, CELL - 3, 6); ctx.fillStyle = "#BFE3FF"; ctx.fill(); ctx.restore(); }
      this.drawTile(x + 1.5, y + 1.5, CELL - 3, this.piece.ch, true, t);
    }
    // 下一个
    const next = this.queue[0];
    ctx.fillStyle = "rgba(255,255,255,.1)"; roundRect(ctx, 22, 502, 100, 42, 13); ctx.fill();
    ctx.font = '800 11px "PingFang SC","Noto Sans SC",sans-serif'; ctx.fillStyle = "rgba(220,235,255,.75)"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText("下一个", 32, 523);
    if (next) { const c1 = PALETTE[next.ch.charCodeAt(0) % PALETTE.length]; const g = ctx.createLinearGradient(0, 508, 0, 536); g.addColorStop(0, c1[0]); g.addColorStop(1, c1[1]); roundRect(ctx, 84, 508, 28, 28, 7); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1.5; ctx.stroke(); ctx.font = '900 17px "Avenir Next","PingFang SC",sans-serif'; ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText(next.ch, 98, 523); }
    ctx.font = '700 11px "PingFang SC","Noto Sans SC",sans-serif'; ctx.fillStyle = "rgba(220,235,255,.55)"; ctx.textAlign = "right"; ctx.fillText("横排 / 竖排 连成目标", 338, 523);
    // 粒子
    for (const p of this.particles) { ctx.save(); ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  }
  drawTarget(t) {
    const ctx = this.ctx; const r = this.round;
    ctx.save();
    ctx.shadowColor = "rgba(255,206,100,.4)"; ctx.shadowBlur = 14;
    const g = ctx.createLinearGradient(0, 14, 0, 80); g.addColorStop(0, "rgba(255,248,224,.98)"); g.addColorStop(1, "rgba(255,222,150,.98)");
    roundRect(ctx, 20, 14, W - 40, 66, 17); ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#7A4A00"; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = "#7A4A00"; roundRect(ctx, 30, 22, 50, 19, 9.5); ctx.fill();
    ctx.font = '800 10.5px "PingFang SC","Noto Sans SC",sans-serif'; ctx.fillStyle = "#FFF6DC"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("拼出", 55, 32);
    const chars = Array.from(r.target); const tw = 30, gap = 4; const total = chars.length * tw + (chars.length - 1) * gap; let sx = W / 2 - total / 2;
    chars.forEach((ch, i) => {
      const x = sx + i * (tw + gap);
      ctx.fillStyle = "#3D2600"; roundRect(ctx, x, 24, tw, 30, 8); ctx.fill();
      ctx.fillStyle = "#FFF6DC"; ctx.font = '900 19px "Avenir Next","PingFang SC",sans-serif'; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(ch, x + tw / 2, 40);
    });
    ctx.font = '700 11px "PingFang SC","Noto Sans SC",sans-serif'; ctx.fillStyle = "#6B4200"; ctx.textAlign = "center"; ctx.fillText(`提示：${r.hint}`, W / 2, 67);
    ctx.restore();
  }
  drawTile(x, y, size, ch, active, t) {
    const ctx = this.ctx; const [c1, c2] = PALETTE[ch.charCodeAt(0) % PALETTE.length];
    ctx.save();
    if (active) { ctx.shadowColor = c1; ctx.shadowBlur = 16; }
    const g = ctx.createLinearGradient(0, y, 0, y + size); g.addColorStop(0, c1); g.addColorStop(1, c2);
    roundRect(ctx, x, y, size, size, 7); ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = active ? "rgba(255,255,255,.95)" : "rgba(255,255,255,.55)"; ctx.lineWidth = active ? 2.2 : 1.5; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.25)"; roundRect(ctx, x + 4, y + 3, size - 8, 6, 3); ctx.fill();
    ctx.font = `900 ${Math.floor(size * 0.58)}px "Avenir Next","PingFang SC","Noto Sans SC",sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fillText(ch, x + size / 2, y + size / 2 + 2.5);
    ctx.fillStyle = "#FFFFFF"; ctx.fillText(ch, x + size / 2, y + size / 2 + 1);
    ctx.restore();
  }

  finish(passed) {
    if (this.ended) return;
    this.ended = true;
    const attempts = this.correctHits + this.overflows;
    const accuracy = attempts ? this.correctHits / attempts : 0;
    this.host.finish({ passed, score: this.score, accuracy, maxCombo: this.maxCombo, time: Math.max(0, this.host.clock() - this.startAt), stars: starsFor(passed, accuracy) }, 550);
  }
}
