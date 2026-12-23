import type { Platform } from './types';
import { WebPlatform } from './web';

/**
 * 平台选择的唯一入口。
 * TODO(小站权限开通后)：根据官方文档实现 DouyinXiaozhanPlatform，
 * 并在检测到小站容器时返回它；其余情况继续用 WebPlatform。
 */
function createPlatform(): Platform {
  return new WebPlatform();
}

export const platform: Platform = createPlatform();
export type { Platform, ShareResult } from './types';
