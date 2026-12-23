# 抖音小站 H5 模板（Vite + TypeScript + Phaser）

环境模板，不含游戏逻辑。`src/scenes/DemoScene.ts` 只用于自检，做游戏时替换。

## 命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | 本地开发服务器（:5173） |
| `npm run build` | 类型检查 + 构建到 `dist/`（相对路径，可直接打 ZIP） |
| `npm run build:single` | 构建单文件 `dist-single/index.html`，用于聊天内预览 |
| `npm run check` | 发布前检查：入口、体积（<50MB / 10MB 预算）、外部请求、根路径引用 |
| `npm run package` | build + check + 打包 `release/*.zip`（index.html 在 ZIP 根目录） |
| `python3 scripts/make_cover.py in.png` | 任意图片裁成 900×1600 封面 → `assets/cover/cover.jpg` |

## 约定

- 设计分辨率 720×1280（9:16），`Phaser.Scale.FIT` 等比缩放，安全区用 `env(safe-area-inset-*)`。
- 资源全部随包，不请求外部 CDN / 接口。
- 平台能力只通过 `src/platform` 调用：`WebPlatform` 为标准 H5 实现；小站 SDK 确认后在 `src/platform/index.ts` 切换，不改游戏代码。
- 音效用 `src/audio.ts`（WebAudio 合成，首次触摸解锁）。
- 文字对象调用 `.setResolution(devicePixelRatio)` 保证高清屏清晰。

## 发布（官方 CLI：douyin-interact-bridge-cli）

官方手册：https://bytedance.larkoffice.com/wiki/P0Xpw9opjiWSTGkRJAwcQGHhneo

- 支持的 H5 产物：Canvas / three.js（Phaser 渲染到 Canvas）。
- 打包、校验、预览、上传、投稿均按 CLI 附带的 `douyin-interact-bridge-skill/SKILL.md` 执行。
- 发布时在「设置话题」添加 `#抖音小站`；标题 1–30 字；封面 9:16（900×1600）。
- 首期活动 2026-12-15 至 12-30；首次投稿后填写扶持问卷。
