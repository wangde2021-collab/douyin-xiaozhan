# 抖音小站互动小游戏合集 (`douyin-xiaozhan`)

面向抖音小站（9:16 竖屏、H5 即点即玩）的轻量小游戏集合，统一采用 `Vite + TypeScript + Phaser` 技术栈。

## 目录结构

| 目录 | 说明 |
|---|---|
| `xiaozhan-template/` | 标准化竖屏 H5 游戏模板（含平台适配层、打包检查与封面脚本） |
| `1-青蛙过河/` | 英语单词单步限时过河闯关游戏（中学 → 四六级 → 考研 → 雅思） |
| `2-打地鼠/` | 英文单词极速打地鼠（Canvas 2D + Tailwind + GSAP，含 809 关全词库与木槌击打动效） |
| `xingya-academy/` | 星芽学堂：12 款多学科教育小游戏（首页 + 12 个独立游戏页，纯静态 H5，手机竖屏） |

## 本地开发与打包

进入具体游戏目录后执行：

```bash
npm install
npm run dev       # 本地预览 (:5173)
npm run package   # 类型检查 + 体积/外链校验 + 生成 release/*.zip
```
