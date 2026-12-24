# 成语词形数据来源、许可与排序

## 数据范围

仓库快照 `idioms-wiktionary.json` 含 **12,760 个**来自 [Wiktionary Chinese chengyu 分类](https://en.wiktionary.org/wiki/Category:Chinese_chengyu) 的词形，每条记录都保留词形、汉字数、页面 ID 和来源 URL，并包含有独立页面的简繁异体。生成脚本过滤 172 条含非汉字字符的标题后，游戏使用 **12,588 条汉字词形**，其中 **12,258 条为四字词形**。这是对该公开分类的一次整理，不代表权威穷尽所有中文成语。

该分类的成员尚未逐条进行教学审核；抽查发现其中包括“降薪”等普通词语，可能不符合使用者对成语的通常理解。

源清单不含释义、拼音、例句、典故或教学难度。游戏采用“成语补字”玩法；可选位置仅限汉字，中文标点不作为答案或干扰项。

## 许可与署名

Wiktionary 条目采用 CC BY-SA 4.0 和 GFDL 双重授权。本项目依照 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 发布该衍生词形清单，并遵守署名、标明修改、相同方式共享及不增加下游限制等要求。游戏菜单提供来源分类与许可证链接；`idioms-wiktionary.json` 中每条记录都保留对应页面链接。

署名与修改说明：

> 成语词形来源：Wiktionary contributors，[Category: Chinese chengyu](https://en.wiktionary.org/wiki/Category:Chinese_chengyu)。词条清单由 Cue 从分类成员中筛选；生成游戏词库时排除含非汉字字符的标题，并按汉字数、词库内字符频率排序。该整理版按 CC BY-SA 4.0 共享。每条词形的来源页链接见 `idioms-wiktionary.json`。

- [CC BY-SA 4.0 法律文本](https://creativecommons.org/licenses/by-sa/4.0/legalcode)
- [Wiktionary 版权说明](https://en.wiktionary.org/wiki/Wiktionary:Copyrights)
- [来源分类页](https://en.wiktionary.org/wiki/Category:Chinese_chengyu)

## 由浅入深的排序

本项目生成脚本 `scripts/build_idioms.py` 先按汉字数升序排列，再以词库中字符出现频率作为同长度词条的启发式排序线索，最后将词条均分为“入门 / 进阶 / 挑战”三段。字符频率和长度只是可复现的排列线索，并非官方年级、词频或教学难度分级。

## 重建离线游戏词库

在项目目录运行 `python3 scripts/build_idioms.py`，脚本从仓库本地 `data/idioms-wiktionary.json` 重建 `src/data/idioms-full.json`。构建与游戏运行无需向外部服务请求词库数据。
