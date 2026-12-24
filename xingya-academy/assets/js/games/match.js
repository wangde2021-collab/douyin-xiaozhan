import { $, $$, esc, sample, shuffle, starsFor } from "../core.js";

export default class MatchGame {
  constructor(host) {
    this.host = host;
    this.pack = host.pack;
    this.rounds = this.pack.rounds || 3;
    this.roundIndex = 0;
    this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.matchedCount = 0; this.wrong = 0; this.totalMatched = 0;
    this.locked = false; this.ended = false;
    this.selected = null; // {side, pairId, el}
    this.matched = []; // {pairId, l: pair object, leftEl, rightEl}
    this.pairs = [];
    this.startAt = 0;
    this.ro = null;
    this.ac = new AbortController();
    this.onResize = () => this.drawLines();
    this.host.addCleanup(() => this.destroy());
  }
  start() {
    this.startAt = this.host.clock();
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, progress: 0, time: null });
    this.renderRound();
    window.addEventListener("resize", this.onResize);
    this.ac.signal.addEventListener("abort", () => window.removeEventListener("resize", this.onResize));
  }
  destroy() {
    this.ended = true;
    this.ac.abort();
    if (this.ro) this.ro.disconnect();
  }
  renderRound() {
    this.selected = null; this.matched = []; this.matchedCount = 0; this.locked = false;
    this.pairs = sample(this.pack.pairs, 6);
    const left = shuffle(this.pairs), right = shuffle(this.pairs);
    this.host.stage.innerHTML = `<div class="stage-pad">
      <div class="match-board">
        <div class="match-legend"><span>● 题目卡</span><span>配对成功会连成线 ✦</span><span>答案卡 ●</span></div>
        <div class="match-cols" id="matchCols">
          <div class="match-col left" id="colLeft">
            ${left.map((p, i) => `<button class="match-card left" data-side="left" data-pair="${p._id ?? p.l}" data-idx="${i}" style="animation-delay:${i * 35}ms">${esc(p.l)}</button>`).join("")}
          </div>
          <div class="match-col right" id="colRight">
            ${right.map((p, i) => `<button class="match-card right" data-side="right" data-pair="${p._id ?? p.l}" data-idx="${i}" style="animation-delay:${i * 35 + 80}ms">${esc(p.r)}</button>`).join("")}
          </div>
          <svg class="match-lines" id="matchLines"></svg>
        </div>
      </div>
    </div>`;
    // 给 pair 对象加唯一键，防止 l 重复
    this.pairs.forEach((p, i) => { p.__key = p.l + "||" + p.r + "||" + i; });
    $$(".match-card", this.host.stage).forEach((card) => {
      const side = card.dataset.side, idx = +card.dataset.idx;
      const p = side === "left" ? left[idx] : right[idx];
      card.dataset.key = p.__key;
      card.addEventListener("click", () => this.onCard(card, side, p));
    });
    const board = $(".match-board", this.host.stage);
    if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.drawLines()); this.ro.observe(board); }
    this.updatePrompt();
    this.host.setHUD({ progress: (this.roundIndex * 6 + this.matchedCount) / (this.rounds * 6) });
  }
  updatePrompt() {
    this.host.setPrompt({
      kicker: `第 ${this.roundIndex + 1} / ${this.rounds} 轮 · 题目配答案`,
      text: "把左边的题目和右边的答案配成一对",
      sub: "先点一张卡，再点另一张卡；配对成功就会连成一条线",
    });
  }
  onCard(card, side, pair) {
    if (this.locked || this.host.modalOpen || this.ended || card.classList.contains("matched")) return;
    this.host.sfx("tap");
    if (!this.selected) {
      this.selected = { side, pair, el: card };
      card.classList.add("selected");
      return;
    }
    if (this.selected.side === side) {
      this.selected.el.classList.remove("selected");
      if (this.selected.el === card) { this.selected = null; return; }
      this.selected = { side, pair, el: card };
      card.classList.add("selected");
      return;
    }
    const first = this.selected;
    // 两张卡来自不同列
    if (first.pair.__key === pair.__key) {
      // 配对成功
      this.selected = null;
      first.el.classList.remove("selected"); card.classList.remove("selected");
      first.el.classList.add("matched"); card.classList.add("matched");
      this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 100 + (this.combo - 1) * 20;
      this.matchedCount++; this.totalMatched++;
      this.matched.push({ key: pair.__key, leftEl: first.el, rightEl: card });
      this.host.setHUD({ score: this.score, combo: this.combo, progress: (this.roundIndex * 6 + this.matchedCount) / (this.rounds * 6) });
      this.host.sfx(this.combo >= 3 ? "combo" : "correct");
      this.drawLines();
      if (this.matchedCount >= 6) this.completeRound();
    } else {
      // 配对失败
      this.locked = true;
      this.wrong += 1; this.combo = 1;
      this.lives -= 1;
      this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
      first.el.classList.add("wrong"); card.classList.add("wrong");
      this.host.sfx("wrong");
      // 找出题目卡（左列）作为解析对象
      const leftPair = first.side === "left" ? first.pair : pair;
      const rightPair = first.side === "right" ? first.pair : pair;
      const fail = this.lives <= 0;
      this.host.feedback({
        correct: false,
        title: "配对不正确",
        answer: `“${esc(leftPair.l)}” 应该连 <b>${esc(leftPair.r)}</b>`,
        explanation: `${leftPair.e} 你刚才把它连到了“${esc(rightPair.r)}”。`,
        continueText: fail ? "查看结算" : "再试一次",
        onContinue: () => {
          first.el.classList.remove("wrong", "selected"); card.classList.remove("wrong", "selected");
          this.selected = null; this.locked = false;
          if (fail) this.finish(false);
        },
      });
    }
  }
  drawLines() {
    const svg = $("#matchLines", this.host.stage);
    const board = $(".match-cols", this.host.stage);
    if (!svg || !board) return;
    const br = board.getBoundingClientRect();
    if (!br.width) return;
    svg.setAttribute("viewBox", `0 0 ${br.width} ${br.height}`);
    svg.style.width = br.width + "px"; svg.style.height = br.height + "px";
    svg.innerHTML = this.matched.map(({ leftEl, rightEl }) => {
      const a = leftEl.getBoundingClientRect(), b = rightEl.getBoundingClientRect();
      const x1 = a.right - br.left, y1 = a.top + a.height / 2 - br.top;
      const x2 = b.left - br.left, y2 = b.top + b.height / 2 - br.top;
      const mx = (x1 + x2) / 2;
      return `<path d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}"/>`;
    }).join("");
  }
  completeRound() {
    this.locked = true;
    this.roundIndex += 1;
    this.host.setHUD({ progress: this.roundIndex / this.rounds });
    if (this.roundIndex >= this.rounds) {
      this.host.sfx("combo");
      setTimeout(() => { if (!this.ended) this.finish(true); }, 550);
    } else {
      this.host.toast("全部连对！进入下一轮", 1100);
      this.host.sfx("correct");
      setTimeout(() => { if (!this.ended) this.renderRound(); }, 800);
    }
  }
  finish(passed) {
    if (this.ended) return;
    this.ended = true;
    const attempts = this.totalMatched + this.wrong;
    const accuracy = attempts ? this.totalMatched / attempts : 0;
    const time = Math.max(0, this.host.clock() - this.startAt);
    this.host.finish({
      passed, score: this.score, accuracy, maxCombo: this.maxCombo, time,
      stars: starsFor(passed, accuracy),
    }, 450);
  }
}
