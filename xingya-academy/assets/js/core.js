import { GAMES, BANKS, SUBJECTS } from "./data.js";
import { UI, GAME_ART, LOGO, MASCOT, ui, art } from "./icons.js";

/* ---------------- 工具 ---------------- */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function sample(arr, n, rng = Math.random) {
  return shuffle(arr, rng).slice(0, n);
}
export function fmtTime(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
export function starsFor(passed, accuracy = 0.8) {
  if (!passed) return 0;
  if (accuracy >= 0.92) return 3;
  if (accuracy >= 0.72) return 2;
  return 1;
}
export function getGame(id) { return GAMES.find((g) => g.id === id); }
export function subjectOf(pack) { return SUBJECTS[pack.subject]; }

/* ---------------- 本地存储 ---------------- */
const STORE_KEY = "xingya_academy_v1";
const defaultData = () => ({
  sound: true, best: {}, subjectPlays: {}, totalPlays: 0, lastGame: null, lastPack: null,
  daily: { date: "", count: 0, games: [] },
});
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const Store = {
  data: defaultData(),
  load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) this.data = Object.assign(defaultData(), JSON.parse(raw));
    } catch (e) { this.data = defaultData(); }
    if (!this.data.daily || this.data.daily.date !== todayStr()) this.data.daily = { date: todayStr(), count: 0, games: [] };
    return this.data;
  },
  save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(this.data)); } catch (e) {} },
  bestOf(gameId, packId) { return (this.data.best[gameId] && this.data.best[gameId][packId]) || null; },
  gameBest(gameId) {
    const row = this.data.best[gameId] || {};
    const entries = Object.values(row);
    if (!entries.length) return null;
    return { score: Math.max(...entries.map((e) => e.score || 0)), stars: Math.max(...entries.map((e) => e.stars || 0)) };
  },
  bestStars(gameId) { const b = this.gameBest(gameId); return b ? b.stars : 0; },
  totalStars() { return GAMES.reduce((s, g) => s + this.bestStars(g.id), 0); },
  completedPacks() {
    let n = 0;
    for (const g of GAMES) n += Object.keys(this.data.best[g.id] || {}).length;
    return n;
  },
  playedGames() { return GAMES.filter((g) => this.gameBest(g.id)).length; },
  record(gameId, packId, res) {
    const prev = this.bestOf(gameId, packId);
    const newBest = !prev || res.score > prev.score || (res.stars > prev.stars && res.score >= (prev.score || 0));
    this.data.best[gameId] = this.data.best[gameId] || {};
    const cur = this.data.best[gameId][packId] || { score: 0, stars: 0, plays: 0 };
    this.data.best[gameId][packId] = {
      score: Math.max(cur.score || 0, res.score || 0),
      stars: Math.max(cur.stars || 0, res.stars || 0),
      plays: (cur.plays || 0) + 1,
      at: Date.now(),
    };
    this.data.totalPlays = (this.data.totalPlays || 0) + 1;
    const subjKey = BANKS[packId] && BANKS[packId].subject;
    if (subjKey) {
      this.data.subjectPlays = this.data.subjectPlays || {};
      this.data.subjectPlays[subjKey] = (this.data.subjectPlays[subjKey] || 0) + 1;
    }
    this.data.lastGame = gameId;
    this.data.lastPack = packId;
    if (res.passed) {
      const today = todayStr();
      if (!this.data.daily || this.data.daily.date !== today) this.data.daily = { date: today, count: 0, games: [] };
      if (!this.data.daily.games.includes(gameId)) {
        this.data.daily.games.push(gameId);
        this.data.daily.count = this.data.daily.games.length;
      }
    }
    this.save();
    return { newBest, prev };
  },
  reset() { this.data = defaultData(); this.data.daily.date = todayStr(); this.save(); },
  toggleSound() { this.data.sound = !this.data.sound; this.save(); return this.data.sound; },
};

/* ---------------- 音效（WebAudio 合成，无需音频文件） ---------------- */
export const Sound = {
  ctx: null,
  get enabled() { return Store.data.sound; },
  ensure() {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      return this.ctx;
    } catch (e) { return null; }
  },
  tone(freq, start, dur, type = "sine", vol = 0.06, endFreq = null) {
    const ctx = this.ensure(); if (!ctx) return;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime + start);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), ctx.currentTime + start + dur);
    g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
    g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(ctx.currentTime + start); o.stop(ctx.currentTime + start + dur + 0.02);
  },
  play(name) {
    if (!this.enabled) return;
    switch (name) {
      case "tap": this.tone(520, 0, 0.06, "triangle", 0.04); break;
      case "select": this.tone(660, 0, 0.08, "triangle", 0.045, 880); break;
      case "correct": this.tone(660, 0, 0.12, "triangle", 0.06); this.tone(880, 0.09, 0.16, "triangle", 0.06); break;
      case "combo": this.tone(784, 0, 0.1, "triangle", 0.055); this.tone(988, 0.07, 0.1, "triangle", 0.055); this.tone(1175, 0.14, 0.16, "triangle", 0.055); break;
      case "wrong": this.tone(220, 0, 0.16, "sawtooth", 0.045, 150); this.tone(165, 0.12, 0.22, "sawtooth", 0.04, 100); break;
      case "pop": this.tone(880, 0, 0.07, "sine", 0.06, 1400); break;
      case "hit": this.tone(180, 0, 0.08, "square", 0.04, 90); break;
      case "jump": this.tone(420, 0, 0.14, "sine", 0.055, 760); break;
      case "splash": this.tone(300, 0, 0.22, "sine", 0.055, 90); this.tone(160, 0.04, 0.2, "triangle", 0.035, 70); break;
      case "shoot": this.tone(740, 0, 0.08, "square", 0.025, 420); break;
      case "flag": this.tone(560, 0, 0.07, "triangle", 0.05, 780); break;
      case "win": [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.12, 0.26, "triangle", 0.07)); break;
      case "lose": [392, 330, 262].forEach((f, i) => this.tone(f, i * 0.15, 0.3, "triangle", 0.055)); break;
    }
  },
};

/* ---------------- 画布工具 ---------------- */
export function mountCanvas(stage, W, H) {
  const wrap = document.createElement("div");
  wrap.className = "canvas-wrap";
  const canvas = document.createElement("canvas");
  wrap.appendChild(canvas);
  stage.appendChild(wrap);
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  let disposed = false;
  function resize() {
    if (disposed) return;
    const aw = Math.max(100, wrap.clientWidth - 20);
    const ah = Math.max(100, wrap.clientHeight - 10);
    const scale = Math.min(aw / W, ah / H);
    const cssW = Math.max(80, Math.floor(W * scale));
    const cssH = Math.max(80, Math.floor(H * scale));
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  let ro = null;
  if (window.ResizeObserver) { ro = new ResizeObserver(resize); ro.observe(wrap); }
  return {
    wrap, canvas, ctx, W, H,
    resize,
    destroy() { disposed = true; if (ro) ro.disconnect(); },
    pos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    },
  };
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function drawStar(ctx, cx, cy, r, color = "#FFD166", stroke = null, lw = 2) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = "round"; ctx.stroke(); }
  ctx.restore();
}

export function heartPath(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.9);
  ctx.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 0.75, cy - s * 1.1, cx, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 0.75, cy - s * 1.1, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9);
  ctx.closePath();
}

export function fitText(ctx, text, maxWidth, startSize, minSize = 10, weight = 800, family = '"PingFang SC","Noto Sans SC",sans-serif') {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 1;
  }
  return size;
}

/* ---------------- 应用与路由 ---------------- */
export const App = {
  screen: null, overlay: null, toastRoot: null, host: null, current: null, games: {},
  filter: "all",
  standaloneGame: null,
  init(games) {
    this.games = games;
    this.screen = $("#screen");
    this.overlay = $("#overlay-root");
    this.toastRoot = $("#toast-root");
    this.standaloneGame = document.documentElement.dataset.game || null;
    if (this.standaloneGame && !getGame(this.standaloneGame)) this.standaloneGame = null;
    Store.load();
    window.addEventListener("hashchange", () => this.route());
    if (!this.standaloneGame && !location.hash) history.replaceState(null, "", "#/home");
    this.route();
  },
  route() {
    const hash = location.hash || "";
    const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    if (this.standaloneGame) {
      const id = this.standaloneGame;
      const g = getGame(id);
      if (parts[0] === "play" && parts[1] === id && parts[2] && this.games[id] && g.packs.includes(parts[2])) return this.renderGame(id, parts[2]);
      if (parts[0] === "game" && parts[1] === id) return this.renderIntro(id, parts[2] || null);
      if (parts[0] === "report") { location.replace("../index.html#/report"); return; }
      if (parts[0] === "home") { location.href = "../index.html"; return; }
      if (parts[1] && parts[1] !== id && getGame(parts[1])) { location.href = "../" + parts[1] + ".html"; return; }
      const q = new URLSearchParams(location.search).get("pack");
      return this.renderIntro(id, q);
    }
    if (parts[0] === "report") return this.renderReport();
    if (parts[0] === "game" && parts[1] && getGame(parts[1])) return this.renderIntro(parts[1], parts[2] || null);
    if (parts[0] === "play" && parts[1] && parts[2] && this.games[parts[1]]) {
      const g = getGame(parts[1]);
      if (g && g.packs.includes(parts[2])) return this.renderGame(parts[1], parts[2]);
    }
    return this.renderHome();
  },
  navigate(hash) {
    if (this.standaloneGame && (hash === "#/home" || hash === "#/report")) {
      location.href = "../index.html" + (hash === "#/report" ? "#/report" : "");
      return;
    }
    if (location.hash === hash) this.route();
    else location.hash = hash;
  },
  cleanup() {
    if (this.host) { try { this.host.destroy(); } catch (e) { console.warn(e); } this.host = null; }
    this.current = null;
    if (this.overlay) this.overlay.innerHTML = "";
    if (this.toastRoot) this.toastRoot.innerHTML = "";
  },
  play(gameId, packId) {
    // 直接开始，不触发 hashchange 重新挂载
    history.replaceState(null, "", `#/play/${gameId}/${packId}`);
    this.renderGame(gameId, packId);
  },

  /* ---------- 首页 ---------- */
  renderHome() {
    this.cleanup();
    const d = Store.data;
    const totalStars = Store.totalStars();
    const played = Store.playedGames();
    const daily = Math.min(3, d.daily?.count || 0);
    const heroGame = d.lastGame && getGame(d.lastGame) ? getGame(d.lastGame) : GAMES[0];
    const gamesHtml = GAMES.map((g, i) => this.gameCard(g, i)).join("");
    this.screen.innerHTML = `
      <div class="page home-page">
        <div class="home-inner">
          <header class="home-head">
            <div class="brand">
              <span class="brand-logo">${LOGO}</span>
              <div><h1>星芽学堂</h1><p>把知识玩进脑袋里</p></div>
            </div>
            <div class="head-actions">
              <div class="streak-pill" title="今日闯关进度">${ui("fire")} 今日 <b>${daily}/3</b></div>
              <button class="icon-btn" data-action="sound" aria-label="音效开关">${ui(Store.data.sound ? "soundOn" : "soundOff")}</button>
            </div>
          </header>
          <main class="home-main">
            <section class="hero">
              <div class="hero-orbit"></div>
              <div class="hero-copy">
                <span class="hero-kicker">✦ 今日探险</span>
                <h2>知识闯关岛<br><em>12 款小游戏</em></h2>
                <p class="hero-desc">语文、数学、英语、地理……每一关都藏着一个小知识。</p>
                <a class="hero-cta" data-hero-link href="games/${heroGame.id}.html${d.lastPack && heroGame.packs.includes(d.lastPack) ? `?pack=${d.lastPack}` : ""}">${played ? "继续闯关" : "开始闯关"} ${ui("arrowRight")}</a>
              </div>
              <div class="hero-art">${MASCOT}</div>
              <div class="hero-stats">
                <div class="hero-stat"><b>12</b>款游戏</div>
                <div class="hero-stat"><b>7</b>大学科</div>
                <div class="hero-stat"><span class="star-mini">${ui("star")}</span><b>${totalStars}</b>/ 36 星</div>
              </div>
            </section>
            <div class="subject-scroller">
              <div class="subject-chips" id="subjectChips">
                <button class="chip ${this.filter === "all" ? "active" : ""}" data-filter="all">全部游戏</button>
                ${Object.entries(SUBJECTS).map(([k, s]) => `<button class="chip ${this.filter === k ? "active" : ""}" data-filter="${k}"><i class="dot" style="--c:${s.color}"></i>${s.name}</button>`).join("")}
              </div>
            </div>
            <div class="section-head"><h3>选择游戏</h3><span id="gameCount">共 12 关</span></div>
            <section class="game-grid" id="gameGrid">${gamesHtml}</section>
            <div class="home-foot">每天闯 3 关，让知识像小芽一样长大<br>星芽学堂 · 为手机竖屏设计</div>
          </main>
        </div>
        <nav class="bottom-nav">
          <button class="nav-item active" data-nav="#/home">${ui("home")}闯关</button>
          <button class="nav-item" data-nav="#/report">${ui("chart")}学习报告</button>
        </nav>
      </div>`;
    const root = this.screen.firstElementChild;
    this.applyFilter(root);
    $$("[data-filter]", root).forEach((btn) => btn.addEventListener("click", () => {
      Sound.play("tap");
      this.filter = btn.dataset.filter;
      $$("[data-filter]", root).forEach((b) => b.classList.toggle("active", b === btn));
      this.applyFilter(root);
    }));
    $$("[data-game]", root).forEach((card) => card.addEventListener("click", () => {
      Sound.play("select");
    }));
    $$("[data-nav]", root).forEach((b) => b.addEventListener("click", () => { Sound.play("tap"); this.navigate(b.dataset.nav); }));
    $("[data-action='sound']", root).addEventListener("click", (e) => {
      Store.toggleSound(); e.currentTarget.innerHTML = ui(Store.data.sound ? "soundOn" : "soundOff"); Sound.play("tap");
    });
    $("[data-hero-link]", root).addEventListener("click", () => Sound.play("select"));
  },
  gameCard(g, i) {
    const best = Store.bestStars(g.id);
    const played = Store.gameBest(g.id);
    const subs = [...new Set(g.packs.map((p) => BANKS[p].subject))];
    const tags = subs.slice(0, 3).map((s) => `<span class="subj-tag" style="--bg:${SUBJECTS[s].bg};--color:${SUBJECTS[s].color}">${SUBJECTS[s].name}</span>`).join("") + (subs.length > 3 ? `<span class="subj-tag" style="--bg:#f1ece2;--color:#7f8aa0">+${subs.length - 3}</span>` : "");
    return `
      <a class="game-card" href="games/${g.id}.html" data-game="${g.id}" style="--accent:${g.accent};--accent2:${g.accent2};--soft:${g.soft};--i:${i}">
        <div class="card-scene">
          <span class="card-no">${String(i + 1).padStart(2, "0")}</span>
          ${played ? "" : `<span class="card-new">NEW</span>`}
          <span class="card-art">${GAME_ART[g.icon]}</span>
        </div>
        <div class="card-body">
          <h4>${g.name}</h4>
          <p class="card-tagline">${g.tagline}</p>
          <div class="card-subjects">${tags}</div>
          <div class="card-foot">
            <span class="stars">${[1, 2, 3].map((n) => `<span class="ui-icon ${n <= best ? "on" : ""}">${UI.star}</span>`).join("")}</span>
            <span class="card-play">${played ? "再闯一次" : "开始闯关"} ${ui("arrowRight")}</span>
          </div>
        </div>
      </a>`;
  },
  applyFilter(root) {
    const f = this.filter;
    let count = 0;
    $$("[data-game]", root).forEach((card) => {
      const g = getGame(card.dataset.game);
      const show = f === "all" || g.packs.some((p) => BANKS[p].subject === f);
      card.style.display = show ? "" : "none";
      if (show) count++;
    });
    const grid = $("#gameGrid", root);
    let empty = $(".empty-filter", root);
    if (!count) {
      if (!empty) { empty = document.createElement("div"); empty.className = "empty-filter"; grid.appendChild(empty); }
      empty.textContent = "这个学科暂时没有游戏，换一个看看吧。";
    } else if (empty) empty.remove();
    const label = $("#gameCount", root);
    if (label) label.textContent = f === "all" ? `共 ${GAMES.length} 关` : `${SUBJECTS[f].name} · ${count} 关`;
  },

  /* ---------- 学习报告 ---------- */
  renderReport() {
    this.cleanup();
    const d = Store.data;
    const totalStars = Store.totalStars();
    const played = Store.playedGames();
    const completed = Store.completedPacks();
    const totalPlays = d.totalPlays || 0;
    const subjCounts = SUBJECTS ? Object.keys(SUBJECTS).map((k) => ({ k, ...SUBJECTS[k], n: d.subjectPlays?.[k] || 0 })) : [];
    const maxN = Math.max(1, ...subjCounts.map((s) => s.n));
    const bars = subjCounts.map((s) => `
      <div class="sbar-row">
        <span class="sbar-name">${s.name}</span>
        <div class="sbar-track"><div class="sbar-fill" style="--c:${s.color};--w:${Math.round((s.n / maxN) * 100)}%"></div></div>
        <span class="sbar-val">${s.n} 次</span>
      </div>`).join("");
    const playedGames = GAMES.filter((g) => Store.gameBest(g.id));
    const list = playedGames.length ? playedGames.map((g) => {
      const b = Store.gameBest(g.id);
      const packsPlayed = Object.keys(d.best[g.id] || {}).length;
      return `<div class="report-item">
        <div class="ri-art" style="--soft:${g.soft}">${GAME_ART[g.icon]}</div>
        <div class="ri-info"><h4>${g.name}</h4><p>最高 ${b.score} 分 · 已闯 ${packsPlayed} 个学科</p></div>
        <span class="stars">${[1, 2, 3].map((n) => `<span class="ui-icon ${n <= b.stars ? "on" : ""}">${UI.star}</span>`).join("")}</span>
      </div>`;
    }).join("") : `<div class="report-empty">还没有闯关记录。<br>回到首页，挑一款游戏开始吧！</div>`;
    this.screen.innerHTML = `
      <div class="page report-page">
        <div class="report-head"><h1>学习报告</h1><p>每一次闯关，都会变成一颗小星星</p></div>
        <div class="report-body">
          <section class="report-summary">
            <h2>我的知识星星</h2>
            <div class="report-big"><b>${totalStars}</b><span>/ 36 颗</span></div>
            <div class="report-stats">
              <div class="report-stat"><b>${played}<small style="font-size:11px;opacity:.65"> / 12</small></b><span>玩过的游戏</span></div>
              <div class="report-stat"><b>${completed}</b><span>完成的题库</span></div>
              <div class="report-stat"><b>${totalPlays}</b><span>总闯关次数</span></div>
            </div>
          </section>
          <h3 class="report-section-title">学科练习分布</h3>
          <section class="subject-bars">${bars}</section>
          <h3 class="report-section-title">闯关足迹</h3>
          <section class="report-list">${list}</section>
          ${totalPlays ? `<div class="report-reset"><button class="link-btn" data-action="reset">清空学习记录</button></div>` : ""}
        </div>
        <nav class="bottom-nav">
          <button class="nav-item" data-nav="#/home">${ui("home")}闯关</button>
          <button class="nav-item active" data-nav="#/report">${ui("chart")}学习报告</button>
        </nav>
      </div>`;
    const root = this.screen.firstElementChild;
    $$("[data-nav]", root).forEach((b) => b.addEventListener("click", () => { Sound.play("tap"); this.navigate(b.dataset.nav); }));
    const reset = $("[data-action='reset']", root);
    if (reset) reset.addEventListener("click", () => {
      this.confirmDialog("清空学习记录？", "所有游戏的最佳成绩和星星都会被清除，这个操作不能撤销。", () => {
        Store.reset(); this.renderReport();
      });
    });
  },
  confirmDialog(title, text, onOk) {
    const mask = document.createElement("div");
    mask.className = "feedback-mask";
    mask.innerHTML = `<div class="feedback-card" style="text-align:center">
      <div class="feedback-head" style="justify-content:center"><div class="feedback-badge" style="background:#FFE5DF;color:#E0483B">!</div></div>
      <div class="feedback-title">${title}</div>
      <p style="font-size:13px;line-height:1.7;color:var(--ink-2);margin:8px 0 16px;font-weight:600">${text}</p>
      <div style="display:flex;gap:9px"><button class="btn ghost" data-act="no" style="flex:1">先留着</button><button class="btn primary" data-act="yes" style="flex:1">确认清空</button></div>
    </div>`;
    this.overlay.appendChild(mask);
    mask.addEventListener("click", (e) => {
      if (e.target === mask || e.target.closest("[data-act='no']")) { mask.remove(); Sound.play("tap"); }
      else if (e.target.closest("[data-act='yes']")) { mask.remove(); Sound.play("tap"); onOk(); }
    });
  },

  /* ---------- 游戏介绍 ---------- */
  renderIntro(gameId, packId) {
    this.cleanup();
    const g = getGame(gameId);
    let selected = packId && g.packs.includes(packId) ? packId : (Store.data.lastPack && g.packs.includes(Store.data.lastPack) ? Store.data.lastPack : g.packs[0]);
    const render = () => {
      const pack = BANKS[selected];
      const best = Store.bestOf(gameId, selected);
      const subj = subjectOf(pack);
      const packCards = g.packs.map((pid) => {
        const p = BANKS[pid]; const s = subjectOf(p);
        const b = Store.bestOf(gameId, pid);
        return `<button class="pack-card ${pid === selected ? "selected" : ""}" data-pack="${pid}">
          <span class="pack-subject" style="--color:${s.color};--bg:${s.bg}"><i></i>${s.name}</span>
          <h4>${p.title}</h4>
          <p>${p.subtitle}</p>
          <div class="pack-meta"><span>${p.rounds ? p.rounds.length + " 道题" : p.pairs ? "配对挑战" : ""}</span><b>${b ? "最佳 " + b.score : "未挑战"}</b></div>
        </button>`;
      }).join("");
      const idx = GAMES.findIndex((x) => x.id === gameId) + 1;
      this.screen.innerHTML = `
        <div class="page intro-page" style="--g-accent:${g.accent};--g-accent2:${g.accent2};--g-soft:${g.soft};--g-ink:${g.ink}">
          <div class="intro-top">
            <div class="topbar">
              <button class="icon-btn" data-action="back" aria-label="返回">${ui("back")}</button>
              <div class="title-wrap"><div class="title">${g.name}</div><div class="subtitle">${subj.name} · ${pack.title}</div></div>
              <button class="icon-btn" data-action="sound" aria-label="音效开关">${ui(Store.data.sound ? "soundOn" : "soundOff")}</button>
            </div>
            <div class="intro-hero">
              <span class="intro-num">第 <b>${String(idx).padStart(2, "0")}</b> 关</span>
              <span class="intro-float f1">${g.en.split(" ")[0].slice(0, 1)}</span>
              <span class="intro-float f2">${g.icon === "mine" ? "!" : "?"}</span>
              <span class="intro-float f3">★</span>
              <div class="intro-art">${GAME_ART[g.icon]}</div>
            </div>
          </div>
          <div class="intro-sheet">
            <div class="intro-title-row">
              <div><div class="intro-title">${g.name}</div><div class="intro-en">${g.en}</div></div>
              <div class="intro-best"><span>最佳成绩</span><b id="introBest">${best ? best.score + " 分" : "—"}</b></div>
            </div>
            <div class="intro-tags">
              <span class="pill" style="background:${g.soft};color:${g.ink};border-color:transparent">${ui("target")} ${pack.subtitle}</span>
              <span class="pill">${ui("book")} ${pack.grade}</span>
            </div>
            <p class="intro-desc">${g.desc}</p>
            <section class="intro-block">
              <div class="intro-block-title"><h3>选择学科题库</h3><span>${g.packs.length} 个题库可选</span></div>
              <div class="pack-grid" id="packGrid">${packCards}</div>
            </section>
            <section class="intro-block">
              <div class="intro-block-title"><h3>怎么玩</h3><span>30 秒学会</span></div>
              <ol class="how-list">${g.how.map((h, i) => `<li class="how-item"><span class="how-num">${i + 1}</span><p>${h}</p></li>`).join("")}</ol>
              <div class="intro-tip">${ui("sparkle")}<span>${g.tip}</span></div>
            </section>
          </div>
          <div class="intro-cta"><button class="btn primary lg block" data-action="start">开始闯关 · ${pack.title} ${ui("arrowRight")}</button></div>
        </div>`;
      const root = this.screen.firstElementChild;
      $("[data-action='back']", root).addEventListener("click", () => { Sound.play("tap"); this.navigate("#/home"); });
      $("[data-action='sound']", root).addEventListener("click", (e) => {
        Store.toggleSound(); e.currentTarget.innerHTML = ui(Store.data.sound ? "soundOn" : "soundOff"); Sound.play("tap");
      });
      $$("[data-pack]", root).forEach((btn) => btn.addEventListener("click", () => {
        selected = btn.dataset.pack; Sound.play("select"); render();
      }));
      $("[data-action='start']", root).addEventListener("click", () => {
        Sound.play("correct"); this.navigate(`#/play/${gameId}/${selected}`);
      });
    };
    render();
  },

  /* ---------- 游戏 ---------- */
  renderGame(gameId, packId) {
    this.cleanup();
    const g = getGame(gameId); const pack = BANKS[packId];
    if (!g || !pack) return this.renderHome();
    const GameClass = this.games[gameId];
    if (!GameClass) { this.toast("游戏加载失败"); return this.renderHome(); }
    const subj = subjectOf(pack);
    this.screen.innerHTML = `<div class="game-page" style="--g-accent:${g.accent};--g-accent2:${g.accent2};--g-soft:${g.soft};--g-ink:${g.ink}">
      <div class="game-top">
        <div class="topbar">
          <button class="icon-btn" data-action="back" aria-label="返回">${ui("back")}</button>
          <div class="title-wrap"><div class="title">${g.name} · ${pack.title}</div><div class="subtitle">${subj.name} · ${pack.grade}</div></div>
          <button class="icon-btn" data-action="sound" aria-label="音效开关">${ui(Store.data.sound ? "soundOn" : "soundOff")}</button>
        </div>
        <div class="hud">
          <div class="hud-chip score"><span>得分</span><b id="hudScore">0</b></div>
          <div class="hud-chip combo" id="hudComboChip"><span>连击</span><b id="hudCombo">×1</b></div>
          <div class="hud-chip hearts" id="hudHeartsChip" style="display:none"><span class="hearts" id="hudHearts"></span></div>
          <div class="hud-chip right" id="hudTimeChip" style="display:none">${ui("clock")}<span class="time-val" id="hudTime">00:00</span></div>
        </div>
        <div class="progress-track"><i id="hudProgress"></i></div>
        <div class="prompt-card">
          <div class="prompt-kicker" id="promptKicker">READY</div>
          <div class="prompt-text" id="promptText">准备开始…</div>
          <div class="prompt-sub" id="promptSub" style="display:none"></div>
        </div>
      </div>
      <div class="stage" id="stage"></div>
      <div class="game-bottom" id="gameBottom"></div>
    </div>`;
    const root = this.screen.firstElementChild;
    $("[data-action='back']", root).addEventListener("click", () => { Sound.play("tap"); this.navigate(`#/game/${gameId}/${packId}`); });
    $("[data-action='sound']", root).addEventListener("click", (e) => {
      Store.toggleSound(); e.currentTarget.innerHTML = ui(Store.data.sound ? "soundOn" : "soundOff"); Sound.play("tap");
    });
    const host = new GameHost({ root, game: g, pack, packId, app: this, stage: $("#stage", root), bottom: $("#gameBottom", root) });
    this.host = host;
    let game;
    try {
      game = new GameClass(host);
      this.current = game;
      window.__xingya = { app: this, host, game };
      game.start();
    } catch (e) {
      console.error(e);
      this.toast("游戏遇到了一点问题，请返回重试");
    }
  },

  showResult(gameId, packId, result) {
    if (this.host) { try { this.host.destroy(); } catch (e) {} this.host = null; }
    this.current = null;
    if (this.overlay) this.overlay.innerHTML = "";
    const g = getGame(gameId); const pack = BANKS[packId];
    const { newBest } = Store.record(gameId, packId, result);
    const stars = result.stars ?? 0;
    const passed = !!result.passed;
    const title = passed ? (stars >= 3 ? "太棒啦！" : stars === 2 ? "闯关成功！" : "顺利过关！") : "差一点点";
    const sub = passed
      ? (stars >= 3 ? "三星通关，这个知识点你已经拿下啦" : "完成挑战！再稳一点就能拿到更多星星")
      : "别灰心，把解析看一遍，再来一次一定更稳";
    const tip = passed
      ? (stars >= 3 ? "三星通关！你已经是这个知识点的满分小达人，可以换个学科题库继续挑战。" : "正确率达到 90% 就能拿到三星，再挑战一次试试看。")
      : "先回想一下刚才的解析，慢一点、看清题目，再点一次挑战。";
    const acc = result.accuracy == null ? null : Math.round(result.accuracy * 100);
    const metrics = [];
    metrics.push({ v: acc == null ? "—" : acc + "%", l: "正确率" });
    metrics.push({ v: "×" + (result.maxCombo || 1), l: "最高连击" });
    metrics.push({ v: result.time ? fmtTime(result.time) : (result.extraValue ?? "—"), l: result.time ? "用时" : (result.extraLabel || "完成度") });
    const confetti = passed ? Array.from({ length: 28 }, (_, i) => {
      const colors = ["#FFD166", "#FF6B5E", "#4FC36B", "#4D96FF", "#C7A6FF", "#FF9F43", "#5CC8FF"];
      return `<i style="--x:${Math.round(Math.random() * 100)}%;--w:${5 + Math.round(Math.random() * 6)}px;--h:${8 + Math.round(Math.random() * 9)}px;--c:${colors[i % colors.length]};--dur:${2.6 + Math.random() * 2.2}s;--delay:${(Math.random() * 2.4).toFixed(2)}s;--dx:${Math.round(Math.random() * 120 - 60)}px;--rot:${Math.round(Math.random() * 720 - 360)}deg"></i>`;
    }).join("") : "";
    const starHtml = [1, 2, 3].map((n) => `<span class="result-star ui-icon ${n <= stars ? "on" : ""}" style="--d:${n}">${UI.star}</span>`).join("");
    this.screen.innerHTML = `
      <div class="page result-page" style="--g-accent:${g.accent};--g-accent2:${g.accent2};--g-soft:${g.soft};--g-ink:${g.ink}">
        <div class="confetti">${confetti}</div>
        <div class="result-inner">
          <div class="result-top">
            <button class="icon-btn" data-action="home" aria-label="返回首页">${ui("close")}</button>
            <span class="pill" style="background:#fff">${g.name} · ${pack.title}</span>
            <button class="icon-btn" data-action="sound" aria-label="音效开关">${ui(Store.data.sound ? "soundOn" : "soundOff")}</button>
          </div>
          <div class="result-hero">
            <span class="result-badge">${ui("sparkle")} ${passed ? "挑战完成" : "再来一次"}</span>
            <h1 class="result-title">${title}</h1>
            <p class="result-sub">${sub}</p>
            <div class="result-mascot">${MASCOT}</div>
            <div class="result-stars">${starHtml}</div>
          </div>
          <section class="result-score-card">
            <div class="result-score-main"><span>本局得分</span><b id="resultScore">0</b>${newBest && passed && result.score > 0 ? `<span class="new-best">新纪录</span>` : ""}</div>
            <div class="result-metrics">
              ${metrics.map((m) => `<div class="result-metric"><b>${m.v}</b><span>${m.l}</span></div>`).join("")}
            </div>
          </section>
          <div class="result-actions">
            <button class="btn primary lg block" data-action="retry">${ui("refresh")} ${passed ? "再挑战一次" : "重新挑战"}</button>
            <div class="row">
              <button class="btn ghost" data-action="switch">换个学科</button>
              <button class="btn ghost" data-action="home">返回首页</button>
            </div>
          </div>
          <div class="result-tip">${ui("sparkle")}<span>${tip}</span></div>
          <div class="result-foot">星芽学堂 · 把每一次练习都变成一场冒险</div>
        </div>
      </div>`;
    const root = this.screen.firstElementChild;
    // 分数滚动动画
    const scoreEl = $("#resultScore", root);
    const target = result.score || 0; const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / 650); const e = 1 - Math.pow(1 - p, 3);
      scoreEl.textContent = Math.round(target * e);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    $$("[data-action='home']", root).forEach((b) => b.addEventListener("click", () => { Sound.play("tap"); this.navigate("#/home"); }));
    $("[data-action='retry']", root).addEventListener("click", () => { Sound.play("select"); this.play(gameId, packId); });
    $("[data-action='switch']", root).addEventListener("click", () => { Sound.play("tap"); this.navigate(`#/game/${gameId}/${packId}`); });
    $("[data-action='sound']", root).addEventListener("click", (e) => {
      Store.toggleSound(); e.currentTarget.innerHTML = ui(Store.data.sound ? "soundOn" : "soundOff"); Sound.play("tap");
    });
    if (passed) Sound.play("win"); else Sound.play("lose");
  },
};

/* ---------------- 游戏 Host ---------------- */
export class GameHost {
  constructor({ root, game, pack, packId, app, stage, bottom }) {
    this.root = root; this.game = game; this.pack = pack; this.packId = packId; this.app = app;
    this.stage = stage; this.bottom = bottom;
    this.modalOpen = false; this.pauseStart = 0; this.pausedTotal = 0;
    this.ended = false; this.cleanups = []; this.finishTimer = null;
    this.state = { score: 0, combo: 1, lives: null, maxLives: 0, time: null };
    this.elScore = $("#hudScore", root); this.elCombo = $("#hudCombo", root); this.elComboChip = $("#hudComboChip", root);
    this.elHeartsChip = $("#hudHeartsChip", root); this.elHearts = $("#hudHearts", root);
    this.elTimeChip = $("#hudTimeChip", root); this.elTime = $("#hudTime", root);
    this.elProgress = $("#hudProgress", root); this.elKicker = $("#promptKicker", root);
    this.elPrompt = $("#promptText", root); this.elPromptSub = $("#promptSub", root);
    this._onKey = (e) => { if (this.keyHandler) this.keyHandler(e); };
    window.addEventListener("keydown", this._onKey);
  }
  clock() {
    const t = performance.now();
    return t - this.pausedTotal - (this.modalOpen ? t - this.pauseStart : 0);
  }
  onKey(fn) { this.keyHandler = fn; }
  addCleanup(fn) { this.cleanups.push(fn); }
  setHUD(h) {
    const s = this.state;
    if (h.score !== undefined && h.score !== s.score) {
      s.score = h.score; this.elScore.textContent = h.score;
      this.elScore.style.display = "inline-block";
      this.elScore.animate([{ transform: "scale(1.25)", color: this.game.accent }, { transform: "scale(1)", color: "#24304a" }], { duration: 260, easing: "ease-out" });
    }
    if (h.combo !== undefined && h.combo !== s.combo) {
      s.combo = h.combo; this.elCombo.textContent = "×" + h.combo;
      this.elComboChip.classList.toggle("hot", h.combo >= 2);
      this.elComboChip.classList.remove("bump"); void this.elComboChip.offsetWidth; this.elComboChip.classList.add("bump");
    }
    if (h.lives !== undefined) {
      const max = h.maxLives !== undefined ? h.maxLives : s.maxLives;
      const prev = s.lives;
      s.lives = h.lives; s.maxLives = max;
      if (h.lives === null) { this.elHeartsChip.style.display = "none"; }
      else {
        this.elHeartsChip.style.display = "inline-flex";
        let html = "";
        for (let i = 0; i < max; i++) {
          const on = i < h.lives;
          const justLost = prev !== null && i === h.lives && prev > h.lives;
          html += `<span class="ui-icon ${on ? "" : "off"} ${justLost ? "lost" : ""}">${on ? UI.heart : UI.heartLine}</span>`;
        }
        this.elHearts.innerHTML = html;
      }
    }
    if (h.time !== undefined) {
      if (h.time === null) this.elTimeChip.style.display = "none";
      else {
        s.time = h.time; this.elTimeChip.style.display = "inline-flex"; this.elTime.textContent = h.time;
        this.elTimeChip.classList.toggle("time-low", h.timeLow || false);
      }
    }
    if (h.progress !== undefined) {
      const p = clamp(h.progress, 0, 1);
      this.elProgress.style.width = Math.round(p * 100) + "%";
    }
  }
  setPrompt({ kicker, text, sub }) {
    if (kicker !== undefined) this.elKicker.innerHTML = kicker;
    if (text !== undefined) this.elPrompt.innerHTML = text;
    if (sub !== undefined) {
      if (sub) { this.elPromptSub.style.display = "block"; this.elPromptSub.innerHTML = sub; }
      else this.elPromptSub.style.display = "none";
    }
  }
  feedback({ correct = false, title, sub, answer = "", explanation = "", continueText, onContinue }) {
    if (this.ended) return;
    const old = this.app.overlay.querySelector(".feedback-mask");
    if (old) old.remove();
    this.modalOpen = true; this.pauseStart = performance.now();
    const mask = document.createElement("div");
    mask.className = "feedback-mask";
    const t = title || (correct ? "答对啦！" : "再想一想");
    const st = sub || (correct ? "漂亮！继续保持这个节奏" : "别急，看看正确答案和解析，再继续挑战");
    mask.innerHTML = `<div class="feedback-card ${correct ? "good" : ""}" role="dialog" aria-modal="true">
      <div class="feedback-head">
        <div class="feedback-badge">${correct ? ui("check") : ui("close")}</div>
        <div><div class="feedback-title">${t}</div><div class="feedback-sub">${st}</div></div>
      </div>
      ${answer ? `<div class="feedback-answer">${answer}</div>` : ""}
      ${explanation ? `<div class="feedback-explain">${explanation}</div>` : ""}
      <button class="btn ${correct ? "mint" : "primary"} block" data-action="continue">${continueText || "知道啦，继续"} ${ui("arrowRight")}</button>
    </div>`;
    this.app.overlay.appendChild(mask);
    if (!correct) Sound.play("wrong");
    const close = () => {
      if (!mask.parentNode) return;
      mask.remove();
      this.modalOpen = false;
      this.pausedTotal += performance.now() - this.pauseStart;
      Sound.play("tap");
      if (onContinue) onContinue();
    };
    $("[data-action='continue']", mask).addEventListener("click", close);
  }
  toast(text, ms = 1500) {
    const el = document.createElement("div");
    el.className = "toast"; el.textContent = text;
    this.app.toastRoot.appendChild(el);
    setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 260); }, ms);
  }
  sfx(name) { Sound.play(name); }
  finish(result, delay = 500) {
    if (this.ended) return;
    this.ended = true;
    const res = Object.assign({ passed: false, score: this.state.score, accuracy: 0, maxCombo: 1 }, result);
    if (res.stars == null) res.stars = starsFor(res.passed, res.accuracy);
    if (this.modalOpen) { this.modalOpen = false; }
    this.finishTimer = setTimeout(() => {
      if (this.app.host === this) this.app.showResult(this.game.id, this.packId, res);
    }, delay);
  }
  destroy() {
    this.ended = true;
    if (this.finishTimer) clearTimeout(this.finishTimer);
    window.removeEventListener("keydown", this._onKey);
    for (const fn of this.cleanups) { try { fn(); } catch (e) { console.warn(e); } }
    this.cleanups = [];
    const old = this.app.overlay && this.app.overlay.querySelector(".feedback-mask");
    if (old) old.remove();
  }
}

export { GAMES, BANKS, SUBJECTS };
