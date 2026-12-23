/** 设计分辨率：竖屏 9:16，Phaser 按 FIT 等比缩放 */
export const DESIGN_WIDTH = 720;
export const DESIGN_HEIGHT = 1280;

/** 抖音信息流安全区：避开顶部状态栏、右侧互动按钮(x>605)和底部文案区(y>1130) */
export const SAFE = {
  left: 34,
  right: 674,
  top: 76,
  bottom: 1126,
  get width() {
    return this.right - this.left;
  },
  get centerX() {
    return (this.left + this.right) / 2;
  },
} as const;

export const MAX_HEARTS = 3;

/** 发布约束（来自公开信息，权限开通后以后台文档为准） */
export const PUBLISH_RULES = {
  zipMaxBytes: 50 * 1024 * 1024,
  zipBudgetBytes: 10 * 1024 * 1024,
  titleMinLen: 1,
  titleMaxLen: 30,
  cover: { width: 900, height: 1600 },
  topic: '#抖音小站',
} as const;
