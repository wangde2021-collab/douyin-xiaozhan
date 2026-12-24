import { clamp, esc, fitText, mountCanvas, roundRect, shuffle, starsFor } from "../core.js";

const W = 360, H = 560;
const SHOOTER = { x: 180, y: 512 };
const SPACING = 50, R = 21;
const COLORS = [["#3ED0B8", "#0E756E"], ["#FF8A80", "#B83244"], ["#6FC3FF", "#2259B8"], ["#B39DFF", "#5C38C0"], ["#FFD166", "#BC7E0A"], ["#7EE0C3", "#168E72"]];
const WAYPOINTS = [
  { x: 20, y: 48 }, { x: 316, y: 48 }, { x: 316, y: 128 }, { x: 44, y: 128 }, { x: 44, y: 216 },
  { x: 316, y: 216 }, { x: 316, y: 306 }, { x: 52, y: 306 }, { x: 52, y: 396 }, { x: 300, y: 396 }, { x: 300, y: 466 },
];

function buildPath(wp) {
  const raw = [];
  const push = (x, y) => { const last = raw[raw.length - 1]; if (!last || Math.hypot(last.x - x, last.y - y) > 0.5) raw.push({ x, y }); };
  const line = (a, b) => { const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6)); for (let i = 0; i <= n; i++) push(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n); };
  let cur = wp[0]; push(cur.x, cur.y);
  for (let i = 1; i < wp.length - 1; i++) {
    const p0 = wp[i - 1], p1 = wp[i], p2 = wp[i + 1];
    const v1x = p1.x - p0.x, v1y = p1.y - p0.y, v2x = p2.x - p1.x, v2y = p2.y - p1.y;
    const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
    const rr = Math.min(30, l1 / 2, l2 / 2);
    const a = { x: p1.x - (v1x / l1) * rr, y: p1.y - (v1y / l1) * rr };
    const b = { x: p1.x + (v2x / l2) * rr, y: p1.y + (v2y / l2) * rr };
    line(cur, a);
    for (let k = 1; k <= 10; k++) { const t = k / 10, u = 1 - t; push(u * u * a.x + 2 * u * t * p1.x + t * t * b.x, u * u * a.y + 2 * u * t * p1.y + t * t * b.y); }
    cur = b;
  }
  line(cur, wp[wp.length - 1]);
  let d = 0;
  for (let i = 0; i < raw.length; i++) { if (i) d += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y); raw[i].d = d; }
  return { pts: raw, total: d };
}

export default class ZumaGame {
  constructor(host) {
    this.host = host; this.pack = host.pack; this.rounds = this.pack.rounds;
    this.roundIndex = 0; this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.correctHits = 0; this.wrongHits = 0;
    this.locked = true; this.ended = false;
    this.items = []; this.baseDist = 40; this.speed = 24; this.shot = null; this.particles = [];
    this.aimAngle = -Math.PI / 2; this.aiming = false;
    this.raf = 0; this.lastT = 0; this.startAt = 0;
    this.host.addCleanup(() => this.destroy());
  }
  start() {
    this.path = buildPath(WAYPOINTS);
    this.view = mountCanvas(this.host.stage, W, H); this.ctx = this.view.ctx;
    const cv = this.view.canvas;
    cv.addEventListener("pointerdown", (e) => {
      if (this.locked || this.host.modalOpen || this.ended) return;
      this.aiming = true; this.updateAim(e); cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener("pointermove", (e) => { if (this.aiming) this.updateAim(e); });
    cv.addEventListener("pointerup", () => { if (!this.aiming) return; this.aiming = false; if (!this.locked && !this.host.modalOpen && !this.ended) this.shoot(); });
    cv.addEventListener("pointercancel", () => { this.aiming = false; });
    this.host.onKey((e) => {
      if (e.key === "ArrowLeft") { this.aimAngle = clamp(this.aimAngle - 0.07, -Math.PI + 0.25, -0.25); e.preventDefault(); }
      if (e.key === "ArrowRight") { this.aimAngle = clamp(this.aimAngle + 0.07, -Math.PI + 0.25, -0.25); e.preventDefault(); }
      if (e.key === " " || e.key === "ArrowUp") { if (!this.shot && !this.locked) this.shoot(); e.preventDefault(); }
    });
    this.host.bottom.innerHTML = `<div class="bottom-hint solo">按住屏幕瞄准，松手发射<br>看准写着正确答案的球再打，打错或让球滚到终点都会扣生命</div>`;
    this.startAt = this.host.clock();
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, progress: 0, time: null });
    this.setupRound(); this.loop();
  }
  destroy() { this.ended = true; cancelAnimationFrame(this.raf); if (this.view) this.view.destroy(); }
  get round() { return this.rounds[this.roundIndex]; }
  updateAim(e) {
    const p = this.view.pos(e);
    let ang = Math.atan2(p.y - SHOOTER.y, p.x - SHOOTER.x);
    if (ang > 0) ang = p.x >= SHOOTER.x ? -0.25 : -Math.PI + 0.25;
    this.aimAngle = clamp(ang, -Math.PI + 0.25, -0.25);
  }
  setupRound() {
    const r = this.round;
    this.items = shuffle([{ t: r.answer, ok: true }, ...r.decoys.map((t) => ({ t, ok: false }))]);
    this.baseDist = 36; this.speed = 24 + this.roundIndex * 2.4; this.shot = null; this.particles = [];
    this.chainColor = COLORS[this.roundIndex % COLORS.length];
    this.aimAngle = -Math.PI / 2; this.aiming = false; this.locked = false;
    this.host.setPrompt({ kicker: `第 ${this.roundIndex + 1} / ${this.rounds.length} 题 · 击中答案球`, text: r.q, sub: "轨道上的球都是同一种颜色，瞄准写着正确答案的那一颗" });
    this.host.setHUD({ progress: this.roundIndex / this.rounds.length });
  }
  shoot() {
    if (this.shot || this.locked) return;
    this.shot = { x: SHOOTER.x, y: SHOOTER.y - 16, vx: Math.cos(this.aimAngle) * 690, vy: Math.sin(this.aimAngle) * 690 };
    this.host.sfx("shoot");
  }
  posAt(dist) {
    const pts = this.path.pts, d = clamp(dist, 0, this.path.total);
    let lo = 0, hi = pts.length - 1;
    while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (pts[mid].d <= d) lo = mid; else hi = mid; }
    const a = pts[lo], b = pts[hi], span = b.d - a.d || 1, t = (d - a.d) / span;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
  loop() {
    if (this.ended) return;
    const t = this.host.clock();
    const dt = Math.min(0.04, this.lastT ? (t - this.lastT) / 1000 : 0.016); this.lastT = t;
    if (!this.locked && !this.host.modalOpen) this.update(dt);
    this.draw(t); this.raf = requestAnimationFrame(() => this.loop());
  }
  update(dt) {
    this.baseDist += this.speed * dt;
    const front = this.baseDist + (this.items.length - 1) * SPACING;
    if (front >= this.path.total) { this.reachEnd(); return; }
    if (this.shot) {
      const s = this.shot, steps = Math.max(1, Math.ceil((Math.hypot(s.vx, s.vy) * dt) / 6));
      for (let i = 0; i < steps; i++) {
        s.x += (s.vx * dt) / steps; s.y += (s.vy * dt) / steps;
        if (s.x < -30 || s.x > W + 30 || s.y < -30 || s.y > H + 30) { this.shot = null; break; }
        let hit = -1;
        for (let k = 0; k < this.items.length; k++) {
          const p = this.posAt(this.baseDist + k * SPACING);
          if (Math.hypot(s.x - p.x, s.y - p.y) < R + 9) { hit = k; break; }
        }
        if (hit >= 0) { this.hitBall(hit); return; }
      }
    }
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt * 1.6; }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
  hitBall(index) {
    const item = this.items[index]; const pos = this.posAt(this.baseDist + index * SPACING);
    this.shot = null;
    if (item.ok) {
      this.items.splice(index, 1);
      this.correctHits += 1; this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 110 + (this.combo - 1) * 25;
      this.host.setHUD({ score: this.score, combo: this.combo });
      this.host.sfx(this.combo >= 3 ? "combo" : "pop");
      this.burst(pos.x, pos.y, [this.chainColor[0], "#FFFFFF", "#FFE27A", this.chainColor[1]], 20);
      this.locked = true;
      const next = this.roundIndex + 1;
      this.host.setHUD({ progress: next / this.rounds.length });
      if (next >= this.rounds.length) {
        this.score += 150; this.host.setHUD({ score: this.score, progress: 1 });
        setTimeout(() => { if (!this.ended) this.finish(true); }, 750);
      } else {
        this.host.toast("命中答案球！", 850);
        setTimeout(() => { if (!this.ended) { this.roundIndex = next; this.setupRound(); this.locked = false; } }, 950);
      }
    } else {
      this.wrongHits += 1; this.combo = 1; this.lives -= 1;
      this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
      this.host.sfx("wrong");
      this.burst(pos.x, pos.y, ["#FF6B7A", "#FFFFFF", "#FFB347"], 12);
      this.locked = true;
      const fail = this.lives <= 0; const r = this.round;
      this.host.feedback({
        correct: false, title: "打错答案球了",
        answer: `正确答案：<b>${esc(r.answer)}</b>`,
        explanation: r.explain, continueText: fail ? "查看结算" : "继续瞄准",
        onContinue: () => { if (fail) this.finish(false); else this.locked = false; },
      });
    }
  }
  reachEnd() {
    this.lives -= 1; this.combo = 1;
    this.host.setHUD({ lives: this.lives, maxLives: this.maxLives, combo: 1 });
    this.host.sfx("wrong");
    if (this.lives <= 0) { this.locked = true; this.finish(false); return; }
    this.host.toast("答案球滚到终点了！生命 −1，重新出发", 1500);
    this.baseDist = 36; this.shot = null;
  }
  burst(x, y, colors, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 140; this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: colors[i % colors.length], r: 2 + Math.random() * 2.8 }); }
  }
  draw(t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#1B1038"); bg.addColorStop(0.5, "#2C1B55"); bg.addColorStop(1, "#101B3E");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 30; i++) { const sx = (i * 89 + 17) % W, sy = (i * 61 + 27) % H; ctx.fillStyle = `rgba(220,200,255,${0.08 + 0.2 * Math.abs(Math.sin(t * 1.1 + i))})`; ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill(); }
    // 轨道
    const pts = this.path.pts;
    ctx.save();
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = "rgba(10,8,30,.65)"; ctx.lineWidth = 52; ctx.stroke();
    ctx.strokeStyle = "rgba(120,100,200,.32)"; ctx.lineWidth = 44; ctx.stroke();
    ctx.strokeStyle = "rgba(200,185,255,.14)"; ctx.lineWidth = 30; ctx.stroke();
    ctx.setLineDash([2, 16]); ctx.strokeStyle = "rgba(220,210,255,.28)"; ctx.lineWidth = 4; ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    // 终点
    const end = this.path.pts[this.path.pts.length - 1];
    ctx.save(); ctx.shadowColor = "rgba(255,140,160,.8)"; ctx.shadowBlur = 16;
    ctx.strokeStyle = "#FF8A9A"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(end.x, end.y, 24 + Math.sin(t * 4) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0; ctx.fillStyle = "#FF8A9A"; ctx.font = '900 12px "PingFang SC","Noto Sans SC",sans-serif'; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("终点", end.x, end.y + 1);
    ctx.restore();
    // 球列（从后往前画）
    for (let i = 0; i < this.items.length; i++) {
      const p = this.posAt(this.baseDist + i * SPACING);
      this.drawBall(p.x, p.y, this.items[i].t, this.chainColor, false, t + i);
    }
    // 瞄准线
    if (!this.shot && !this.locked) {
      ctx.save();
      for (let i = 0; i < 26; i++) {
        const d = 30 + i * 16, x = SHOOTER.x + Math.cos(this.aimAngle) * d, y = SHOOTER.y - 14 + Math.sin(this.aimAngle) * d;
        if (x < 0 || x > W || y < 0) break;
        ctx.fillStyle = `rgba(255,255,255,${0.55 - i * 0.02})`; ctx.beginPath(); ctx.arc(x, y, 3.2 - i * 0.07, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (this.shot) this.drawBall(this.shot.x, this.shot.y, "?", this.chainColor, true, t);
    // 发射器
    ctx.save();
    ctx.fillStyle = "#150E33"; ctx.strokeStyle = "#8B7BE0"; ctx.lineWidth = 3;
    roundRect(ctx, SHOOTER.x - 42, SHOOTER.y + 2, 84, 44, 20); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(150,130,255,.35)"; roundRect(ctx, SHOOTER.x - 30, SHOOTER.y + 9, 60, 7, 3.5); ctx.fill();
    ctx.translate(SHOOTER.x, SHOOTER.y - 4); ctx.rotate(this.aimAngle + Math.PI / 2);
    ctx.fillStyle = "#3A2B78"; roundRect(ctx, -13, -26, 26, 28, 9); ctx.fill(); ctx.strokeStyle = "#B5A8FF"; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    this.drawBall(SHOOTER.x, SHOOTER.y - 16, "?", this.chainColor, true, t);
    // 粒子
    for (const p of this.particles) { ctx.save(); ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  }
  drawBall(x, y, label, colors, shooter, t) {
    const ctx = this.ctx; const [c1, c2] = colors;
    ctx.save();
    ctx.shadowColor = shooter ? "rgba(255,230,140,.8)" : c1; ctx.shadowBlur = shooter ? 18 : 10;
    const g = ctx.createRadialGradient(x - 7, y - 8, 2, x, y, R);
    g.addColorStop(0, "#FFFFFF"); g.addColorStop(0.18, c1); g.addColorStop(1, c2);
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = shooter ? "#FFF3C4" : "rgba(255,255,255,.75)"; ctx.lineWidth = shooter ? 3 : 2.2; ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, R - 1, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.ellipse(x - 7, y - 10, 6, 3.2, -0.6, 0, Math.PI * 2); ctx.fill();
    const chars = Array.from(label);
    if (chars.length > 4) {
      const cut = Math.ceil(chars.length / 2), l1 = chars.slice(0, cut).join(""), l2 = chars.slice(cut).join("");
      const s1 = fitText(ctx, l1, 32, 11.5, 8, 900), s2 = fitText(ctx, l2, 32, 11.5, 8, 900);
      ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 2;
      ctx.font = `900 ${s1}px "Avenir Next","PingFang SC",sans-serif`; ctx.fillText(l1, x, y - 5.5);
      ctx.font = `900 ${s2}px "Avenir Next","PingFang SC",sans-serif`; ctx.fillText(l2, x, y + 7);
    } else {
      const size = fitText(ctx, label, 33, 15, 9, 900);
      ctx.font = `900 ${size}px "Avenir Next","PingFang SC","Noto Sans SC",sans-serif`; ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 2; ctx.fillText(label, x, y + 0.5);
    }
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
