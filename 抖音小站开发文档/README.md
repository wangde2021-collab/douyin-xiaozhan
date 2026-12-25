# 抖音小站开发文档

整理日期：2026-12-25。账号「韭菜__盒子」小站创作权限已开通（2026-12-24 实查发布页可上传），无需再申请。

## 官方入口（全部一手）

1. CLI 安装指南（面向 AI Agent，照着执行即可）：https://creator.douyin.com/doubridge/interact_bridge_cli/install.md
2. 一键安装（自动装齐 CLI + 官方 Skill `douyin-interact-bridge-skill`）：
   - macOS/Linux：`curl -fsSL https://creator.douyin.com/doubridge/interact_bridge_cli/install.sh | bash`
   - Windows PowerShell：`irm https://creator.douyin.com/doubridge/interact_bridge_cli/install.ps1 | iex`
3. 创作手册（飞书）：https://bytedance.larkoffice.com/wiki/P0Xpw9opjiWSTGkRJAwcQGHhneo
4. 投稿门户：https://creator.douyin.com/doubridge （发布页 /doubridge/portal）
5. 体验资格问卷（auth 返回 40380 时填）：https://wj.toutiao.com/q/v2/7714997696545046591/tq44Q4V1/414b/#/
6. 首期 DOU+ 扶持问卷（2026-12-30 截止，发布后填抖音号）：https://wj.toutiao.com/q/v2/7718242494895423514/E4D2M689/1d90/#/

## 硬规范

- 正式版所有 CLI 命令不要加 `--lane` 参数，加了报错（退出码 2）
- 包体 ZIP < 50 MiB，解压 ≤256 MiB，文件数 ≤10000；标题 1–30 字；封面 9:16（900×1600）；话题 ≤5 个，带 #抖音小站
- 离线沙盒：零外部请求，素材全内置；不挂收款码、不塞微信号、无按播放分成
- 用官方 SDK 读安全区，避开抖音右侧按钮和底部标题区；详情页右侧留 44pt
- 首屏纯单击：推荐流里滑动切视频、双击点赞、长按菜单，开场无菜单、能点的直接摆画面上
- **每个作品只能投稿一次，过审后不能覆盖更新**，提交前必须测完：静音可懂、成绩带入详情页、切后台不丢进度、断网不缺图
- 云存档单份 500KB，需要存进度先读档
- 支持 Canvas/Three.js/Godot/Cocos/Laya 产物转码；手册点名支持的 Agent：Codex、Claude Code、豆包工作、TRAE、DeepSeek Harness、Workbuddy、Antigravity
- 手机查看需抖音 ≥41.6.0

## 本目录文件

- `README.md`：本文件，入口与硬规范
- `游戏评估与修改意见.md`：打地鼠、青蛙过河、星芽学堂的测试结论与修改意见
- `连连看考公版设计方案.md`：连连看重新设计方案（考公为主、英语数学为辅）
