/**
 * 平台适配层接口。
 * 游戏代码只调用这里的方法，不直接依赖任何未确认的小站 SDK。
 * 拿到官方 SDK/CLI 文档后，新增一个实现（如 douyin.ts）即可切换。
 */
export interface ShareResult {
  ok: boolean;
  /** 平台不支持时的降级说明，例如提示用户截图 */
  fallback?: 'screenshot-hint' | 'clipboard' | 'none';
}

export interface Platform {
  readonly name: string;
  init(): Promise<void>;

  /** 本地存档（最佳成绩、错词本等） */
  getItem<T>(key: string, def: T): T;
  setItem<T>(key: string, value: T): void;

  /** 分享 / 截图引导 */
  share(payload: { title: string; text?: string }): Promise<ShareResult>;

  /** 成绩上报（排行榜，平台无能力时为空实现） */
  reportScore(score: number, extra?: Record<string, unknown>): Promise<void>;

  /** 埋点（本地开发打印到 console） */
  track(event: string, params?: Record<string, unknown>): void;

  /** 震动反馈 */
  vibrate(ms?: number): void;

  /** 前后台切换（暂停 / 恢复计时与音频） */
  onPause(cb: () => void): void;
  onResume(cb: () => void): void;
}
