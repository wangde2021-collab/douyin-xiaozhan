# 青蛙过河｜词汇与成语闯关

面向抖音小站的 9:16 竖屏 H5 闯关游戏，使用 Phaser、TypeScript 与 Vite。玩家根据题面选择荷叶或木筏，帮助青蛙过河；各学习路线独立保存进度。

## 游戏内容

- **考研英语**：4,356 词，先学 2,500 基础词，再进入 1,856 必考词；按课程顺序推进，每关最多 10 词。
- **雅思词汇真经**：3,627 词，按原课程与课次顺序推进，每关最多 10 词。
- **成语星河**：从 Wiktionary「Chinese chengyu」分类的 12,760 个词形中筛出 12,588 条汉字词形进入游戏，其中 12,258 条为四字词形。采用“成语补字”玩法，每关最多 10 条；按汉字数、同长度词形中的字符频率排序，分为入门、进阶、挑战。该分类清单不代表权威穷尽所有中文成语，也不含释义或拼音。
- 另保留中学与四六级体验路线。路线难度增加时，关卡限时与水流节奏逐步变化；可从路线页继续进度或选择段位开始。

游戏词库随包离线使用。成语清单来源、筛选、署名、许可与排序方法见 [`data/IDIOM-SOURCES.md`](data/IDIOM-SOURCES.md)。

## 开发与检查

| 命令 | 作用 |
|---|---|
| `npm run dev` | 本地开发服务器（:5173） |
| `npm run typecheck` | TypeScript 类型检查 |
| `npm run build` | 类型检查并构建到 `dist/` |
| `npm run build:single` | 构建单文件预览版本到 `dist-single/` |
| `npm run check` | 检查发布入口、体积、外部请求和根路径引用 |
| `npm run package` | 构建、检查并生成 `release/*.zip` |
| `python3 scripts/build_vocab.py` | 从仓库已有考研、雅思 JSON 重建紧凑运行时词库 |
| `python3 scripts/build_idioms.py` | 从 `data/idioms-wiktionary.json` 重建成语补字词库 |

设计分辨率为 720×1280（9:16），游戏运行时不请求外部词库接口。平台适配集中在 `src/platform`；WebAudio 音效由 `src/audio.ts` 合成。

## 抖音小站发布

官方手册：<https://bytedance.larkoffice.com/wiki/P0Xpw9opjiWSTGkRJAwcQGHhneo>

- 发布前按官方 CLI 附带的 `douyin-interact-bridge-skill/SKILL.md` 执行打包、校验、预览、上传与投稿。
- 投稿时在“设置话题”添加 `#抖音小站`；标题 1–30 字；封面使用 9:16（900×1600）。
- 项目模板记录的首期活动时间为 2026-12-15 至 12-30；发布前请核对活动是否仍有效。
