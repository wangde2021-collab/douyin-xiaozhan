export const MAX_HEARTS = 3;
export const ROUND_TIME_SEC = 45;

export const PUBLISH_RULES = {
  zipMaxBytes: 50 * 1024 * 1024,
  zipBudgetBytes: 10 * 1024 * 1024,
  titleMinLen: 1,
  titleMaxLen: 30,
  cover: { width: 900, height: 1600 },
  topic: '#抖音小站',
} as const;
