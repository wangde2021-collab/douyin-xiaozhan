import { clamp, esc, fitText, mountCanvas, roundRect, shuffle, starsFor } from "../core.js";

const W = 360, H = 560;
const COLS = 7, ROWS = 5, R = 17.5, ROW_H = 31;
const X0 = (W - (COLS * R * 2 + R)) / 2;
const Y0 = 70;
const CORRECT_COLOR = "#FF5E8A";
const DECOY_COLORS = ["#4FC3F7", "#7ED957", "#FFD166", "#B388FF", "#FF9F43", "#4DD0E1"];
const SHOOTER = { x: W / 2, y: 512 };

function cellCenter(r, c) { return { x: X0 + R + c * R * 2 + (r % 2 ? R : 0), y: Y0 + r * ROW_H }; }
function neighbors(r, c) {
  const out = [[r, c - 1], [r, c + 1]];
  if (r % 2 === 0) out.push([r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]);
  else out.push([r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]);
  return out.filter(([rr, cc]) => rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS);
}

export default class BubbleGame {
  constructor(host) {
    this.host = host; this.pack = host.pack; this.rounds = this.pack.rounds;
    this.roundIndex = 0; this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.correctHits = 0; this.wrongShots = 0;
    this.locked = true; this.ended = false;
    this.grid = []; this.shot = null; this.particles = [];
    this.aimAngle = -Math.PI / 2; this.aiming = false; this.aimMoved = false;
    this.raf = 0; this.lastT = 0; this.startAt = 0;
    this.host.addCleanup(() => this.destroy());
  }
  start() {
    this.view = mountCanvas(this.host.stage, W, H); this.ctx = this.view.ctx;
    const cv = this.view.canvas;
    cv.addEventListener("pointerdown", (e) => {
      if (this.locked || this.host.modalOpen || this.ended) return;
      this.aiming = true; this.aimMoved = false; this.updateAim(e);
    });
    cv.addEventListener("pointermove", (e) => { if (this.aiming) { this.aimMoved = true; this.updateAim(e); } });
    cv.addEventListener("pointerup", () => {
      if (!this.aiming) return;
      this.aiming = false;
      if (!this.locked && !this.host.modalOpen && !this.ended) this.shoot();
    });
    cv.addEventListener("pointercancel", () => { this.aiming = false; });
    this.host.onKey((e) => {
      if (e.key === "ArrowLeft") { this.aimAngle = clamp(this.aimAngle - 0.08, -Math.PI + 0.28, -0.28); e.preventDefault(); }
      if (e.key === "ArrowRight") { this.aimAngle = clamp(this.aimAngle + 0.08, -Math.PI + 0.28, -0.28); e.preventDefault(); }
      if (e.key === " " || e.key === "ArrowUp") { if (!this.shot && !this.locked) this.shoot(); e.preventDefault(); }
    });
    this.host.bottom.innerHTML = `<div class="bottom-hint solo">按住屏幕瞄准，松手发射泡泡<br>把彩色泡泡打到 3 个正确答案泡泡旁边，凑成同色三连</div>`;
    this.startAt = this.host.clock();
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, progress: 0, time: null });
    this.setupRound(); this.loop();
  }
  destroy() { this.ended = true; cancelAnimationFrame(this.raf); if (this.view) this.view.destroy(); }
  get round() { return this.rounds[this.roundIndex]; }
  updateAim(e) {
    const p = this.view.pos(e);
    let ang = Math.atan2(p.y - SHOOTER.y, p.x - SHOOTER.x);
    if (ang > 0) ang = p.x >= SHOOTER.x ? -0.28 : -Math.PI + 0.28;
    this.aimAngle = clamp(ang, -Math.PI + 0.28, -0.28);
  }
  setupRound() {
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    const r = 1 + Math.floor(Math.random() * 2);
    const c = 2 + Math.floor(Math.random() * 3);
    const third = r % 2 === 0 ? [r + 1, c] : [r + 1, c + 1];
    const trio = [[r, c], [r, c + 1], third];
    const used = new Set(trio.map(([a, b]) => `${a},${b}`));
    const rest = [];
    for (let rr = 0; rr <= 2; rr++) for (let cc = 0; cc < COLS; cc++) if (!used.has(`${rr},${cc}`)) rest.push([rr, cc]);
    const shuffled = shuffle(rest).slice(0, 6);
    trio.forEach(([rr, cc], i) => { this.grid[rr][cc] = { color: CORRECT_COLOR, ok: true, t: this.round.correct[i], pop: 0 }; });
    shuffled.forEach(([rr, cc], i) => { this.grid[rr][cc] = { color: DECOY_COLORS[i % DECOY_COLORS.length], ok: false, t: this.round.decoys[i], pop: 0 }; });
    this.shot = null; this.particles = []; this.aimAngle = -Math.PI / 2; this.aiming = false;
    this.locked = false;
    this.host.setPrompt({ kicker: `第 ${this.roundIndex + 1} / ${this.rounds.length} 题 · 同色三连`, text: this.round.prompt, sub: "发射器里是正确答案的颜色，让 3 个正确答案泡泡连在一起" });
    this.host.setHUD({ progress: this.roundIndex / this.rounds.length });
  }
  shoot() {
    if (this.shot || this.locked) return;
    this.shot = { x: SHOOTER.x, y: SHOOTER.y - 12, vx: Math.cos(this.aimAngle) * 660, vy: Math.sin(this.aimAngle) * 660 };
    this.host.sfx("shoot");
  }
  loop() {
    if (this.ended) return;
    const t = this.host.clock();
    const dt = Math.min(0.04, this.lastT ? (t - this.lastT) / 1000 : 0.016); this.lastT = t;
    if (!this.locked && !this.host.modalOpen) this.update(dt);
    this.draw(t); this.raf = requestAnimationFrame(() => this.loop());
  }
  update(dt) {
    if (this.shot) {
      const s = this.shot;
      const steps = Math.max(1, Math.ceil((Math.hypot(s.vx, s.vy) * dt) / 7));
      for (let i = 0; i < steps; i++) {
        s.x += (s.vx * dt) / steps; s.y += (s.vy * dt) / steps;
        if (s.x < R) { s.x = R; s.vx = Math.abs(s.vx); }
        if (s.x > W - R) { s.x = W - R; s.vx = -Math.abs(s.vx); }
        if (s.y < 34) { this.attachShot(); return; }
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          const b = this.grid[r][c]; if (!b) continue;
          const p = cellCenter(r, c);
          if (Math.hypot(s.x - p.x, s.y - p.y) < R * 2 - 2) { this.attachShot(); return; }
        }
      }
    }
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt * 1.5; }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
  attachShot() {
    const s = this.shot; this.shot = null;
    let best = null, bd = 1e9;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (this.grid[r][c]) continue;
      const p = cellCenter(r, c), d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < bd) { bd = d; best = [r, c]; }
    }
    if (!best) { this.failShot(); return; }
    const [r, c] = best;
    this.grid[r][c] = { color: CORRECT_COLOR, ok: true, t: "答", pop: 0 };
    // 查找同色连通块
    const seen = new Set(), queue = [[r, c]], cluster = [];
    seen.add(`${r},${c}`);
    while (queue.length) {
      const [rr, cc] = queue.shift(); cluster.push([rr, cc]);
      for (const [nr, nc] of neighbors(rr, cc)) {
        const key = `${nr},${nc}`;
        if (seen.has(key)) continue;
        const b = this.grid[nr][nc];
        if (b && b.color === CORRECT_COLOR) { seen.add(key); queue.push([nr, nc]); }
      }
    }
    if (cluster.length >= 3) {
      this.correctHits += 1; this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 100 + (this.combo - 1) * 25;
      this.host.setHUD({ score: this.score, combo: this.combo });
      this.host.sfx(this.combo >= 3 ? "combo" : "pop");
      for (const [rr, cc] of cluster) {
        const p = cellCenter(rr, cc); this.burst(p.x, p.y, [this.grid[rr][cc].color, "#FFFFFF", "#FFE27A"], 7);
        this.grid[rr][cc] = null;
      }
      this.locked = true;
      const next = this.roundIndex + 1;
      this.host.setHUD({ progress: next / this.rounds.length });
      if (next >= this.rounds.length) {
        this.score += 150; this.host.setHUD({ score: this.score, progress: 1 });
        setTimeout(() => { if (!this.ended) this.finish(true); }, 750);
      } else {
        this.host.toast("三个连成一线，击破！", 850);
        setTimeout(() => { if (!this.ended) { this.roundIndex = next; this.setupRound(); this.locked = false; } }, 950);
      }
    } else {
      this.grid[r][c] = null;
      this.failShot();
    }
  }
  failShot() {
    this.wrongShots += 1; this.combo = 1; this.lives -= 1;
    this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
    this.host.sfx("wrong"); this.locked = true;
    const fail = this.lives <= 0;
    const r = this.round;
    this.host.feedback({
      correct: false, title: "泡泡没连成三个",
      answer: `正确答案：<b>${esc(r.correct.join("、"))}</b>`,
      explanation: r.explain, continueText: fail ? "查看结算" : "重新排列再试",
      onContinue: () => { if (fail) this.finish(false); else { this.setupRound(); this.locked = false; } },
    });
  }
  burst(x, y, colors, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 130; this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: colors[i % colors.length], r: 2 + Math.random() * 2.5 }); }
  }
  draw(t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#10265A"); bg.addColorStop(0.55, "#174C7A"); bg.addColorStop(1, "#1C2B5E");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 28; i++) { const sx = (i * 83 + 17) % W, sy = (i * 67 + 29) % (H - 80); const a = 0.1 + 0.25 * Math.abs(Math.sin(t * 1.2 + i)); ctx.fillStyle = `rgba(200,235,255,${a})`; ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill(); }
    // 顶部装饰边
    ctx.fillStyle = "rgba(8,20,52,.55)"; roundRect(ctx, 20, 24, W - 40, 9, 5); ctx.fill();
    ctx.fillStyle = "rgba(140,210,255,.5)"; roundRect(ctx, 20, 24, W - 40, 3, 2); ctx.fill();
    // 泡泡
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const b = this.grid[r][c]; if (!b) continue;
      const p = cellCenter(r, c); this.drawBubble(p.x, p.y + Math.sin(t * 2 + r + c) * 1.2, b.t, b.color, R, b.ok);
    }
    // 瞄准虚线
    if (!this.shot && !this.locked) {
      let x = SHOOTER.x, y = SHOOTER.y - 14, vx = Math.cos(this.aimAngle), vy = Math.sin(this.aimAngle);
      ctx.save();
      for (let i = 0; i < 30; i++) {
        x += vx * 17; y += vy * 17;
        if (x < R) { x = R; vx = Math.abs(vx); } if (x > W - R) { x = W - R; vx = -Math.abs(vx); }
        if (y < 34) break;
        let hit = false;
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { if (!this.grid[r][c]) continue; const p = cellCenter(r, c); if (Math.hypot(x - p.x, y - p.y) < R * 2) { hit = true; break; } }
        if (hit) break;
        ctx.fillStyle = `rgba(255,255,255,${0.6 - i * 0.017})`; ctx.beginPath(); ctx.arc(x, y, 3.1 - i * 0.05, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    // 飞行泡泡
    if (this.shot) this.drawBubble(this.shot.x, this.shot.y, "答", CORRECT_COLOR, R, true);
    // 发射器
    ctx.save();
    ctx.fillStyle = "#0D1C45"; ctx.strokeStyle = "#5C86D8"; ctx.lineWidth = 3;
    roundRect(ctx, SHOOTER.x - 36, SHOOTER.y + 4, 72, 38, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(120,170,255,.35)"; roundRect(ctx, SHOOTER.x - 26, SHOOTER.y + 10, 52, 7, 3.5); ctx.fill();
    // 炮口方向
    ctx.translate(SHOOTER.x, SHOOTER.y - 2); ctx.rotate(this.aimAngle + Math.PI / 2);
    ctx.fillStyle = "#2A4C99"; roundRect(ctx, -12, -24, 24, 26, 8); ctx.fill(); ctx.strokeStyle = "#8BB7FF"; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    this.drawBubble(SHOOTER.x, SHOOTER.y - 12, "答", CORRECT_COLOR, R, true);
    // 粒子
    for (const p of this.particles) { ctx.save(); ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  }
  drawBubble(x, y, label, color, r, gloss) {
    const ctx = this.ctx;
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = 12; ctx.globalAlpha = 0.95;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
    ctx.shadowBlur = 0;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,.75)"); g.addColorStop(0.35, "rgba(255,255,255,.12)"); g.addColorStop(1, "rgba(0,0,0,.2)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.42, r * 0.24, r * 0.14, -0.6, 0, Math.PI * 2); ctx.fill();
    if (label) {
      const size = fitText(ctx, label, r * 1.82, 12.5, 8, 900);
      ctx.font = `900 ${size}px "Avenir Next","PingFang SC","Noto Sans SC",sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 3; ctx.fillStyle = "#FFFFFF";
      ctx.fillText(label, x, y + 1);
    }
    ctx.restore();
  }

  finish(passed) {
    if (this.ended) return;
    this.ended = true;
    const attempts = this.correctHits + this.wrongShots;
    const accuracy = attempts ? this.correctHits / attempts : 0;
    this.host.finish({ passed, score: this.score, accuracy, maxCombo: this.maxCombo, time: Math.max(0, this.host.clock() - this.startAt), stars: starsFor(passed, accuracy) }, 550);
  }
}
