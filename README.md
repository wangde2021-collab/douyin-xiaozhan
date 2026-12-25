# 抖音小站互动小游戏合集 (`douyin-xiaozhan`)

面向抖音小站（9:16 竖屏、即点即玩、离线沙盒）的纯 Canvas 2D 双场景英语学习小游戏集合。

## 目录结构

| 目录 | 说明 |
|---|---|
| `1-青蛙过河/` | 抖音小站标准纯 Canvas 2D 双场景青蛙过河（Feed+详情页、809 关 8,073 词、首步不限时、44.1 kHz MP3） |
| `2-打地鼠/` | 抖音小站标准纯 Canvas 2D 双场景打地鼠（Feed+详情页、809 关 8,073 词、44.1 kHz 离线 MP3、内置 TTF 字体） |
| `抖音小站开发文档/` | 官方规范、作品评估与修改建议文档 |
| `releases/` | 成品发布 ZIP 包与 `900×1600` 竖版封面 |

## 本地预览与合规检验

进入具体游戏目录后执行：

```bash
python3 -m http.server 4176 --bind 0.0.0.0
python3 ~/.agents/skills/douyin-interact-bridge-skill/scripts/check-canvas2d.py .
```
