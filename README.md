# 抖音小站互动小游戏合集 (`douyin-xiaozhan`)

面向抖音小站（9:16 竖屏、H5 即点即玩）的轻量小游戏集合，统一采用 `Vite + TypeScript + Phaser` 技术栈。

## 目录结构

| 目录 | 说明 |
|---|---|
| `xiaozhan-template/` | 标准化竖屏 H5 游戏模板（含平台适配层、打包检查与封面脚本） |
| `1-青蛙过河/` | 抖音小站标准纯 Canvas 2D 双场景青蛙过河（Feed+详情页、809 关 8,073 词、首步不限时、44.1 kHz MP3） |
| `2-打地鼠/` | 抖音小站标准纯 Canvas 2D 双场景打地鼠（Feed+详情页、8,073 词、44.1 kHz 离线 MP3、内置 TTF 字体） |
| `xingya-academy/` | 星芽学堂：12 款多学科教育小游戏（首页 + 12 个独立游戏页，纯静态 H5，手机竖屏） |

## 本地开发与打包

进入具体游戏目录后执行：

```bash
npm install
npm run dev       # 本地预览 (:5173)
npm run package   # 类型检查 + 体积/外链校验 + 生成 release/*.zip
```
