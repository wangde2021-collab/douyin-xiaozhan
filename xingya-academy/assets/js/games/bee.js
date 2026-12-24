import { clamp, esc, fitText, mountCanvas, roundRect, shuffle, starsFor } from "../core.js";

const W = 360, H = 560;

export default class BeeGame {
  constructor(host) {
    this.host = host; this.pack = host.pack; this.rounds = this.pack.rounds;
    this.roundIndex = 0; this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.correctHits = 0; this.wrongHits = 0; this.killedOk = 0;
    this.locked = true; this.ended = false;
    this.bee = { x: W / 2, targetX: W / 2, vx: 0 };
    this.enemies = []; this.bullets = []; this.particles = [];
    this.spawnQueue = []; this.spawnTimer = 0; this.fireTimer = 0; this.elapsed = 0;
    this.keyLeft = false; this.keyRight = false; this.dragging = false;
    this.raf = 0; this.lastT = 0; this.startAt = 0;
    this.host.addCleanup(() => this.destroy());
  }
  start() {
    this.view = mountCanvas(this.host.stage, W, H); this.ctx = this.view.ctx;
    const cv = this.view.canvas;
    cv.addEventListener("pointerdown", (e) => { this.dragging = true; this.pointerX = this.view.pos(e).x; cv.setPointerCapture && cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => { if (this.dragging) this.pointerX = this.view.pos(e).x; });
    cv.addEventListener("pointerup", () => { this.dragging = false; });
    cv.addEventListener("pointercancel", () => { this.dragging = false; });
    this.host.onKey((e) => {
      if (e.key === "ArrowLeft" || e.key === "a") { this.keyLeft = e.type === "keydown"; e.preventDefault(); }
      if (e.key === "ArrowRight" || e.key === "d") { this.keyRight = e.type === "keydown"; e.preventDefault(); }
    });
    const up = () => { this.keyLeft = false; this.keyRight = false; };
    window.addEventListener("keyup", up);
    this.host.addCleanup(() => window.removeEventListener("keyup", up));
    this.buildControls();
    this.startAt = this.host.clock();
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, progress: 0, time: null });
    this.setupRound(); this.loop();
  }
  destroy() { this.ended = true; cancelAnimationFrame(this.raf); if (this.view) this.view.destroy(); }
  buildControls() {
    this.host.bottom.innerHTML = `
      <div class="ctrl-row">
        <button class="ctrl-btn wide" data-move="left" aria-label="向左">◀</button>
        <div class="bottom-hint">拖动屏幕或按住按钮移动<br>小蜜蜂会自动发射，只打符合题意的目标</div>
        <button class="ctrl-btn wide" data-move="right" aria-label="向右">▶</button>
      </div>`;
    this.host.bottom.querySelectorAll("[data-move]").forEach((b) => {
      const key = b.dataset.move === "left" ? "keyLeft" : "keyRight";
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); this[key] = true; b.classList.add("pressed"); });
      const end = () => { this[key] = false; b.classList.remove("pressed"); };
      b.addEventListener("pointerup", end); b.addEventListener("pointercancel", end); b.addEventListener("pointerleave", end);
    });
  }
  get round() { return this.rounds[this.roundIndex]; }
  setupRound() {
    this.enemies = []; this.bullets = []; this.particles = [];
    this.spawnQueue = shuffle([...this.round.items]);
    this.spawnTimer = 0.25; this.fireTimer = 0; this.killedOk = 0; this.elapsed = 0;
    this.locked = false;
    this.host.setPrompt({ kicker: `第 ${this.roundIndex + 1} / ${this.rounds.length} 波 · 只打对的`, text: this.round.prompt, sub: "打中不属于这一类的目标会扣生命，放走正确目标也会扣生命" });
    this.host.setHUD({ progress: this.roundIndex / this.rounds.length });
  }
  loop() {
    if (this.ended) return;
    const t = this.host.clock();
    const dt = Math.min(0.045, this.lastT ? (t - this.lastT) / 1000 : 0.016); this.lastT = t;
    if (!this.locked && !this.host.modalOpen) this.update(dt, t);
    this.draw(t); this.raf = requestAnimationFrame(() => this.loop());
  }
  update(dt, t) {
    const b = this.bee;
    if (this.dragging) b.targetX = this.pointerX;
    if (this.keyLeft) b.targetX -= 360 * dt;
    if (this.keyRight) b.targetX += 360 * dt;
    b.targetX = clamp(b.targetX, 30, W - 30);
    const nx = b.x + (b.targetX - b.x) * Math.min(1, dt * 13);
    b.vx = (nx - b.x) / Math.max(dt, 0.001); b.x = nx;
    // 发射
    this.fireTimer -= dt;
    if (this.fireTimer <= 0) { this.fireTimer = 0.36; this.bullets.push({ x: b.x, y: 486, vy: -640 }); this.host.sfx("shoot"); }
    // 生成敌机
    this.elapsed += dt;
    if (this.spawnQueue.length && this.elapsed >= this.spawnTimer) {
      const item = this.spawnQueue.shift();
      const lane = (this.enemies.length + Math.floor(Math.random() * 3)) % 5;
      this.enemies.push({ x: 52 + lane * 64 + (Math.random() * 20 - 10), y: -34, item, alive: true, phase: Math.random() * 6, vy: 30 + this.roundIndex * 2.5 + Math.random() * 8 });
      this.spawnTimer = this.elapsed + 0.58;
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.y += e.vy * dt; e.x += Math.sin(t * 1.7 + e.phase) * 16 * dt;
      e.x = clamp(e.x, 34, W - 34);
      if (e.y > H + 34) {
        e.alive = false;
        if (e.item.ok) this.escapeCorrect(e);
        if (this.locked) return;
      }
    }
    // 子弹
    for (const bu of this.bullets) {
      bu.y += bu.vy * dt;
      if (bu.y < -20) { bu.dead = true; continue; }
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(bu.x - e.x, bu.y - (e.y + 2)) < 25) { bu.dead = true; this.hitEnemy(e); break; }
      }
      if (this.locked) return;
    }
    this.bullets = this.bullets.filter((x) => !x.dead);
    // 粒子
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.life -= dt * 1.6; }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
  hitEnemy(e) {
    e.alive = false;
    if (e.item.ok) {
      this.correctHits += 1; this.killedOk += 1;
      this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 100 + (this.combo - 1) * 20;
      this.host.setHUD({ score: this.score, combo: this.combo, progress: (this.roundIndex + this.killedOk / 3) / this.rounds.length });
      this.host.sfx(this.combo >= 3 ? "combo" : "pop");
      this.burst(e.x, e.y, ["#FFD166", "#FF7A8A", "#7FE7C4", "#FFFFFF"], 12);
      if (this.killedOk >= 3) {
        this.locked = true;
        this.score += 120; this.roundIndex += 1;
        this.host.setHUD({ score: this.score, progress: this.roundIndex / this.rounds.length });
        this.host.sfx("correct");
        if (this.roundIndex >= this.rounds.length) { this.score += 150; this.host.setHUD({ score: this.score, progress: 1 }); setTimeout(() => { if (!this.ended) this.finish(true); }, 700); }
        else { this.host.toast("这一波清干净啦！", 850); setTimeout(() => { if (!this.ended) { this.setupRound(); this.locked = false; } }, 950); }
      }
    } else {
      this.wrongHits += 1; this.combo = 1; this.lives -= 1;
      this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
      this.host.sfx("wrong");
      this.burst(e.x, e.y, ["#FF6B7A", "#FFFFFF", "#FFB347"], 10);
      this.locked = true;
      const fail = this.lives <= 0;
      const correctList = this.round.items.filter((i) => i.ok).map((i) => i.t).join("、");
      this.host.feedback({
        correct: false, title: "打错目标了",
        answer: `这一波要打的是：<b>${esc(correctList)}</b>`,
        explanation: this.round.explain, continueText: fail ? "查看结算" : "继续这一波",
        onContinue: () => { this.locked = false; if (fail) this.finish(false); },
      });
    }
  }
  escapeCorrect(e) {
    this.lives -= 1; this.combo = 1;
    this.host.setHUD({ lives: this.lives, maxLives: this.maxLives, combo: 1 });
    this.host.sfx("wrong");
    this.host.toast(`“${e.item.t}”是正确答案，飞走了！生命 −1`, 1500);
    if (this.lives <= 0) { this.locked = true; this.finish(false); return; }
    // 从顶部重新飞入
    this.spawnQueue.push(e.item);
    this.spawnTimer = Math.min(this.spawnTimer, this.elapsed + 0.4);
  }
  burst(x, y, colors, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130; this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: colors[i % colors.length], r: 2 + Math.random() * 2.6 }); }
  }
  draw(t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#12143C"); bg.addColorStop(0.5, "#2A1C63"); bg.addColorStop(1, "#4B246E");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // 星星
    for (let i = 0; i < 34; i++) {
      const sx = (i * 97 + 13) % W, sy = (i * 53 + 19) % 430, tw = 0.25 + 0.4 * Math.abs(Math.sin(t * 1.3 + i));
      ctx.fillStyle = `rgba(220,225,255,${tw})`; ctx.beginPath(); ctx.arc(sx, sy, 0.8 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    // 月亮
    ctx.save(); ctx.shadowColor = "rgba(255,236,170,.65)"; ctx.shadowBlur = 26; ctx.fillStyle = "#FFEFC2"; ctx.beginPath(); ctx.arc(302, 66, 26, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.beginPath(); ctx.arc(70, 150, 42, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(300, 260, 54, 0, Math.PI * 2); ctx.fill();
    // 底部云层
    const cg = ctx.createLinearGradient(0, 470, 0, H); cg.addColorStop(0, "rgba(90,60,150,0)"); cg.addColorStop(1, "rgba(35,25,80,.9)");
    ctx.fillStyle = cg; ctx.fillRect(0, 450, W, H - 450);
    for (const e of this.enemies) if (e.alive) this.drawEnemy(e, t);
    // 子弹
    for (const b of this.bullets) {
      ctx.save(); ctx.shadowColor = "#FFE27A"; ctx.shadowBlur = 12;
      ctx.fillStyle = "#FFF4B8"; roundRect(ctx, b.x - 3, b.y - 12, 6, 18, 3); ctx.fill();
      ctx.restore();
    }
    this.drawBee(t);
    for (const p of this.particles) { ctx.save(); ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  }
  drawEnemy(e, t) {
    const ctx = this.ctx; const x = e.x, y = e.y + Math.sin(t * 3 + e.phase) * 2;
    ctx.save();
    // 翅膀
    ctx.fillStyle = "rgba(255,255,255,.28)";
    ctx.beginPath(); ctx.ellipse(x - 26, y - 6, 13, 7, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 26, y - 6, 13, 7, 0.5, 0, Math.PI * 2); ctx.fill();
    // 机身光晕
    ctx.shadowColor = "rgba(255,140,200,.55)"; ctx.shadowBlur = 14;
    const g = ctx.createLinearGradient(0, y - 20, 0, y + 20); g.addColorStop(0, "#FF9BC2"); g.addColorStop(1, "#B14CD8");
    roundRect(ctx, x - 34, y - 20, 68, 40, 20); ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#43165E"; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = "#FFE27A"; ctx.beginPath(); ctx.arc(x - 24, y + 1, 5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#43165E"; ctx.lineWidth = 1.8; ctx.stroke();
    // 标签
    ctx.fillStyle = "#FFFDF5"; roundRect(ctx, x - 25, y - 14, 50, 28, 14); ctx.fill();
    ctx.strokeStyle = "rgba(67,22,94,.25)"; ctx.lineWidth = 1.5; ctx.stroke();
    const size = fitText(ctx, e.item.t, 44, 14.5, 9.5, 900);
    ctx.font = `900 ${size}px "PingFang SC","Noto Sans SC",sans-serif`; ctx.fillStyle = "#3C1659"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(e.item.t, x, y + 0.5);
    ctx.restore();
  }
  drawBee(t) {
    const ctx = this.ctx; const b = this.bee; const x = b.x, y = 510 + Math.sin(t * 5) * 2.5;
    const tilt = clamp(b.vx / 900, -0.22, 0.22);
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    // 翅膀
    ctx.fillStyle = "rgba(190,235,255,.72)"; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.5;
    const flap = Math.sin(t * 40) * 4;
    ctx.beginPath(); ctx.ellipse(-13, -19 - flap, 10, 16, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(13, -19 - flap, 10, 16, 0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 身体
    ctx.shadowColor = "rgba(255,210,80,.7)"; ctx.shadowBlur = 16;
    const g = ctx.createLinearGradient(0, -22, 0, 24); g.addColorStop(0, "#FFE066"); g.addColorStop(1, "#FFB02E");
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 22, 0, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#6B3E00"; ctx.lineWidth = 2.8; ctx.stroke();
    // 条纹
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 24, 22, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = "#3B2A12"; roundRect(ctx, -8, -24, 7, 48, 2); ctx.fill(); roundRect(ctx, 6, -24, 7, 48, 2); ctx.fill();
    ctx.restore();
    // 脸
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-8, -5, 6, 0, Math.PI * 2); ctx.arc(8, -5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2B1B05"; ctx.beginPath(); ctx.arc(-7, -4, 3, 0, Math.PI * 2); ctx.arc(9, -4, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#6B3E00"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(1, 4, 5, 0.15, Math.PI - 0.15); ctx.stroke();
    // 尾刺
    ctx.fillStyle = "#3B2A12"; ctx.beginPath(); ctx.moveTo(-23, 8); ctx.lineTo(-34, 12); ctx.lineTo(-22, 15); ctx.closePath(); ctx.fill();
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
