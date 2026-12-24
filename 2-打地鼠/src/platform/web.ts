import type { Platform, ShareResult } from './types';

const PREFIX = 'xz:';

/** 通用 H5 实现：仅使用标准浏览器 API，任何能力缺失都静默降级 */
export class WebPlatform implements Platform {
  readonly name = 'web';
  private mem = new Map<string, string>();

  async init(): Promise<void> {}

  getItem<T>(key: string, def: T): T {
    try {
      const raw = localStorage.getItem(PREFIX + key) ?? this.mem.get(key) ?? null;
      return raw == null ? def : (JSON.parse(raw) as T);
    } catch {
      return def;
    }
  }

  setItem<T>(key: string, value: T): void {
    const raw = JSON.stringify(value);
    try {
      localStorage.setItem(PREFIX + key, raw);
    } catch {
      this.mem.set(key, raw); // 隐私模式 / 容器禁用 storage
    }
  }

  async share(payload: { title: string; text?: string }): Promise<ShareResult> {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ title: payload.title, text: payload.text });
        return { ok: true };
      } catch {
        /* 用户取消或不支持，继续降级 */
      }
    }
    return { ok: false, fallback: 'screenshot-hint' };
  }

  async reportScore(score: number, extra?: Record<string, unknown>): Promise<void> {
    this.track('report_score', { score, ...extra });
  }

  track(event: string, params?: Record<string, unknown>): void {
    if (import.meta.env.DEV) console.info('[track]', event, params ?? {});
  }

  vibrate(ms = 30): void {
    try {
      const ua = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }).userActivation;
      if (ua && !ua.hasBeenActive) return;
      navigator.vibrate?.(ms);
    } catch {
      /* ignore */
    }
  }

  onPause(cb: () => void): void {
    document.addEventListener('visibilitychange', () => document.hidden && cb());
  }

  onResume(cb: () => void): void {
    document.addEventListener('visibilitychange', () => !document.hidden && cb());
  }
}
