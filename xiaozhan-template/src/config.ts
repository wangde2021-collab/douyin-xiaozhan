/** 设计分辨率：竖屏 9:16，Phaser 按 FIT 等比缩放 */
export const DESIGN_WIDTH = 720;
export const DESIGN_HEIGHT = 1280;

/** 发布约束（来自公开信息，权限开通后以后台文档为准） */
export const PUBLISH_RULES = {
  zipMaxBytes: 50 * 1024 * 1024, // 上传 ZIP < 50MB
  zipBudgetBytes: 10 * 1024 * 1024, // 自定预算：越小加载越快
  titleMinLen: 1,
  titleMaxLen: 30,
  cover: { width: 900, height: 1600 }, // 9:16
  topic: '#抖音小站',
} as const;
