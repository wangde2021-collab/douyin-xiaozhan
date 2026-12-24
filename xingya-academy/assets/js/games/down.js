import { clamp, esc, mountCanvas, roundRect, shuffle, starsFor } from "../core.js";

const W = 360, H = 580;
const GAP = 230, R = 16, PW = 98, PH = 44, PGAP = 11, PX0 = (W - (3 * PW + 2 * PGAP)) / 2;
const START_Y = 190;

function wrapLines(ctx, text, maxW, maxSize, weight) {
  for (let size = maxSize; size >= 10; size -= 1) {
    ctx.font = `${weight} ${size}px "PingFang SC","Noto Sans SC",sans-serif`;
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
  return { size: 10, lines: [text.slice(0, 6)] };
}

export default class DownGame {
  constructor(host) {
    this.host = host; this.pack = host.pack; this.rounds = this.pack.rounds;
    this.roundIndex = 0; this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.correctHits = 0; this.wrongHits = 0;
    this.locked = true; this.ended = false;
    this.player = { x: W / 2, y: START_Y - 190, vy: 0, r: R };
    this.cameraY = 0; this.particles = []; this.floors = [];
    this.dragging = false; this.targetX = W / 2; this.keyLeft = false; this.keyRight = false; this.dropped = false;
    this.raf = 0; this.lastT = 0; this.startAt = 0;
    this.host.addCleanup(() => this.destroy());
  }
  start() {
    this.view = mountCanvas(this.host.stage, W, H); this.ctx = this.view.ctx;
    const cv = this.view.canvas;
    cv.addEventListener("pointerdown", (e) => { if (this.locked || this.host.modalOpen || this.ended) return; this.dragging = true; this.targetX = clamp(this.view.pos(e).x, 20, W - 20); cv.setPointerCapture && cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => { if (this.dragging) this.targetX = clamp(this.view.pos(e).x, 20, W - 20); });
    cv.addEventListener("pointerup", () => { this.dragging = false; });
    cv.addEventListener("pointercancel", () => { this.dragging = false; });
    this.host.onKey((e) => {
      if (e.key === "ArrowLeft" || e.key === "a") { this.keyLeft = true; e.preventDefault(); }
      if (e.key === "ArrowRight" || e.key === "d") { this.keyRight = true; e.preventDefault(); }
    });
    const up = (e) => { if (e.key === "ArrowLeft" || e.key === "a") this.keyLeft = false; if (e.key === "ArrowRight" || e.key === "d") this.keyRight = false; };
    window.addEventListener("keyup", up);
    this.host.addCleanup(() => window.removeEventListener("keyup", up));
    this.host.bottom.innerHTML = `
      <div class="ctrl-row">
        <button class="ctrl-btn wide" data-move="left" aria-label="向左">◀</button>
        <div class="bottom-hint">左右拖动屏幕或按住按钮<br>落到正确答案的平台，选错或踩空都会扣生命</div>
        <button class="ctrl-btn wide" data-move="right" aria-label="向右">▶</button>
      </div>`;
    this.host.bottom.querySelectorAll("[data-move]").forEach((b) => {
      const key = b.dataset.move === "left" ? "keyLeft" : "keyRight";
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); this[key] = true; b.classList.add("pressed"); });
      const end = () => { this[key] = false; b.classList.remove("pressed"); };
      b.addEventListener("pointerup", end); b.addEventListener("pointercancel", end); b.addEventListener("pointerleave", end);
    });
    this.floors = this.rounds.map((r, i) => {
      const order = shuffle([0, 1, 2]);
      return {
        y: START_Y + i * GAP, q: r.q, answer: r.answer, explain: r.explain, options: r.options,
        plats: order.map((idx, j) => ({ x: PX0 + j * (PW + PGAP), y: START_Y + i * GAP, w: PW, h: PH, text: r.options[idx], ok: idx === r.answer })),
      };
    });
    this.startAt = this.host.clock();
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, progress: 0, time: null });
    this.setupRound();
    this.loop();
  }
  destroy() { this.ended = true; cancelAnimationFrame(this.raf); if (this.view) this.view.destroy(); }
  get round() { return this.rounds[this.roundIndex]; }
  get floor() { return this.floors[Math.min(this.roundIndex, this.floors.length - 1)]; }
  camTarget() { return clamp(this.player.y - 255, -55, this.floors[this.floors.length - 1].y + 250 - H); }
  setupRound() {
    const f = this.floor;
    this.player.x = W / 2; this.targetX = W / 2; this.player.y = f.y - 190; this.player.vy = 0;
    this.cameraY = this.camTarget(); this.dragging = false; this.dropped = false; this.particles = [];
    this.locked = false;
    this.host.setPrompt({ kicker: `第 ${this.roundIndex + 1} / ${this.rounds.length} 层 · 选对平台`, text: f.q, sub: "左右移动小探险家，落到写着正确答案的平台上" });
    this.host.setHUD({ progress: this.roundIndex / this.rounds.length });
  }
  loop() {
    if (this.ended) return;
    const t = this.host.clock();
    const dt = Math.min(0.04, this.lastT ? (t - this.lastT) / 1000 : 0.016); this.lastT = t;
    if (!this.locked && !this.host.modalOpen) this.update(dt);
    this.draw(t); this.raf = requestAnimationFrame(() => this.loop());
  }
  update(dt) {
    const p = this.player, f = this.floor;
    // 水平移动
    if (this.dragging) {
      const dx = this.targetX - p.x, step = 470 * dt;
      p.x += clamp(dx, -step, step);
    } else {
      if (this.keyLeft) p.x -= 390 * dt;
      if (this.keyRight) p.x += 390 * dt;
    }
    if (this.dragging || this.keyLeft || this.keyRight) this.dropped = true;
    p.x = clamp(p.x, 20, W - 20);
    // 重力：第一次移动后才开始下落，留出读题时间
    const prevBottom = p.y + p.r;
    if (this.dropped) {
      p.vy = Math.min(660, p.vy + 1050 * dt);
      p.y += p.vy * dt;
    }
    // 平台碰撞
    if (this.dropped && p.vy > 0) {
      for (const pl of f.plats) {
        if (prevBottom <= pl.y + 2 && p.y + p.r >= pl.y && p.x > pl.x - 6 && p.x < pl.x + pl.w + 6) {
          p.y = pl.y - p.r; p.vy = 0;
          this.land(pl);
          return;
        }
      }
    }
    // 踩空
    if (this.dropped && p.y - p.r > f.y + 92) { this.miss(); return; }
    // 相机
    this.cameraY += (this.camTarget() - this.cameraY) * Math.min(1, dt * 4.5);
    for (const pt of this.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 200 * dt; pt.life -= dt * 1.5; }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }
  land(pl) {
    const p = this.player;
    if (pl.ok) {
      this.correctHits += 1; this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 120 + (this.combo - 1) * 25;
      this.host.setHUD({ score: this.score, combo: this.combo });
      this.host.sfx(this.combo >= 3 ? "combo" : "correct");
      this.burst(pl.x + pl.w / 2, pl.y, ["#7BE3C4", "#FFE27A", "#FFFFFF"], 14);
      const next = this.roundIndex + 1;
      this.host.setHUD({ progress: next / this.rounds.length });
      if (next >= this.floors.length) {
        this.locked = true; this.score += 150; this.host.setHUD({ score: this.score, progress: 1 });
        this.host.sfx("win");
        p.vy = -220;
        setTimeout(() => { if (!this.ended) this.finish(true); }, 700);
      } else {
        this.roundIndex = next;
        p.vy = -470; this.host.sfx("jump");
        this.updatePrompt();
      }
    } else {
      this.wrongHits += 1; this.combo = 1; this.lives -= 1;
      this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
      this.host.sfx("wrong");
      this.burst(pl.x + pl.w / 2, pl.y, ["#FF6B7A", "#FFB347", "#FFFFFF"], 12);
      this.locked = true;
      const fail = this.lives <= 0; const f = this.floor;
      this.host.feedback({
        correct: false, title: "踩错平台了",
        answer: `正确答案：<b>${esc(f.options[f.answer])}</b>`,
        explanation: f.explain, continueText: fail ? "查看结算" : "回到上一层再试",
        onContinue: () => { if (fail) this.finish(false); else { this.setupRound(); this.locked = false; } },
      });
    }
  }
  miss() {
    this.lives -= 1; this.combo = 1;
    this.host.setHUD({ lives: this.lives, maxLives: this.maxLives, combo: 1 });
    this.host.sfx("wrong");
    if (this.lives <= 0) { this.locked = true; this.finish(false); return; }
    this.host.toast("踩空了！生命 −1", 1200);
    const f = this.floor; this.player.y = f.y - 190; this.player.x = W / 2; this.targetX = W / 2; this.player.vy = 0; this.cameraY = this.camTarget();
  }
  updatePrompt() {
    const f = this.floor;
    this.host.setPrompt({ kicker: `第 ${this.roundIndex + 1} / ${this.rounds.length} 层 · 选对平台`, text: f.q, sub: "左右移动小探险家，落到写着正确答案的平台上" });
  }
  burst(x, y, colors, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130; this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: colors[i % colors.length], r: 2 + Math.random() * 2.5 }); }
  }
  draw(t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#0C1E3E"); bg.addColorStop(0.5, "#143A55"); bg.addColorStop(1, "#0A1830");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // 远景光晕
    for (let i = 0; i < 6; i++) { const gy = ((i * 150 - this.cameraY * 0.25) % (H + 200) + H + 200) % (H + 200) - 100; const rg = ctx.createRadialGradient(60 + i * 55, gy, 4, 60 + i * 55, gy, 120); rg.addColorStop(0, "rgba(90,190,220,.12)"); rg.addColorStop(1, "rgba(90,190,220,0)"); ctx.fillStyle = rg; ctx.fillRect(0, gy - 120, W, 240); }
    // 两侧石壁
    ctx.fillStyle = "rgba(6,14,32,.55)"; ctx.fillRect(0, 0, 16, H); ctx.fillRect(W - 16, 0, 16, H);
    ctx.strokeStyle = "rgba(130,190,230,.18)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(16, H); ctx.moveTo(W - 16, 0); ctx.lineTo(W - 16, H); ctx.stroke();
    for (let i = 0; i < 12; i++) { const y = ((i * 70 - (this.cameraY * 0.6) % 70) % 70 + 70) % 70 + i * 50 - 30; ctx.fillStyle = "rgba(150,200,240,.06)"; ctx.fillRect(0, y, 16, 2); ctx.fillRect(W - 16, y, 16, 2); }

    ctx.save(); ctx.translate(0, -this.cameraY);
    // 当前层高亮光
    const f = this.floor;
    const fg = ctx.createLinearGradient(0, f.y - 30, 0, f.y + 110); fg.addColorStop(0, "rgba(110,230,200,0)"); fg.addColorStop(0.35, "rgba(110,230,200,.10)"); fg.addColorStop(1, "rgba(110,230,200,0)");
    ctx.fillStyle = fg; ctx.fillRect(18, f.y - 30, W - 36, 140);
    // 各层平台
    for (let i = 0; i < this.floors.length; i++) {
      const fl = this.floors[i];
      if (fl.y - this.cameraY < -120 || fl.y - this.cameraY > H + 120) continue;
      const passed = i < this.roundIndex;
      // 层数标签
      ctx.fillStyle = "rgba(255,255,255,.12)"; roundRect(ctx, 22, fl.y - 34, 62, 20, 10); ctx.fill();
      ctx.font = '800 10.5px "PingFang SC","Noto Sans SC",sans-serif'; ctx.fillStyle = "rgba(225,245,255,.8)"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(`第 ${i + 1} 层`, 53, fl.y - 23.5);
      for (const pl of fl.plats) this.drawPlatform(pl, passed, i === this.roundIndex, t);
    }
    // 粒子
    for (const pt of this.particles) { ctx.save(); ctx.globalAlpha = clamp(pt.life, 0, 1); ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    // 玩家
    this.drawPlayer(t);
    ctx.restore();
  }
  drawPlatform(pl, passed, current, t) {
    const ctx = this.ctx;
    const done = passed && pl.ok;
    ctx.save();
    if (passed && !pl.ok) ctx.globalAlpha = 0.42;
    ctx.shadowColor = done ? "rgba(110,230,190,.35)" : "rgba(0,0,0,.4)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
    let c1 = "#FFF4D8", c2 = "#FFD38A", stroke = "#8A5A12", ink = "#4B2E00";
    if (current) { c1 = "#E9FFF8"; c2 = "#9AEBD4"; stroke = "#0E7A68"; ink = "#064A40"; }
    if (done) { c1 = "#C7F5E7"; c2 = "#79D4BE"; stroke = "#0E7A68"; ink = "#064A40"; }
    const g = ctx.createLinearGradient(0, pl.y, 0, pl.y + pl.h); g.addColorStop(0, c1); g.addColorStop(1, c2);
    roundRect(ctx, pl.x, pl.y, pl.w, pl.h, 15); ctx.fillStyle = g; ctx.fill();
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = stroke; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.55)"; roundRect(ctx, pl.x + 9, pl.y + 5, pl.w - 18, 5, 2.5); ctx.fill();
    // 底纹
    ctx.fillStyle = "rgba(0,0,0,.10)"; roundRect(ctx, pl.x + 8, pl.y + pl.h - 10, pl.w - 16, 5, 2.5); ctx.fill();
    const lay = wrapLines(ctx, pl.text, pl.w - 16, 15, 900);
    ctx.font = `900 ${lay.size}px "PingFang SC","Noto Sans SC",sans-serif`; ctx.fillStyle = ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const lh = lay.size * 1.16, sy = pl.y + pl.h / 2 + 2 - ((lay.lines.length - 1) * lh) / 2;
    lay.lines.forEach((line, i) => ctx.fillText(line, pl.x + pl.w / 2, sy + i * lh));
    if (done) { ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(pl.x + pl.w - 12, pl.y + 12, 6, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#12856F"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pl.x + pl.w - 15, pl.y + 12); ctx.lineTo(pl.x + pl.w - 13, pl.y + 14.5); ctx.lineTo(pl.x + pl.w - 9, pl.y + 9.5); ctx.stroke(); }
    ctx.restore();
  }
  drawPlayer(t) {
    const ctx = this.ctx; const p = this.player;
    const x = p.x, y = p.y;
    const tilt = clamp((this.dragging ? this.targetX - p.x : (this.keyRight ? 40 : this.keyLeft ? -40 : 0)) / 200, -0.25, 0.25);
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    // 影子
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(0, R + 2, R * 0.9, 5, 0, 0, Math.PI * 2); ctx.fill();
    // 围巾
    ctx.fillStyle = "#FF7A59"; ctx.beginPath(); ctx.moveTo(-10, 8); ctx.quadraticCurveTo(-24, 12 + Math.sin(t * 12) * 3, -22, 22 + Math.sin(t * 10) * 3); ctx.quadraticCurveTo(-12, 18, -4, 13); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#B8402A"; ctx.lineWidth = 1.6; ctx.stroke();
    // 身体
    ctx.shadowColor = "rgba(255,214,140,.65)"; ctx.shadowBlur = 14;
    const g = ctx.createLinearGradient(0, -R, 0, R); g.addColorStop(0, "#FFE9B8"); g.addColorStop(1, "#FFB35C");
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#6B3E00"; ctx.lineWidth = 2.6; ctx.stroke();
    // 头顶嫩芽
    ctx.strokeStyle = "#2E7D32"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, -R + 2); ctx.lineTo(1, -R - 7); ctx.stroke();
    ctx.fillStyle = "#63C96A"; ctx.beginPath(); ctx.ellipse(-5, -R - 6, 6, 3.4, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#8FE184"; ctx.beginPath(); ctx.ellipse(6, -R - 8, 6, 3.4, 0.5, 0, Math.PI * 2); ctx.fill();
    // 脸
    ctx.fillStyle = "#3B2405"; ctx.beginPath(); ctx.arc(-5, -2, 2.4, 0, Math.PI * 2); ctx.arc(5, -2, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(-6, -3, 0.9, 0, Math.PI * 2); ctx.arc(4, -3, 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#6B3E00"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 3, 5, 0.15, Math.PI - 0.15); ctx.stroke();
    ctx.fillStyle = "rgba(255,120,100,.45)"; ctx.beginPath(); ctx.arc(-10, 3, 3, 0, Math.PI * 2); ctx.arc(10, 3, 3, 0, Math.PI * 2); ctx.fill();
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
