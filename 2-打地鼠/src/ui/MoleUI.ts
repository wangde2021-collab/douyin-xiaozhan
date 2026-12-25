import gsap from 'gsap';
import confetti from 'canvas-confetti';
import {
  IELTS_START_LEVEL,
  KAOYAN_CORE_START_LEVEL,
  TIERS,
  TOTAL_LEVELS,
  type QuestionMode,
  type TierId,
  type TierMeta,
  type WordEntry,
} from '../data/vocab';

export interface MoleUICallbacks {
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
<svg viewBox="0 0 24 24" class="w-[3.8cqw] h-[3.8cqw]">
  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
    fill="${filled ? '#f0604f' : '#e5dccb'}"
    stroke="${filled ? '#fff' : '#d5cab7'}"
    stroke-width="1.2"/>
</svg>`;

const SVG_SOUND = (muted: boolean) => `
<svg viewBox="0 0 24 24" class="w-[3.8cqw] h-[3.8cqw]" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/>
  ${
    muted
      ? '<line x1="22" y1="9" x2="16" y2="15" stroke="#ef4444"/><line x1="16" y1="9" x2="22" y2="15" stroke="#ef4444"/>'
      : '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'
  }
</svg>`;

const SVG_MUSIC = (off: boolean) => `
<svg viewBox="0 0 24 24" class="w-[3.8cqw] h-[3.8cqw]" fill="none" stroke="${off ? '#94a3b8' : '#f59e0b'}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M9 18V5l12-2v13"/>
  <circle cx="6" cy="18" r="3" fill="${off ? '#94a3b8' : '#f59e0b'}"/>
  <circle cx="18" cy="16" r="3" fill="${off ? '#94a3b8' : '#f59e0b'}"/>
  ${off ? '<line x1="3" y1="3" x2="21" y2="21" stroke="#ef4444" stroke-width="2.5"/>' : ''}
</svg>`;

const SVG_SPEAKER_MINI = `
<svg viewBox="0 0 24 24" class="w-[3cqw] h-[3cqw]" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/>
  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
</svg>`;

export class MoleUI {
  private root: HTMLElement;
  private cb: MoleUICallbacks;
  public canvasHost!: HTMLElement;
  private confettiCanvas: HTMLCanvasElement;
  private fireConfetti: confetti.CreateTypes;

  // Refs
  private tierDot!: HTMLElement;
  private tierTitleEl!: HTMLElement;
  private subtitleEl!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private bgmBtn!: HTMLButtonElement;
  private scoreEl!: HTMLElement;
  private comboChip!: HTMLElement;
  private comboEl!: HTMLElement;
  private heartsWrap!: HTMLElement;
  private timeChip!: HTMLElement;
  private timeEl!: HTMLElement;
  private progressFill!: HTMLElement;
  private feverBadge!: HTMLElement;

  private kickerEl!: HTMLElement;
  private unitBadgeEl!: HTMLElement;
  private promptPrefixEl!: HTMLElement;
  private promptTargetEl!: HTMLElement;
  private promptIpaEl!: HTMLElement;
  private speakBtn!: HTMLButtonElement;
  private promptSubEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private modalWrap!: HTMLElement;

  private displayedScore = 0;
  private lastHearts = 3;
  private wasFever = false;

  constructor(mount: HTMLElement, cb: MoleUICallbacks, initialMuted: boolean, initialBgmMuted: boolean) {
    this.root = mount;
    this.cb = cb;

    this.confettiCanvas = document.createElement('canvas');
    this.confettiCanvas.className = 'absolute inset-0 w-full h-full pointer-events-none z-40';
    this.root.appendChild(this.confettiCanvas);
    this.fireConfetti = confetti.create(this.confettiCanvas, { resize: true, useWorker: false });

    this.render(initialMuted, initialBgmMuted);
  }

  private render(initialMuted: boolean, initialBgmMuted: boolean): void {
    const wrap = document.createElement('div');
    wrap.className = 'relative z-10 w-full h-full flex flex-col pt-[4.6%] pb-[9.5%] px-[3.8%] pr-[5.5%]';
    wrap.innerHTML = `
      <!-- 顶部栏：段位直达 + 音画开关 -->
      <div class="flex items-center justify-between gap-[2cqw] mb-[1.6cqw]">
        <button id="m-tier-btn" class="flex items-center gap-[1.8cqw] px-[2.8cqw] py-[1.4cqw] rounded-[3.2cqw] bg-white border-2 border-[#24304a]/10 shadow-[0_0.7cqw_0_rgba(36,48,74,0.07)] active:translate-y-[0.3cqw] transition cursor-pointer min-w-0">
          <span id="m-tier-dot" class="w-[2.2cqw] h-[2.2cqw] rounded-full bg-emerald-500 shrink-0"></span>
          <div class="text-left min-w-0">
            <div id="m-tier-title" class="text-[3.4cqw] font-black text-[#24304a] leading-tight truncate">打地鼠 · 中学第1关 ▾</div>
            <div id="m-subtitle" class="text-[2.1cqw] font-bold text-[#7c8599] leading-tight truncate">全库 8,073 词 · 点此换段位</div>
          </div>
        </button>

        <div class="flex items-center gap-[1.4cqw] shrink-0">
          <button id="m-mute-btn" aria-label="音效开关" class="w-[8.2cqw] h-[8.2cqw] rounded-[2.6cqw] bg-white border-2 border-[#24304a]/10 shadow-[0_0.7cqw_0_rgba(36,48,74,0.07)] text-[#24304a] flex items-center justify-center active:translate-y-[0.3cqw] transition cursor-pointer">
            ${SVG_SOUND(initialMuted)}
          </button>
          <button id="m-bgm-btn" aria-label="音乐开关" class="w-[8.2cqw] h-[8.2cqw] rounded-[2.6cqw] bg-white border-2 border-[#24304a]/10 shadow-[0_0.7cqw_0_rgba(36,48,74,0.07)] flex items-center justify-center active:translate-y-[0.3cqw] transition cursor-pointer">
            ${SVG_MUSIC(initialBgmMuted)}
          </button>
        </div>
      </div>

      <!-- HUD 胶囊行（星芽学堂风格） -->
      <div class="flex items-center gap-[1.4cqw] mb-[1.4cqw]">
        <div class="h-[7.2cqw] px-[2.2cqw] rounded-[2.5cqw] bg-white border-2 border-[#24304a]/10 shadow-[0_0.6cqw_0_rgba(36,48,74,0.06)] inline-flex items-center gap-[1cqw] text-[2.2cqw] font-extrabold text-[#7c8599]">
          <span>得分</span>
          <b id="m-score" class="text-[3.4cqw] font-black text-[#24304a] tabular-nums">0</b>
        </div>
        <div id="m-combo-chip" class="h-[7.2cqw] px-[2.2cqw] rounded-[2.5cqw] bg-white border-2 border-[#24304a]/10 shadow-[0_0.6cqw_0_rgba(36,48,74,0.06)] inline-flex items-center gap-[0.8cqw] text-[2.2cqw] font-extrabold text-[#7c8599]">
          <span>连击</span>
          <b id="m-combo" class="text-[3.4cqw] font-black text-[#24304a]">×1</b>
        </div>
        <div class="h-[7.2cqw] px-[2cqw] rounded-[2.5cqw] bg-white border-2 border-[#24304a]/10 shadow-[0_0.6cqw_0_rgba(36,48,74,0.06)] inline-flex items-center">
          <div id="m-hearts" class="flex items-center gap-[0.5cqw]"></div>
        </div>
        <div id="m-time-chip" class="ml-auto h-[7.2cqw] px-[2.2cqw] rounded-[2.5cqw] bg-white border-2 border-[#24304a]/10 shadow-[0_0.6cqw_0_rgba(36,48,74,0.06)] inline-flex items-center gap-[0.8cqw] text-[2.2cqw] font-extrabold text-[#7c8599]">
          <span>⏱</span>
          <b id="m-time" class="text-[3.3cqw] font-black text-[#24304a] tabular-nums">00:45</b>
        </div>
      </div>

      <!-- 进度条 + 狂热倍速指示 -->
      <div class="flex items-center gap-[1.8cqw] mb-[1.5cqw]">
        <div class="flex-1 h-[1.7cqw] rounded-full bg-white/20 overflow-hidden shadow-inner">
          <div id="m-progress" class="h-full rounded-full bg-gradient-to-r from-[#ffd08a] to-[#ff8a3d] transition-all duration-300" style="width: 0%"></div>
        </div>
        <span id="m-fever-badge" class="shrink-0 px-[1.8cqw] py-[0.3cqw] rounded-full bg-white/95 border border-white/40 text-[2cqw] font-extrabold text-[#24304a] whitespace-nowrap shadow-sm transition">🔥 3连击狂热</span>
      </div>

      <!-- 题目卡片（左侧橙色竖条 + 英文单词/音标/发音） -->
      <div class="relative rounded-[3.6cqw] bg-white border-2 border-white/80 shadow-[0_0.9cqw_0_rgba(6,19,12,0.32),0_2cqw_3.5cqw_rgba(6,19,12,0.24)] pl-[3.6cqw] pr-[2.8cqw] py-[1.8cqw] overflow-hidden mb-[1.6cqw]">
        <div class="absolute left-0 top-0 bottom-0 w-[1.2cqw] bg-gradient-to-b from-[#ffd08a] to-[#ff8a3d]"></div>

        <div class="flex items-center justify-between gap-[1.5cqw] mb-[0.4cqw]">
          <span id="m-kicker" class="text-[2.2cqw] font-black tracking-wide text-[#ff8a3d]">第 1 / 5 轮 · 快准狠！</span>
          <span id="m-unit-badge" class="text-[2.1cqw] font-bold text-[#7c8599] bg-[#fff4e2] px-[1.8cqw] py-[0.3cqw] rounded-full truncate max-w-[34cqw]">中学高频</span>
        </div>

        <div class="flex items-center justify-between gap-[2cqw]">
          <div class="min-w-0 flex-1">
            <div class="flex items-baseline gap-[1.2cqw] flex-wrap">
              <span id="m-prefix" class="text-[3.4cqw] font-black text-[#24304a]">只敲：</span>
              <span id="m-target" class="text-[4.8cqw] font-black text-[#ff7a22] leading-tight break-words">active</span>
              <span id="m-ipa" class="text-[2.6cqw] font-semibold text-[#7c8599]"></span>
            </div>
          </div>
          <button id="m-speak-btn" class="shrink-0 inline-flex items-center gap-[0.8cqw] px-[2.2cqw] py-[1cqw] rounded-full bg-[#ff8a3d] hover:bg-[#ff7822] active:scale-90 text-white text-[2.4cqw] font-bold shadow-[0_0.5cqw_0_#c2540c] transition cursor-pointer">
            ${SVG_SPEAKER_MINI}
            <span>发音</span>
          </button>
        </div>

        <div id="m-sub" class="text-[2.2cqw] font-bold text-[#7c8599] mt-[0.5cqw]">👑 金鼠双倍+2秒 · 💣 炸弹别敲 · 敲错扣心</div>
      </div>

      <!-- 草地打地鼠画布区 -->
      <div class="relative flex-1 min-h-0 rounded-[4.6cqw] overflow-hidden border-2 border-[#3b2410]/80 shadow-[0_2cqw_4.5cqw_rgba(4,16,10,0.48)] bg-[#143623]">
        <div id="m-canvas-host" class="w-full h-full"></div>
        <!-- 轻提示 Toast -->
        <div id="m-toast" class="pointer-events-none opacity-0 absolute left-1/2 top-[6%] -translate-x-1/2 px-[3.2cqw] py-[1cqw] rounded-full bg-[#24304a]/90 text-white text-[2.5cqw] font-bold shadow-md whitespace-nowrap"></div>
      </div>

      <!-- 模态弹窗层 -->
      <div id="m-modal-wrap" class="hidden absolute inset-0 z-30"></div>
    `;

    this.root.appendChild(wrap);

    this.tierDot = wrap.querySelector('#m-tier-dot')!;
    this.tierTitleEl = wrap.querySelector('#m-tier-title')!;
    this.subtitleEl = wrap.querySelector('#m-subtitle')!;
    this.muteBtn = wrap.querySelector('#m-mute-btn')!;
    this.bgmBtn = wrap.querySelector('#m-bgm-btn')!;
    this.scoreEl = wrap.querySelector('#m-score')!;
    this.comboChip = wrap.querySelector('#m-combo-chip')!;
    this.comboEl = wrap.querySelector('#m-combo')!;
    this.heartsWrap = wrap.querySelector('#m-hearts')!;
    this.timeChip = wrap.querySelector('#m-time-chip')!;
    this.timeEl = wrap.querySelector('#m-time')!;
    this.progressFill = wrap.querySelector('#m-progress')!;
    this.feverBadge = wrap.querySelector('#m-fever-badge')!;
    this.kickerEl = wrap.querySelector('#m-kicker')!;
    this.unitBadgeEl = wrap.querySelector('#m-unit-badge')!;
    this.promptPrefixEl = wrap.querySelector('#m-prefix')!;
    this.promptTargetEl = wrap.querySelector('#m-target')!;
    this.promptIpaEl = wrap.querySelector('#m-ipa')!;
    this.speakBtn = wrap.querySelector('#m-speak-btn')!;
    this.promptSubEl = wrap.querySelector('#m-sub')!;
    this.canvasHost = wrap.querySelector('#m-canvas-host')!;
    this.toastEl = wrap.querySelector('#m-toast')!;
    this.modalWrap = wrap.querySelector('#m-modal-wrap')!;

    wrap.querySelector('#m-tier-btn')!.addEventListener('click', () => this.cb.onOpenTierModal());
    this.muteBtn.addEventListener('click', () => {
      const m = this.cb.onToggleMute();
      this.muteBtn.innerHTML = SVG_SOUND(m);
    });
    this.bgmBtn.addEventListener('click', () => {
      const b = this.cb.onToggleBgm();
      this.bgmBtn.innerHTML = SVG_MUSIC(b);
    });
    this.speakBtn.addEventListener('click', () => {
      gsap.fromTo(this.speakBtn, { scale: 0.88 }, { scale: 1, duration: 0.22, ease: 'back.out(2)' });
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
    timeSec: number;
    isFever?: boolean;
    feverSec?: number;
  }): void {
    this.tierDot.style.backgroundColor = params.tier.colorHex;
    this.tierTitleEl.textContent = `打地鼠 · ${params.tier.shortName}第${params.level}关 ▾`;
    this.subtitleEl.textContent = `${params.tier.name} · 点击切换段位`;

    if (params.score !== this.displayedScore) {
      const st = { v: this.displayedScore };
      gsap.to(st, {
        v: params.score,
        duration: 0.25,
        ease: 'power2.out',
        onUpdate: () => {
          this.scoreEl.textContent = `${Math.round(st.v)}`;
        },
      });
      this.displayedScore = params.score;
      gsap.fromTo(this.scoreEl, { scale: 1.24 }, { scale: 1, duration: 0.2 });
    } else {
      this.scoreEl.textContent = `${params.score}`;
    }

    this.comboEl.textContent = `×${params.combo}`;
    if (params.combo >= 2) {
      this.comboChip.className = 'h-[7.2cqw] px-[2.2cqw] rounded-[2.5cqw] bg-[#fff1d2] border-2 border-[#f1c25b] shadow-[0_0.6cqw_0_rgba(36,48,74,0.06)] inline-flex items-center gap-[0.8cqw] text-[2.2cqw] font-extrabold text-[#9b5b00]';
      this.comboEl.className = 'text-[3.4cqw] font-black text-[#d26a00]';
      gsap.fromTo(this.comboChip, { scale: 1.12 }, { scale: 1, duration: 0.2 });
    } else {
      this.comboChip.className = 'h-[7.2cqw] px-[2.2cqw] rounded-[2.5cqw] bg-white border-2 border-[#24304a]/10 shadow-[0_0.6cqw_0_rgba(36,48,74,0.06)] inline-flex items-center gap-[0.8cqw] text-[2.2cqw] font-extrabold text-[#7c8599]';
      this.comboEl.className = 'text-[3.4cqw] font-black text-[#24304a]';
    }

    let html = '';
    for (let i = 0; i < params.maxHearts; i++) html += SVG_HEART(i < params.hearts);
    this.heartsWrap.innerHTML = html;
    if (params.hearts < this.lastHearts) {
      gsap.fromTo(this.heartsWrap, { x: -4 }, { x: 0, duration: 0.35, ease: 'elastic.out(1,0.3)' });
    }
    this.lastHearts = params.hearts;

    const sec = Math.max(0, Math.ceil(params.timeSec));
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    this.timeEl.textContent = `${mm}:${ss}`;
    if (sec <= 10) {
      this.timeChip.className = 'ml-auto h-[7.2cqw] px-[2.2cqw] rounded-[2.5cqw] bg-[#ffe5e1] border-2 border-[#ffb1a7] shadow-[0_0.6cqw_0_rgba(36,48,74,0.06)] inline-flex items-center gap-[0.8cqw] text-[2.2cqw] font-extrabold text-[#c23a2d]';
      this.timeEl.className = 'text-[3.3cqw] font-black text-[#c23a2d] tabular-nums';
    } else {
      this.timeChip.className = 'ml-auto h-[7.2cqw] px-[2.2cqw] rounded-[2.5cqw] bg-white border-2 border-[#24304a]/10 shadow-[0_0.6cqw_0_rgba(36,48,74,0.06)] inline-flex items-center gap-[0.8cqw] text-[2.2cqw] font-extrabold text-[#7c8599]';
      this.timeEl.className = 'text-[3.3cqw] font-black text-[#24304a] tabular-nums';
    }

    const pct = Math.min(100, Math.max(0, ((params.step - 1) / params.totalSteps) * 100));
    this.progressFill.style.width = `${pct}%`;

    const isFever = Boolean(params.isFever);
    if (isFever) {
      const rem = Math.max(1, Math.ceil(params.feverSec ?? 0));
      this.feverBadge.textContent = `🔥 FEVER ×2 (${rem}s)`;
      this.feverBadge.className =
        'shrink-0 px-[1.9cqw] py-[0.35cqw] rounded-full bg-gradient-to-r from-[#ff7a22] to-[#f59e0b] text-white text-[2cqw] font-black whitespace-nowrap shadow-sm';
      if (!this.wasFever) {
        gsap.fromTo(this.feverBadge, { scale: 0.85 }, { scale: 1.06, duration: 0.25, yoyo: true, repeat: 1 });
      }
    } else {
      const prog = params.combo % 3;
      this.feverBadge.textContent = prog > 0 ? `🔥 连击狂热 ${prog}/3` : '🔥 3连击狂热×2';
      this.feverBadge.className =
        'shrink-0 px-[1.8cqw] py-[0.3cqw] rounded-full bg-white border border-[#24304a]/10 text-[2cqw] font-extrabold text-[#7c8599] whitespace-nowrap transition';
    }
    this.wasFever = isFever;
  }

  public setPrompt(params: {
    mode: QuestionMode;
    promptText: string;
    promptSub: string;
    unitTag?: string;
    step: number;
    totalSteps: number;
    tierName: string;
  }): void {
    const isEn2Zh = params.mode === 'en2zh';
    this.kickerEl.textContent = `第 ${params.step} / ${params.totalSteps} 轮 · ${params.tierName} · 快准狠！`;
    this.unitBadgeEl.textContent = params.unitTag || params.tierName;

    this.promptPrefixEl.textContent = isEn2Zh ? '只敲：' : '只敲英文：';
    const len = params.promptText.length;
    const sizeCls = len > 13 ? 'text-[3.6cqw]' : len > 9 ? 'text-[4.2cqw]' : 'text-[4.8cqw]';
    this.promptTargetEl.className = `${sizeCls} font-black text-[#ff7a22] leading-tight break-words`;
    this.promptTargetEl.textContent = params.promptText;
    this.promptIpaEl.textContent = isEn2Zh ? params.promptSub : '';
    this.speakBtn.style.display = isEn2Zh ? 'inline-flex' : 'none';
    this.promptSubEl.textContent = isEn2Zh
      ? '👑 金鼠双倍+2秒 · 💣 炸弹别敲 · 敲中发英文语音'
      : `${params.promptSub} · 👑 金鼠双倍 · 💣 炸弹别敲`;
    this.promptSubEl.className = 'text-[2.2cqw] font-bold text-[#7c8599] mt-[0.5cqw]';

    gsap.fromTo(
      [this.promptTargetEl, this.promptIpaEl],
      { y: 6, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.2, ease: 'power2.out' },
    );
  }

  public setFeedbackError(text: string): void {
    this.promptSubEl.textContent = text;
    this.promptSubEl.className = 'text-[2.3cqw] font-extrabold text-[#e11d48] mt-[0.6cqw]';
    gsap.fromTo(this.promptSubEl, { x: -4 }, { x: 0, duration: 0.25, ease: 'elastic.out(1,0.3)' });
  }

  public showToast(msg: string): void {
    this.toastEl.textContent = msg;
    gsap.killTweensOf(this.toastEl);
    gsap.fromTo(
      this.toastEl,
      { opacity: 0, y: -6, scale: 0.92 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.2,
        onComplete: () => {
          gsap.to(this.toastEl, { opacity: 0, delay: 0.75, duration: 0.25 });
        },
      },
    );
  }

  public setProgressDone(): void {
    this.progressFill.style.width = '100%';
  }

  public closeModal(): void {
    this.modalWrap.classList.add('hidden');
    this.modalWrap.innerHTML = '';
  }

  public openTierModal(currentTier: TierId, progress: Record<TierId, number>): void {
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
          <div class="mt-[1.4cqw] flex flex-wrap gap-[1.2cqw]">
            <button data-lv="${tier.startLevel}" class="tier-lv-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-amber-500 hover:bg-amber-400 text-white text-[2.2cqw] font-bold cursor-pointer active:scale-95 transition">基础词(11关)</button>
            <button data-lv="${KAOYAN_CORE_START_LEVEL}" class="tier-lv-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-orange-600 hover:bg-orange-500 text-white text-[2.2cqw] font-bold cursor-pointer active:scale-95 transition">必考词(261关)</button>
            <button data-rand="kaoyan" class="tier-rand-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-[#24304a] text-white text-[2.2cqw] font-bold cursor-pointer active:scale-95 transition">随机抽1关</button>
          </div>`;
      } else if (tier.id === 'ielts') {
        quickButtons = `
          <div class="mt-[1.4cqw] flex flex-wrap gap-[1.2cqw]">
            <button data-lv="${IELTS_START_LEVEL}" class="tier-lv-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-purple-600 hover:bg-purple-500 text-white text-[2.2cqw] font-bold cursor-pointer active:scale-95 transition">第1课(447关)</button>
            <button data-rand="ielts" class="tier-rand-btn px-[2cqw] py-[0.8cqw] rounded-[1.4cqw] bg-[#24304a] text-white text-[2.2cqw] font-bold cursor-pointer active:scale-95 transition">随机抽1关</button>
          </div>`;
      }

      return `
        <div class="tier-card rounded-[2.6cqw] p-[2.2cqw] border-2 transition ${
          isCur ? 'bg-[#fff5e4] border-[#ff8a3d] shadow-md' : 'bg-white border-[#24304a]/10 shadow-sm'
        }">
          <div class="flex items-center justify-between gap-[2cqw]">
            <div class="flex items-center gap-[1.6cqw] min-w-0">
              <span class="w-[2.4cqw] h-[2.4cqw] rounded-full shrink-0" style="background:${tier.colorHex}"></span>
              <div class="min-w-0">
                <div class="text-[3.2cqw] font-black text-[#24304a] truncate">${tier.name} <span class="text-[2.2cqw] font-bold text-[#7c8599]">(${totalLv}关)</span></div>
                <div class="text-[2.2cqw] text-[#7c8599] truncate">${tier.subtitle}</div>
              </div>
            </div>
            <button data-lv="${savedLv}" class="tier-lv-btn shrink-0 px-[2.4cqw] py-[1.1cqw] rounded-[1.8cqw] bg-[#ff8a3d] hover:bg-[#ff761c] active:scale-95 text-white text-[2.4cqw] font-extrabold shadow-[0_0.5cqw_0_#c2540c] cursor-pointer transition">
              ${doneLv > 0 ? `继续(${savedLv}关)` : '开始打地鼠'}
            </button>
          </div>
          <div class="mt-[1.3cqw] h-[1cqw] rounded-full bg-[#24304a]/10 overflow-hidden">
            <div class="h-full rounded-full" style="width:${Math.max(4, pct)}%; background:${tier.colorHex}"></div>
          </div>
          ${quickButtons}
        </div>
      `;
    }).join('');

    this.modalWrap.innerHTML = `
      <div class="w-full h-full bg-[#24304a]/65 backdrop-blur-sm flex items-center justify-center p-[4.5%]">
        <div id="m-modal-card" class="w-full rounded-[4.2cqw] bg-[#fffaf0] border-2 border-white p-[3.6cqw] shadow-[0_2.5cqw_5cqw_rgba(36,48,74,0.3)]">
          <div class="text-center mb-[2.2cqw]">
            <h2 class="text-[4.2cqw] font-black text-[#24304a]">选择词库与段位</h2>
            <p class="text-[2.3cqw] text-[#7c8599] mt-[0.4cqw]">全库 8,073 词（含完整考研 4,356 + 雅思 3,627）</p>
          </div>
          <div class="space-y-[1.8cqw] max-h-[60cqh] overflow-y-auto nice-scroll pr-[0.4cqw]">
            ${cardsHtml}
          </div>
          <button id="m-modal-close" class="mt-[2.6cqw] w-full py-[2cqw] rounded-[2.2cqw] bg-[#24304a] hover:bg-[#314163] active:translate-y-[0.3cqw] text-white text-[3cqw] font-extrabold shadow-[0_0.6cqw_0_#111827] cursor-pointer transition">
            继续当前关
          </button>
        </div>
      </div>
    `;

    gsap.fromTo('#m-modal-card', { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25, ease: 'back.out(1.6)' });
    gsap.fromTo('.tier-card', { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.24, stagger: 0.05 });

    this.modalWrap.querySelector('#m-modal-close')!.addEventListener('click', () => {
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
    reasonText: string;
    level: number;
    tier: TierMeta;
    score: number;
    accuracy: number;
    maxCombo: number;
    wrongWords: WordEntry[];
  }): void {
    this.modalWrap.classList.remove('hidden');

    if (params.won) {
      void this.fireConfetti({
        particleCount: 70,
        spread: 68,
        origin: { y: 0.35 },
        colors: ['#ff8a3d', '#ffd08a', '#59c769', '#38bdf8', '#f472b6'],
      });
    }

    const allClear = params.won && params.level >= TOTAL_LEVELS;
    const title = allClear ? '全 809 关制霸！' : params.won ? `第 ${params.level} 关 敲完过关！` : params.reasonText;

    const wrongHtml =
      params.wrongWords.length === 0
        ? `<div class="py-[5.5cqw] text-center text-[3.2cqw] font-extrabold text-emerald-600">✨ 本关零失误！手速与词汇拉满</div>`
        : params.wrongWords
            .map(
              (item) => `
          <button data-en="${item.en}" class="wrong-row w-full flex items-center justify-between gap-[2cqw] px-[2.2cqw] py-[1.4cqw] rounded-[2cqw] bg-[#fffaf0] hover:bg-[#fff1d9] border border-[#24304a]/10 active:scale-[0.98] transition text-left cursor-pointer">
            <div class="flex items-center gap-[1.6cqw] min-w-0">
              <span class="w-[5cqw] h-[5cqw] rounded-full bg-[#ff8a3d] text-white flex items-center justify-center shrink-0">${SVG_SPEAKER_MINI}</span>
              <div class="min-w-0">
                <div class="text-[2.9cqw] font-black text-[#24304a] truncate">${item.en} <span class="text-[2.1cqw] font-normal text-[#7c8599]">${item.ipa}</span></div>
                ${item.tag ? `<div class="text-[1.9cqw] font-semibold text-[#c2540c] truncate">${item.tag}</div>` : ''}
              </div>
            </div>
            <div class="text-[2.5cqw] font-bold text-[#e11d48] text-right shrink-0 max-w-[33cqw] truncate">${item.pos} ${item.fullZh}</div>
          </button>`,
            )
            .join('');

    const primaryLabel = allClear
      ? '从头再战 (第1关)'
      : params.won
        ? `下一关 (第 ${params.level + 1} 关) →`
        : '再来这一关';

    this.modalWrap.innerHTML = `
      <div class="w-full h-full bg-[#24304a]/70 backdrop-blur-sm flex items-center justify-center p-[4.5%]">
        <div id="m-res-card" class="w-full rounded-[4.2cqw] bg-[#fffaf0] border-2 border-white p-[3.6cqw] shadow-[0_2.5cqw_5cqw_rgba(36,48,74,0.32)]">
          <div class="text-center">
            <div class="inline-flex items-center justify-center w-[12cqw] h-[12cqw] rounded-full ${params.won ? 'bg-[#ffedd5] text-[#ea580c]' : 'bg-[#ffe4e6] text-[#e11d48]'} text-[6cqw] mb-[1cqw] font-black">
              ${params.won ? '★' : '⏱'}
            </div>
            <h2 class="text-[4.5cqw] font-black text-[#24304a]">${title}</h2>
            <p class="text-[2.5cqw] font-bold text-[#7c8599] mt-[0.3cqw]">${params.tier.name} · 准确率 ${params.accuracy}%</p>
          </div>

          <div class="mt-[2.2cqw] grid grid-cols-3 gap-[1.6cqw] rounded-[2.4cqw] bg-white border-2 border-[#24304a]/8 p-[2cqw] text-center">
            <div>
              <div class="text-[3.6cqw] font-black text-[#24304a] tabular-nums">${params.score}</div>
              <div class="text-[2.1cqw] font-bold text-[#7c8599]">总得分</div>
            </div>
            <div>
              <div class="text-[3.6cqw] font-black text-[#ff8a3d]">×${params.maxCombo}</div>
              <div class="text-[2.1cqw] font-bold text-[#7c8599]">最高连击</div>
            </div>
            <div>
              <div class="text-[3.6cqw] font-black text-[#24304a]">${params.wrongWords.length} 词</div>
              <div class="text-[2.1cqw] font-bold text-[#7c8599]">失误词</div>
            </div>
          </div>

          <div class="mt-[2.2cqw]">
            <div class="text-[2.5cqw] font-black text-[#24304a] mb-[1cqw]">📖 错词速记（点击发音，可截图分享）</div>
            <div class="rounded-[2.4cqw] border-2 border-[#24304a]/8 bg-white p-[1.6cqw] max-h-[28cqh] overflow-y-auto nice-scroll space-y-[1.2cqw]">
              ${wrongHtml}
            </div>
          </div>

          <div id="m-share-msg" class="mt-[1.2cqw] min-h-[3cqw] text-center text-[2.3cqw] font-bold text-[#ff8a3d]"></div>

          <button id="m-res-primary" class="mt-[0.8cqw] w-full py-[2.2cqw] rounded-[2.4cqw] ${
            params.won ? 'bg-[#46b95a] hover:bg-[#3ca84f] shadow-[0_0.8cqw_0_#277935]' : 'bg-[#ff8a3d] hover:bg-[#f27c2d] shadow-[0_0.8cqw_0_#c2540c]'
          } active:translate-y-[0.3cqw] text-white text-[3.3cqw] font-extrabold cursor-pointer transition">
            ${primaryLabel}
          </button>

          <div class="mt-[1.8cqw] grid grid-cols-2 gap-[1.8cqw]">
            <button id="m-res-share" class="py-[1.8cqw] rounded-[2cqw] bg-white border-2 border-[#24304a]/12 text-[#24304a] text-[2.7cqw] font-extrabold shadow-[0_0.5cqw_0_rgba(36,48,74,0.08)] active:translate-y-[0.2cqw] cursor-pointer transition">
              分享 / 截图战绩
            </button>
            <button id="m-res-tier" class="py-[1.8cqw] rounded-[2cqw] bg-[#24304a] text-white text-[2.7cqw] font-extrabold shadow-[0_0.5cqw_0_#111827] active:translate-y-[0.2cqw] cursor-pointer transition">
              直达换段位
            </button>
          </div>
        </div>
      </div>
    `;

    gsap.fromTo('#m-res-card', { scale: 0.88, y: 18, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.3, ease: 'back.out(1.6)' });
    gsap.fromTo('.wrong-row', { x: -10, opacity: 0 }, { x: 0, opacity: 1, duration: 0.22, stagger: 0.05, delay: 0.08 });

    this.modalWrap.querySelectorAll<HTMLButtonElement>('.wrong-row').forEach((row) => {
      row.addEventListener('click', () => this.cb.onSpeakWord(row.dataset.en || ''));
    });

    this.modalWrap.querySelector('#m-res-primary')!.addEventListener('click', () => {
      this.closeModal();
      if (allClear) this.cb.onSelectLevel(1);
      else if (params.won) this.cb.onSelectLevel(params.level + 1);
      else this.cb.onSelectLevel(params.level);
    });

    const shareMsg = this.modalWrap.querySelector('#m-share-msg')!;
    this.modalWrap.querySelector('#m-res-share')!.addEventListener('click', async () => {
      const res = await this.cb.onShare();
      shareMsg.textContent = res.ok ? '已唤起分享！' : '可直接截图本页发评论区 #抖音小站';
    });

    this.modalWrap.querySelector('#m-res-tier')!.addEventListener('click', () => {
      this.cb.onOpenTierModal();
    });
  }
}
