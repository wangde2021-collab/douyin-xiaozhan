import gsap from 'gsap';
import confetti from 'canvas-confetti';
import lottie, { type AnimationItem } from 'lottie-web/build/player/lottie_light';
import {
  IDIOMS_START_LEVEL,
  IELTS_START_LEVEL,
  KAOYAN_CORE_START_LEVEL,
  TIERS,
  TOTAL_LEVELS,
  type QuestionMode,
  type TierId,
  type TierMeta,
  type WordEntry,
} from '../data/vocab';
import { STAR_WIN_LOTTIE, WATER_RETRY_LOTTIE } from './lottieData';

export interface OverlayCallbacks {
  onOpenTierModal: () => void;
  onCloseModal: () => void;
  onSelectLevel: (level: number) => void;
  onRandomTierLevel: (tier: TierId) => void;
  onToggleMute: () => boolean;
  onToggleBgm: () => boolean;
  onSpeakCurrent: () => void;
  onSpeakWord: (en: string) => void;
  onShare: () => Promise<{ ok: boolean }>;
}

const SVG_HEART = (filled: boolean) => `
<svg viewBox="0 0 24 24" class="w-[4.4cqw] h-[4.4cqw] drop-shadow-sm">
  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
    fill="${filled ? '#fb7185' : 'rgba(255,255,255,0.16)'}"
    stroke="${filled ? '#ffe4e6' : 'rgba(255,255,255,0.35)'}"
    stroke-width="1.6"/>
  ${filled ? '<ellipse cx="8" cy="7.5" rx="2" ry="1.2" transform="rotate(-25 8 7.5)" fill="rgba(255,255,255,0.55)"/>' : ''}
</svg>`;

const SVG_SOUND = (muted: boolean) => `
<svg viewBox="0 0 24 24" class="w-[3.4cqw] h-[3.4cqw]" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/>
  ${
    muted
      ? '<line x1="22" y1="9" x2="16" y2="15" stroke="#fb7185"/><line x1="16" y1="9" x2="22" y2="15" stroke="#fb7185"/>'
      : '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'
  }
</svg>`;

const SVG_MUSIC = (off: boolean) => `
<svg viewBox="0 0 24 24" class="w-[3.4cqw] h-[3.4cqw]" fill="none" stroke="${off ? '#94a3b8' : '#fef08a'}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M9 18V5l12-2v13"/>
  <circle cx="6" cy="18" r="3" fill="${off ? '#94a3b8' : '#fef08a'}"/>
  <circle cx="18" cy="16" r="3" fill="${off ? '#94a3b8' : '#fef08a'}"/>
  ${off ? '<line x1="3" y1="3" x2="21" y2="21" stroke="#fb7185" stroke-width="2.5"/>' : ''}
</svg>`;

const SVG_SPEAKER_MINI = `
<svg viewBox="0 0 24 24" class="w-[3.2cqw] h-[3.2cqw]" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/>
  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
</svg>`;

export class GameOverlay {
  private root: HTMLElement;
  private cb: OverlayCallbacks;
  private confettiCanvas: HTMLCanvasElement;
  private fireConfetti: confetti.CreateTypes;
  private activeLottie: AnimationItem | null = null;

  // HUD refs
  private tierDot!: HTMLElement;
  private tierText!: HTMLElement;
  private heartsWrap!: HTMLElement;
  private stepBadge!: HTMLElement;
  private scoreEl!: HTMLElement;
  private comboEl!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private bgmBtn!: HTMLButtonElement;
  private goalTextEl!: HTMLElement;

  // Timer & Prompt refs
  private timerBarFill!: HTMLElement;
  private timerTextEl!: HTMLElement;
  private modeBadgeEl!: HTMLElement;
  private unitTagEl!: HTMLElement;
  private cardStepEl!: HTMLElement;
  private promptWordEl!: HTMLElement;
  private promptSubEl!: HTMLElement;
  private speakBtn!: HTMLButtonElement;
  private feedbackBox!: HTMLElement;
  private feedbackTextEl!: HTMLElement;

  // Modal container
  private modalWrap!: HTMLElement;
  private displayedScore = 0;
  private lastHearts = 3;

  constructor(mount: HTMLElement, cb: OverlayCallbacks, initialMuted: boolean, initialBgmMuted: boolean) {
    this.root = mount;
    this.cb = cb;

    this.confettiCanvas = document.createElement('canvas');
    this.confettiCanvas.className = 'absolute inset-0 w-full h-full pointer-events-none z-40';
    this.root.appendChild(this.confettiCanvas);
    this.fireConfetti = confetti.create(this.confettiCanvas, { resize: true, useWorker: false });

    this.renderShell(initialMuted, initialBgmMuted);
  }

  private renderShell(initialMuted: boolean, initialBgmMuted: boolean): void {
    const shell = document.createElement('div');
    shell.className = 'absolute inset-0 flex flex-col justify-between pointer-events-none';
    shell.innerHTML = `
      <!-- 顶部 HUD + 对岸木牌 -->
      <div class="pt-[5.2%] px-[4.4%] pr-[6%] space-y-[1.2cqw]">
        <div class="ui-interactive game-hud flex items-center justify-between gap-[1.8cqw] px-[2.4cqw] py-[1.6cqw] rounded-[3.4cqw] bg-[#041e2b]/78 backdrop-blur-md border border-cyan-300/35 shadow-lg">
          <button id="ov-tier-btn" class="game-tier-button flex items-center gap-[1.4cqw] px-[2.4cqw] py-[1.3cqw] rounded-[2.4cqw] bg-[#0c364b] hover:bg-[#114661] active:scale-95 transition border border-sky-400/55 shadow-inner cursor-pointer">
            <span id="ov-tier-dot" class="w-[2cqw] h-[2cqw] rounded-full bg-emerald-400 shrink-0 shadow-[0_0_8px_currentColor]"></span>
            <span id="ov-tier-text" class="text-[3cqw] font-bold text-slate-50 whitespace-nowrap">中学·第1关 ▾</span>
          </button>

          <div class="flex flex-col items-center leading-tight">
            <div id="ov-hearts" class="flex items-center gap-[0.8cqw]"></div>
            <span id="ov-step-badge" class="text-[2.3cqw] font-bold text-sky-200 mt-[0.3cqw]">1 / 5 步</span>
          </div>

          <div class="flex items-center gap-[1.4cqw]">
            <div class="text-right leading-tight mr-[0.4cqw]">
              <div id="ov-score" class="text-[3.3cqw] font-extrabold text-yellow-300 tabular-nums drop-shadow">0 分</div>
              <div id="ov-combo" class="text-[2.2cqw] font-bold text-amber-300">最高 x0</div>
            </div>
            <button id="ov-mute-btn" aria-label="音效开关" class="w-[6.4cqw] h-[6.4cqw] rounded-full bg-[#0c364b] border border-sky-400/50 text-sky-100 flex items-center justify-center active:scale-90 transition cursor-pointer">
              ${SVG_SOUND(initialMuted)}
            </button>
            <button id="ov-bgm-btn" aria-label="背景音乐开关" class="w-[6.4cqw] h-[6.4cqw] rounded-full bg-[#0c364b] border border-sky-400/50 flex items-center justify-center active:scale-90 transition cursor-pointer">
              ${SVG_MUSIC(initialBgmMuted)}
            </button>
          </div>
        </div>

        <!-- 顶部对岸木牌 -->
        <div class="flex justify-center">
          <div class="game-goal-pill px-[4.4cqw] py-[1cqw] rounded-full bg-gradient-to-b from-amber-700 to-amber-900 border-2 border-amber-300/75 shadow-[0_0.6cqw_0_#451a03,0_1.2cqw_2cqw_rgba(0,0,0,0.35)]">
            <span id="ov-goal-text" class="text-[2.8cqw] font-bold text-amber-100 tracking-wide">中学浅溪 · 距对岸还剩 5 步</span>
          </div>
        </div>
      </div>

      <!-- 底部木框羊皮纸题板（避开最底部抖音文案区） -->
      <div class="px-[4.6%] pr-[6%] pb-[10.8%]">
        <!-- 能量计时条 -->
        <div class="game-timer relative h-[4.6cqw] rounded-full bg-[#051c29]/88 border-2 border-sky-300/45 overflow-hidden shadow-md mb-[1.6cqw]">
          <div id="ov-timer-fill" class="h-full rounded-full bg-emerald-500 transition-[background-color] duration-200 relative" style="width: 100%">
            <div class="absolute inset-x-[2%] top-[14%] h-[28%] rounded-full bg-white/30"></div>
          </div>
          <div id="ov-timer-text" class="absolute inset-0 flex items-center justify-center text-[2.6cqw] font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
            首步不限时 · 点击荷叶起跳
          </div>
        </div>

        <!-- 木框羊皮纸卡 -->
        <div class="ui-interactive game-question-shell rounded-[4.2cqw] bg-gradient-to-b from-amber-600 to-amber-900 p-[1.2cqw] shadow-[0_1.3cqw_0_#5c2808,0_2.2cqw_4cqw_rgba(0,0,0,0.45)]">
          <div class="game-question-card relative rounded-[3.2cqw] bg-gradient-to-b from-[#fffdf7] to-[#fef6e2] border border-amber-200 px-[3.2cqw] py-[2.4cqw]">
            <!-- 四角铜铆钉 -->
            <span class="absolute left-[1.8cqw] top-[1.8cqw] w-[1.2cqw] h-[1.2cqw] rounded-full bg-amber-400"></span>
            <span class="absolute right-[1.8cqw] top-[1.8cqw] w-[1.2cqw] h-[1.2cqw] rounded-full bg-amber-400"></span>
            <span class="absolute left-[1.8cqw] bottom-[1.8cqw] w-[1.2cqw] h-[1.2cqw] rounded-full bg-amber-400"></span>
            <span class="absolute right-[1.8cqw] bottom-[1.8cqw] w-[1.2cqw] h-[1.2cqw] rounded-full bg-amber-400"></span>

            <!-- 顶部模式与课时标签 -->
            <div class="flex items-center justify-between gap-[1.5cqw] px-[1cqw]">
              <span id="ov-mode-badge" class="px-[2.2cqw] py-[0.6cqw] rounded-[1.5cqw] bg-sky-600 text-white text-[2.6cqw] font-bold shadow-sm">看英文 · 选中文</span>
              <span id="ov-unit-tag" class="text-[2.4cqw] font-semibold text-amber-800/80 truncate max-w-[38cqw]">中学高频</span>
              <span id="ov-card-step" class="text-[2.6cqw] font-bold text-amber-900 shrink-0">1 / 5 步</span>
            </div>

            <!-- 中心大字单词与音标 -->
            <div class="my-[2cqw] flex flex-col items-center justify-center min-h-[17cqw] text-center">
              <div id="ov-prompt-word" class="text-[7.6cqw] leading-[1.15] font-extrabold text-slate-900 tracking-tight break-words max-w-full px-[1cqw]"></div>
              <div class="mt-[1.4cqw] flex items-center justify-center gap-[1.8cqw]">
                <span id="ov-prompt-sub" class="text-[3.1cqw] font-medium text-slate-500"></span>
                <button id="ov-speak-btn" class="inline-flex items-center gap-[0.8cqw] px-[2cqw] py-[0.7cqw] rounded-full bg-sky-600 hover:bg-sky-500 active:scale-90 text-white text-[2.4cqw] font-bold shadow-sm transition cursor-pointer">
                  ${SVG_SPEAKER_MINI}
                  <span>发音</span>
                </button>
              </div>
            </div>

            <!-- 底部状态提示条 -->
            <div id="ov-feedback-box" class="rounded-[2cqw] bg-amber-100/85 border border-amber-400/45 px-[2.4cqw] py-[1.2cqw] text-center">
              <span id="ov-feedback-text" class="text-[2.7cqw] font-bold text-amber-900">跳中荷叶即读发音 · 小心荷叶漂到岸边</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 模态弹窗层 -->
      <div id="ov-modal-wrap" class="hidden absolute inset-0 z-30 pointer-events-auto"></div>
    `;

    this.root.appendChild(shell);

    this.tierDot = shell.querySelector('#ov-tier-dot')!;
    this.tierText = shell.querySelector('#ov-tier-text')!;
    this.heartsWrap = shell.querySelector('#ov-hearts')!;
    this.stepBadge = shell.querySelector('#ov-step-badge')!;
    this.scoreEl = shell.querySelector('#ov-score')!;
    this.comboEl = shell.querySelector('#ov-combo')!;
    this.muteBtn = shell.querySelector('#ov-mute-btn')!;
    this.bgmBtn = shell.querySelector('#ov-bgm-btn')!;
    this.goalTextEl = shell.querySelector('#ov-goal-text')!;
    this.timerBarFill = shell.querySelector('#ov-timer-fill')!;
    this.timerTextEl = shell.querySelector('#ov-timer-text')!;
    this.modeBadgeEl = shell.querySelector('#ov-mode-badge')!;
    this.unitTagEl = shell.querySelector('#ov-unit-tag')!;
    this.cardStepEl = shell.querySelector('#ov-card-step')!;
    this.promptWordEl = shell.querySelector('#ov-prompt-word')!;
    this.promptSubEl = shell.querySelector('#ov-prompt-sub')!;
    this.speakBtn = shell.querySelector('#ov-speak-btn')!;
    this.feedbackBox = shell.querySelector('#ov-feedback-box')!;
    this.feedbackTextEl = shell.querySelector('#ov-feedback-text')!;
    this.modalWrap = shell.querySelector('#ov-modal-wrap')!;

    shell.querySelector('#ov-tier-btn')!.addEventListener('click', () => this.cb.onOpenTierModal());
    this.muteBtn.addEventListener('click', () => {
      const m = this.cb.onToggleMute();
      this.muteBtn.innerHTML = SVG_SOUND(m);
    });
    this.bgmBtn.addEventListener('click', () => {
      const b = this.cb.onToggleBgm();
      this.bgmBtn.innerHTML = SVG_MUSIC(b);
    });
    this.speakBtn.addEventListener('click', () => {
      gsap.fromTo(this.speakBtn, { scale: 0.88 }, { scale: 1, duration: 0.25, ease: 'back.out(2)' });
      this.cb.onSpeakCurrent();
    });
  }

  public setHud(params: {
    tier: TierMeta;
    level: number;
    step: number;
    totalSteps: number;
    hearts: number;
    maxHearts: number;
    score: number;
    combo: number;
    maxCombo: number;
  }): void {
    this.tierDot.style.backgroundColor = params.tier.colorHex;
    this.tierDot.style.color = params.tier.colorHex;
    this.tierText.textContent = `${params.tier.shortName} · 第${params.level}关 ▾`;
    this.stepBadge.textContent = `${params.step} / ${params.totalSteps} 步`;

    // 红心渲染与扣血抖动
    let heartsHtml = '';
    for (let i = 0; i < params.maxHearts; i++) {
      heartsHtml += `<span class="inline-block">${SVG_HEART(i < params.hearts)}</span>`;
    }
    this.heartsWrap.innerHTML = heartsHtml;
    if (params.hearts < this.lastHearts) {
      gsap.fromTo(this.heartsWrap, { x: -5 }, { x: 0, duration: 0.35, ease: 'elastic.out(1, 0.3)' });
    }
    this.lastHearts = params.hearts;

    // GSAP 分数滚动动画
    if (params.score !== this.displayedScore) {
      const state = { val: this.displayedScore };
      gsap.to(state, {
        val: params.score,
        duration: 0.35,
        ease: 'power2.out',
        onUpdate: () => {
          this.scoreEl.textContent = `${Math.round(state.val)} 分`;
        },
      });
      this.displayedScore = params.score;
      gsap.fromTo(this.scoreEl, { scale: 1.18 }, { scale: 1, duration: 0.28, ease: 'back.out(2)' });
    } else {
      this.scoreEl.textContent = `${params.score} 分`;
    }

    this.comboEl.textContent = params.combo >= 2 ? `🔥 连击 x${params.combo}` : `最高 x${params.maxCombo}`;
    if (params.combo >= 2) {
      gsap.fromTo(this.comboEl, { scale: 1.2 }, { scale: 1, duration: 0.22 });
    }

    const left = params.totalSteps - params.step + 1;
    this.goalTextEl.textContent =
      left <= 1
        ? `★ 最后一跃！跳上对岸过关`
        : `${params.tier.name} · 距对岸还剩 ${left} 步`;
  }

  public setTimer(ratio: number, label: string, state: 'safe' | 'warn' | 'danger'): void {
    const pct = Math.max(0, Math.min(100, ratio * 100));
    this.timerBarFill.style.width = `${pct}%`;
    this.timerBarFill.className = `h-full rounded-full transition-[background-color] duration-200 relative ${
      state === 'safe' ? 'bg-emerald-500' : state === 'warn' ? 'bg-amber-500' : 'bg-rose-500'
    }`;
    this.timerTextEl.textContent = label;
  }

  public setPrompt(params: {
    mode: QuestionMode;
    promptText: string;
    promptSub: string;
    unitTag?: string;
    step: number;
    totalSteps: number;
    padWord: string;
    combo: number;
  }): void {
    const isEn2Zh = params.mode === 'en2zh';
    const isIdiom = params.mode === 'idiomFill';
    this.modeBadgeEl.textContent = isIdiom
      ? '成语补字 · 选缺字'
      : isEn2Zh ? '看英文 · 选中文' : '看中文 · 选英文';
    this.modeBadgeEl.className = `px-[2.2cqw] py-[0.6cqw] rounded-[1.5cqw] text-white text-[2.6cqw] font-bold shadow-sm ${
      isIdiom ? 'bg-emerald-600' : isEn2Zh ? 'bg-sky-600' : 'bg-amber-600'
    }`;
    this.unitTagEl.textContent = params.unitTag || '';
    this.cardStepEl.textContent = `第 ${params.step} / ${params.totalSteps} 步`;

    // 根据字数动态字号
    const len = params.promptText.length;
    const sizeClass = isEn2Zh
      ? len > 13
        ? 'text-[5.4cqw]'
        : len > 9
          ? 'text-[6.4cqw]'
          : 'text-[7.8cqw]'
      : isIdiom
        ? len > 10 ? 'text-[5.2cqw]' : 'text-[6.6cqw]'
        : len > 14
          ? 'text-[4.6cqw]'
          : len > 8
            ? 'text-[5.6cqw]'
            : 'text-[6.6cqw]';
    this.promptWordEl.className = `${sizeClass} leading-[1.15] font-extrabold text-slate-900 tracking-tight break-words max-w-full px-[1cqw]`;
    this.promptWordEl.textContent = params.promptText;
    this.promptSubEl.textContent = params.promptSub;
    this.speakBtn.style.display = isEn2Zh ? 'inline-flex' : 'none';

    // GSAP 丝滑入场动效
    gsap.fromTo(
      [this.promptWordEl, this.promptSubEl],
      { y: 10, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.24, stagger: 0.04, ease: 'power2.out' },
    );

    this.setFeedback(
      params.combo >= 2
        ? `🔥 连击 x${params.combo} 加成中！小心${params.padWord}漂到岸边`
        : isIdiom
          ? `观察成语词形，选出缺字 · 小心${params.padWord}漂到岸边`
          : `跳中${params.padWord}即读发音 · 小心${params.padWord}漂到岸边`,
      'normal',
    );
  }

  public setFeedback(text: string, tone: 'normal' | 'error'): void {
    this.feedbackTextEl.textContent = text;
    if (tone === 'error') {
      this.feedbackBox.className = 'rounded-[2cqw] bg-rose-100 border border-rose-400 px-[2.4cqw] py-[1.2cqw] text-center';
      this.feedbackTextEl.className = 'text-[2.6cqw] font-bold text-rose-700';
      gsap.fromTo(this.feedbackBox, { scale: 0.96 }, { scale: 1, duration: 0.25, ease: 'back.out(2)' });
    } else {
      this.feedbackBox.className = 'rounded-[2cqw] bg-amber-100/85 border border-amber-400/45 px-[2.4cqw] py-[1.2cqw] text-center';
      this.feedbackTextEl.className = 'text-[2.6cqw] font-bold text-amber-900';
    }
  }

  private destroyLottie(): void {
    if (this.activeLottie) {
      this.activeLottie.destroy();
      this.activeLottie = null;
    }
  }

  public closeModal(): void {
    this.destroyLottie();
    this.modalWrap.classList.add('hidden');
    this.modalWrap.innerHTML = '';
  }

  public openTierModal(currentTier: TierId, progress: Record<TierId, number>, isIntro = false): void {
    this.destroyLottie();
    this.modalWrap.classList.remove('hidden');

    const cardsHtml = TIERS.map((tier) => {
      const savedLv = Math.max(tier.startLevel, Math.min(tier.endLevel, progress[tier.id] ?? tier.startLevel));
      const totalLv = tier.endLevel - tier.startLevel + 1;
      const doneLv = savedLv - tier.startLevel;
      const pct = Math.round((doneLv / totalLv) * 100);
      const isCur = currentTier === tier.id;

      let quickButtons = '';
      if (tier.id === 'kaoyan') {
        quickButtons = `
          <div class="mt-[1.6cqw] flex flex-wrap gap-[1.4cqw]">
            <button data-lv="${tier.startLevel}" class="tier-lv-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-amber-500 hover:bg-amber-400 text-white text-[2.3cqw] font-bold cursor-pointer active:scale-95 transition">基础词(11关)</button>
            <button data-lv="${KAOYAN_CORE_START_LEVEL}" class="tier-lv-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-orange-600 hover:bg-orange-500 text-white text-[2.3cqw] font-bold cursor-pointer active:scale-95 transition">必考词(261关)</button>
            <button data-rand="kaoyan" class="tier-rand-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-slate-700 hover:bg-slate-600 text-white text-[2.3cqw] font-bold cursor-pointer active:scale-95 transition">随机抽1关</button>
          </div>`;
      } else if (tier.id === 'ielts') {
        quickButtons = `
          <div class="mt-[1.6cqw] flex flex-wrap gap-[1.4cqw]">
            <button data-lv="${IELTS_START_LEVEL}" class="tier-lv-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-purple-600 hover:bg-purple-500 text-white text-[2.3cqw] font-bold cursor-pointer active:scale-95 transition">第1课(447关)</button>
            <button data-rand="ielts" class="tier-rand-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-slate-700 hover:bg-slate-600 text-white text-[2.3cqw] font-bold cursor-pointer active:scale-95 transition">随机抽1关</button>
          </div>`;
      } else if (tier.id === 'idioms') {
        const bandLevels = Math.ceil(totalLv / 3);
        quickButtons = `
          <div class="mt-[1.6cqw] flex flex-wrap gap-[1.4cqw]">
            <button data-lv="${IDIOMS_START_LEVEL}" class="tier-lv-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-emerald-600 hover:bg-emerald-500 text-white text-[2.3cqw] font-bold cursor-pointer active:scale-95 transition">入门 · 较短词形</button>
            <button data-lv="${IDIOMS_START_LEVEL + bandLevels}" class="tier-lv-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-teal-600 hover:bg-teal-500 text-white text-[2.3cqw] font-bold cursor-pointer active:scale-95 transition">进阶</button>
            <button data-lv="${IDIOMS_START_LEVEL + bandLevels * 2}" class="tier-lv-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-cyan-700 hover:bg-cyan-600 text-white text-[2.3cqw] font-bold cursor-pointer active:scale-95 transition">挑战</button>
            <button data-rand="idioms" class="tier-rand-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-slate-700 hover:bg-slate-600 text-white text-[2.3cqw] font-bold cursor-pointer active:scale-95 transition">随机抽1关</button>
          </div>`;
      }

      return `
        <div class="tier-card game-tier-card rounded-[2.6cqw] p-[2.4cqw] border-2 transition ${
          isCur ? 'bg-cyan-50 border-sky-500 shadow-md' : 'bg-white border-amber-200/90 shadow-sm'
        }">
          <div class="flex items-center justify-between gap-[2cqw]">
            <div class="flex items-center gap-[1.8cqw] min-w-0">
              <span class="w-[2.6cqw] h-[2.6cqw] rounded-full shrink-0" style="background:${tier.colorHex}"></span>
              <div class="min-w-0">
                <div class="text-[3.3cqw] font-extrabold text-slate-900 truncate">${tier.name} <span class="text-[2.4cqw] font-semibold text-slate-500">(${totalLv}关)</span></div>
                <div class="text-[2.3cqw] text-slate-500 truncate">${tier.subtitle}</div>
              </div>
            </div>
            <button data-lv="${savedLv}" class="tier-lv-btn shrink-0 px-[2.6cqw] py-[1.2cqw] rounded-[1.8cqw] bg-sky-600 hover:bg-sky-500 active:scale-95 text-white text-[2.5cqw] font-bold shadow-[0_0.5cqw_0_#0369a1] cursor-pointer transition">
              ${doneLv > 0 ? `继续(${savedLv}关)` : '开始闯关 →'}
            </button>
          </div>
          <div class="mt-[1.4cqw] h-[1.1cqw] rounded-full bg-slate-200 overflow-hidden">
            <div class="h-full rounded-full" style="width:${Math.max(4, pct)}%; background:${tier.colorHex}"></div>
          </div>
          ${quickButtons}
        </div>
      `;
    }).join('');

    this.modalWrap.innerHTML = `
      <div class="game-modal-backdrop w-full h-full bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-[4.5%]">
        <div id="ov-modal-card" class="game-modal-card w-full rounded-[4.5cqw] bg-gradient-to-b from-amber-600 to-amber-900 p-[1.3cqw] shadow-[0_1.6cqw_0_#451a03,0_3cqw_6cqw_rgba(0,0,0,0.6)]">
          <div class="game-modal-panel rounded-[3.5cqw] bg-[#fffbeb] p-[3.6cqw]">
            <div class="text-center mb-[2.6cqw]">
              <div class="inline-flex items-center rounded-full bg-emerald-100 px-[2.4cqw] py-[0.8cqw] text-[2.2cqw] font-bold text-emerald-800">${isIntro ? '欢迎来到青蛙过河' : '学习路线'}</div>
              <h2 class="mt-[1cqw] text-[4.4cqw] font-extrabold text-slate-900">${isIntro ? '今天想学什么？' : '选择学习路线'}</h2>
              <p class="text-[2.4cqw] text-amber-800 mt-[0.6cqw]">考研 4,356 · 雅思 3,627 · 成语词形 ${TIERS.find((tier) => tier.id === 'idioms')?.wordCount.toLocaleString()} 条</p>
              <p class="text-[2.1cqw] text-slate-500 mt-[0.4cqw]">${isIntro ? '路线由浅入深，进度自动保存' : '各路线独立保存进度 · 可从任意段位开始'}</p>
              <div class="mt-[0.8cqw] text-[1.9cqw] font-semibold text-emerald-800">
                <a class="underline" href="https://en.wiktionary.org/wiki/Category:Chinese_chengyu" target="_blank" rel="noreferrer">成语来源：Wiktionary contributors</a>
                <span> · </span>
                <a class="underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>
                <p class="mt-[0.4cqw]">仅含词形、长度与来源，不含释义或拼音；按字数及词库内字符频率排序（启发式）</p>
              </div>
            </div>

            <div class="space-y-[2cqw] max-h-[62cqh] overflow-y-auto nice-scroll pr-[0.4cqw]">
              ${cardsHtml}
            </div>

            <button id="ov-modal-close" class="mt-[2.8cqw] w-full py-[2.2cqw] rounded-[2.4cqw] bg-slate-700 hover:bg-slate-600 active:translate-y-[0.3cqw] text-white text-[3.2cqw] font-bold shadow-[0_0.7cqw_0_#1e293b] cursor-pointer transition">
              ${isIntro ? '从当前关开始' : '继续当前关'}
            </button>
          </div>
        </div>
      </div>
    `;

    gsap.fromTo('#ov-modal-card', { scale: 0.88, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.28, ease: 'back.out(1.6)' });
    gsap.fromTo('.tier-card', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.26, stagger: 0.05, ease: 'power2.out' });

    this.modalWrap.querySelector('#ov-modal-close')!.addEventListener('click', () => {
      this.closeModal();
      this.cb.onCloseModal();
    });
    this.modalWrap.querySelectorAll<HTMLButtonElement>('.tier-lv-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lv = Number(btn.dataset.lv);
        this.closeModal();
        this.cb.onSelectLevel(lv);
      });
    });
    this.modalWrap.querySelectorAll<HTMLButtonElement>('.tier-rand-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = btn.dataset.rand as TierId;
        this.closeModal();
        this.cb.onRandomTierLevel(tier);
      });
    });
  }

  public openResultModal(params: {
    won: boolean;
    level: number;
    tier: TierMeta;
    score: number;
    accuracy: number;
    maxCombo: number;
    wrongWords: WordEntry[];
  }): void {
    this.destroyLottie();
    this.modalWrap.classList.remove('hidden');

    if (params.won) {
      void this.fireConfetti({
        particleCount: 75,
        spread: 70,
        origin: { y: 0.35 },
        colors: ['#fde047', '#4ade80', '#38bdf8', '#f472b6', '#fb923c'],
      });
    }

    const allClear = params.won && params.level >= TOTAL_LEVELS;
    const isIdiomTier = params.tier.id === 'idioms';
    const title = allClear
      ? `全 ${TOTAL_LEVELS.toLocaleString()} 关制霸通关！`
      : params.won
        ? `第 ${params.level} 关 过河成功！`
        : '差一点就上岸了';

    const wrongHtml =
      params.wrongWords.length === 0
        ? `<div class="py-[6cqw] text-center text-[3.3cqw] font-bold text-emerald-600">✨ 本关零失误！一次全部跳对</div>`
        : params.wrongWords
            .map(
              (item) => {
                const rowTag = isIdiomTier ? 'div' : 'button';
                const rowClass = isIdiomTier ? 'review-entry' : 'wrong-word-row';
                const speakIcon = isIdiomTier
                  ? '<span class="w-[5.2cqw] h-[5.2cqw] rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 text-[2.2cqw] font-black">形</span>'
                  : `<span class="w-[5.2cqw] h-[5.2cqw] rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0">${SVG_SPEAKER_MINI}</span>`;
                return `
          <${rowTag} ${isIdiomTier ? '' : `data-en="${item.en}"`} class="${rowClass} w-full flex items-center justify-between gap-[2cqw] px-[2.4cqw] py-[1.6cqw] rounded-[2cqw] bg-slate-50 hover:bg-sky-50 border border-slate-200/80 transition text-left ${isIdiomTier ? '' : 'active:scale-[0.98] cursor-pointer'}">
            <div class="flex items-center gap-[1.8cqw] min-w-0">
              ${speakIcon}
              <div class="min-w-0">
                <div class="text-[3cqw] font-extrabold text-slate-900 truncate">${item.en} ${isIdiomTier ? '' : `<span class="text-[2.2cqw] font-normal text-slate-500">${item.ipa}</span>`}</div>
                ${item.tag ? `<div class="text-[2cqw] text-amber-700/80 truncate">${item.tag}</div>` : ''}
              </div>
            </div>
            <div class="text-[2.4cqw] font-bold ${isIdiomTier ? 'text-emerald-800' : 'text-rose-600'} text-right shrink-0 max-w-[38cqw] ${isIdiomTier ? '' : 'truncate'}">${isIdiomTier ? `${item.characterCount ?? Array.from(item.en).length}字词形 · <a class="underline" href="${item.sourceUrl}" target="_blank" rel="noreferrer">查 Wiktionary 条目 ↗</a>` : `${item.pos} ${item.fullZh}`}</div>
          </${rowTag}>`;
              },
            )
            .join('');

    const primaryLabel = allClear
      ? '从头再闯 (第1关)'
      : params.won
        ? `下一关 (第 ${params.level + 1} 关) →`
        : '再试本关';

    this.modalWrap.innerHTML = `
      <div class="game-result-backdrop w-full h-full bg-slate-950/78 backdrop-blur-sm flex items-center justify-center p-[4.5%]">
        <div id="ov-res-card" class="game-result-card w-full rounded-[4.5cqw] p-[1.3cqw] ${
          params.won ? 'bg-gradient-to-b from-emerald-500 to-emerald-800 shadow-[0_1.6cqw_0_#14532d]' : 'bg-gradient-to-b from-orange-500 to-orange-800 shadow-[0_1.6cqw_0_#7c2d12]'
        }">
          <div class="game-result-panel rounded-[3.5cqw] bg-[#fffdf7] p-[3.6cqw]">
            <div class="flex flex-col items-center text-center">
              <div id="ov-lottie" class="w-[15cqw] h-[15cqw] -mt-[1cqw]"></div>
              <h2 class="text-[4.8cqw] font-extrabold text-slate-900">${title}</h2>
              <p class="text-[2.7cqw] font-semibold text-slate-500 mt-[0.4cqw]">${params.tier.name} · 准确率 ${params.accuracy}%</p>
            </div>

            <!-- 三项战绩卡 -->
            <div class="mt-[2.4cqw] grid grid-cols-3 gap-[1.8cqw] rounded-[2.4cqw] bg-amber-50 border border-amber-200 p-[2.2cqw] text-center">
              <div>
                <div class="text-[3.8cqw] font-extrabold text-amber-900 tabular-nums">${params.score}</div>
                <div class="text-[2.2cqw] text-amber-700">总积分</div>
              </div>
              <div>
                <div class="text-[3.8cqw] font-extrabold text-amber-900">x${params.maxCombo}</div>
                <div class="text-[2.2cqw] text-amber-700">最高连击</div>
              </div>
              <div>
                <div class="text-[3.8cqw] font-extrabold text-amber-900">${params.wrongWords.length} ${isIdiomTier ? '条' : '词'}</div>
                <div class="text-[2.2cqw] text-amber-700">本关失误</div>
              </div>
            </div>

            <!-- 错词速记列表 -->
            <div class="mt-[2.4cqw]">
              <div class="text-[2.6cqw] font-bold text-slate-800 mb-[1.2cqw]">${isIdiomTier ? '本局成语复盘' : '📖 本局错词速记（点击发音，可截图收藏）'}</div>
              <div class="rounded-[2.4cqw] border border-slate-200 bg-white p-[1.8cqw] max-h-[28cqh] overflow-y-auto nice-scroll space-y-[1.4cqw]">
                ${wrongHtml}
              </div>
            </div>

            <div id="ov-share-msg" class="mt-[1.4cqw] min-h-[3.2cqw] text-center text-[2.4cqw] font-bold text-sky-600"></div>

            <!-- 操作按钮 -->
            <button id="ov-res-primary" class="mt-[1cqw] w-full py-[2.4cqw] rounded-[2.4cqw] ${
              params.won ? 'bg-emerald-600 hover:bg-emerald-500 shadow-[0_0.8cqw_0_#14532d]' : 'bg-sky-600 hover:bg-sky-500 shadow-[0_0.8cqw_0_#0369a1]'
            } active:translate-y-[0.3cqw] text-white text-[3.4cqw] font-extrabold cursor-pointer transition">
              ${primaryLabel}
            </button>

            <div class="mt-[2cqw] grid grid-cols-2 gap-[2cqw]">
              <button id="ov-res-share" class="py-[2cqw] rounded-[2.2cqw] bg-amber-500 hover:bg-amber-400 active:translate-y-[0.3cqw] text-white text-[2.8cqw] font-bold shadow-[0_0.6cqw_0_#b45309] cursor-pointer transition">
                分享 / 截图战绩
              </button>
              <button id="ov-res-tier" class="py-[2cqw] rounded-[2.2cqw] bg-slate-600 hover:bg-slate-500 active:translate-y-[0.3cqw] text-white text-[2.8cqw] font-bold shadow-[0_0.6cqw_0_#1e293b] cursor-pointer transition">
                直达换段位
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    const lottieEl = this.modalWrap.querySelector('#ov-lottie') as HTMLElement;
    this.activeLottie = lottie.loadAnimation({
      container: lottieEl,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: JSON.parse(JSON.stringify(params.won ? STAR_WIN_LOTTIE : WATER_RETRY_LOTTIE)),
    });

    gsap.fromTo('#ov-res-card', { scale: 0.85, y: 24, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.34, ease: 'back.out(1.6)' });
    gsap.fromTo('.wrong-word-row', { x: -12, opacity: 0 }, { x: 0, opacity: 1, duration: 0.24, stagger: 0.05, delay: 0.1 });

    this.modalWrap.querySelectorAll<HTMLButtonElement>('.wrong-word-row').forEach((row) => {
      row.addEventListener('click', () => {
        const en = row.dataset.en || '';
        this.cb.onSpeakWord(en);
      });
    });

    this.modalWrap.querySelector('#ov-res-primary')!.addEventListener('click', () => {
      this.closeModal();
      if (allClear) this.cb.onSelectLevel(1);
      else if (params.won) this.cb.onSelectLevel(params.level + 1);
      else this.cb.onSelectLevel(params.level);
    });

    const shareMsg = this.modalWrap.querySelector('#ov-share-msg')!;
    this.modalWrap.querySelector('#ov-res-share')!.addEventListener('click', async () => {
      const res = await this.cb.onShare();
      shareMsg.textContent = res.ok ? '已唤起分享！' : '📸 可直接截图本页发评论区 #抖音小站';
    });

    this.modalWrap.querySelector('#ov-res-tier')!.addEventListener('click', () => {
      this.cb.onOpenTierModal();
    });
  }
}
