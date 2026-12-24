import { $, $$, esc, sample, shuffle, starsFor } from "../core.js";

const SIZE = 5;
const MINES = 8;

export default class MinesGame {
  constructor(host) {
    this.host = host;
    this.pack = host.pack;
    this.rounds = 3;
    this.roundIndex = 0;
    this.lives = 3; this.maxLives = 3;
    this.score = 0; this.combo = 1; this.maxCombo = 1;
    this.correctFlags = 0; this.wrongFlags = 0;
    this.cells = [];
    this.flagged = 0;
    this.locked = false; this.ended = false;
    this.startAt = 0;
    this.host.addCleanup(() => { this.ended = true; });
  }
  start() {
    this.startAt = this.host.clock();
    this.host.setHUD({ score: 0, combo: 1, lives: 3, maxLives: 3, progress: 0, time: null });
    this.renderRound();
  }
  makeBoard() {
    const good = [...new Set(this.pack.good)].filter((x) => !x.includes("?"));
    const bad = [...new Set(this.pack.bad)];
    const chosenBad = sample(bad, MINES);
    const chosenGood = sample(good, SIZE * SIZE - MINES);
    const items = shuffle([...chosenBad.map((label) => ({ label, bad: true })), ...chosenGood.map((label) => ({ label, bad: false }))]);
    const grid = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      grid.push({ r, c, ...items[r * SIZE + c], flagged: false, safe: false, clue: 0 });
    }
    for (const cell of grid) {
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const rr = cell.r + dr, cc = cell.c + dc;
        if (rr < 0 || rr >= SIZE || cc < 0 || cc >= SIZE) continue;
        if (grid[rr * SIZE + cc].bad) n++;
      }
      cell.clue = n;
    }
    return grid;
  }
  renderRound() {
    this.cells = this.makeBoard();
    this.flagged = 0; this.locked = false;
    this.host.stage.innerHTML = `<div class="stage-pad">
      <div class="mines-wrap">
        <div class="mines-status">
          <div class="flag-count">🚩 已标记 <b id="mineFlagCount">0</b> / ${MINES}</div>
          <div class="tip-mini">角上数字 = 周围 8 格中的雷数<br>点格子插旗，再点一次取消</div>
        </div>
        <div class="mines-board" id="minesBoard">
          ${this.cells.map((cell, i) => `
            <button class="mine-cell" data-i="${i}" style="--i:${i}">
              <span class="clue ${cell.clue === 0 ? "zero" : ""}">${cell.clue}</span>
              <span class="label">${esc(cell.label)}</span>
              <span class="flag">🚩</span>
            </button>`).join("")}
        </div>
      </div>
    </div>`;
    $$(".mine-cell", this.host.stage).forEach((el) => el.addEventListener("click", () => this.onCell(el, +el.dataset.i)));
    this.updatePrompt();
    this.host.setHUD({ progress: this.roundIndex / this.rounds });
  }
  updatePrompt() {
    this.host.setPrompt({
      kicker: `第 ${this.roundIndex + 1} / ${this.rounds} 轮 · 知识扫雷`,
      text: esc(this.pack.prompt),
      sub: "用学科知识找出“雷”，再用格子角上的数字核对周围",
    });
  }
  updateFlagCount() {
    const el = $("#mineFlagCount", this.host.stage);
    if (el) el.textContent = this.flagged;
  }
  onCell(el, i) {
    if (this.locked || this.host.modalOpen || this.ended) return;
    const cell = this.cells[i];
    if (!cell || cell.safe) return;
    // 取消标记
    if (cell.flagged) {
      cell.flagged = false; this.flagged = Math.max(0, this.flagged - 1);
      el.classList.remove("flagged"); this.updateFlagCount(); this.host.sfx("tap");
      return;
    }
    // 插旗
    cell.flagged = true; this.flagged += 1; el.classList.add("flagged"); this.updateFlagCount();
    if (cell.bad) {
      // 标对了一颗雷
      this.correctFlags += 1;
      this.combo += 1; this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += 50 + (this.combo - 1) * 10;
      this.host.setHUD({ score: this.score, combo: this.combo });
      this.host.sfx(this.combo >= 3 ? "combo" : "flag");
      if (this.flagged >= MINES) this.clearRound();
    } else {
      // 标错了：好格子被当成雷
      this.wrongFlags += 1; this.combo = 1; this.lives -= 1;
      this.host.setHUD({ combo: 1, lives: this.lives, maxLives: this.maxLives });
      this.host.sfx("wrong");
      el.classList.add("wrong");
      const fail = this.lives <= 0;
      this.locked = true;
      this.host.feedback({
        correct: false,
        title: "这个格子不是雷",
        answer: `“${esc(cell.label)}” 符合题目条件，不需要标记`,
        explanation: this.pack.explain,
        continueText: fail ? "查看结算" : "继续排雷",
        onContinue: () => {
          cell.flagged = false; cell.safe = true;
          this.flagged = Math.max(0, this.flagged - 1);
          el.classList.remove("flagged", "wrong"); el.classList.add("safe");
          this.updateFlagCount();
          this.locked = false;
          if (fail) this.finish(false);
        },
      });
    }
  }
  clearRound() {
    this.locked = true;
    this.roundIndex += 1;
    this.score += 150 + (this.lives * 20);
    this.host.setHUD({ score: this.score, progress: this.roundIndex / this.rounds });
    this.host.sfx("correct");
    if (this.roundIndex >= this.rounds) {
      this.host.toast("雷区全部排除！", 1000);
      setTimeout(() => { if (!this.ended) this.finish(true); }, 700);
    } else {
      this.host.toast("这一片雷区清空啦！进入下一片", 1100);
      setTimeout(() => { if (!this.ended) this.renderRound(); }, 850);
    }
  }
  finish(passed) {
    if (this.ended) return;
    this.ended = true;
    const attempts = this.correctFlags + this.wrongFlags;
    const accuracy = attempts ? this.correctFlags / attempts : 0;
    const time = Math.max(0, this.host.clock() - this.startAt);
    this.host.finish({ passed, score: this.score, accuracy, maxCombo: this.maxCombo, time, stars: starsFor(passed, accuracy) }, 450);
  }
}
