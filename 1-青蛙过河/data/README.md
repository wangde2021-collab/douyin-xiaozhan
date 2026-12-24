# 词库数据

游戏随包提供离线词库。英语按现有课程结构分关；成语词形清单按字数和同长度字符频率作启发式排序。来源、署名、许可和清单范围见 [`IDIOM-SOURCES.md`](IDIOM-SOURCES.md)。

- `kaoyan-words.json`：4,356 词，包含 2,500 基础词与 1,856 必考词（218 课）。运行时先排基础词，再排必考词；保留仓库原有单词、释义、音标、课次与类别字段。
- `ielts-words.json`：3,627 词（182 课），按原课程课次与条目顺序进入关卡；保留仓库原有音标、词性、释义、记忆提示和例句等字段。
- `idioms-wiktionary.json`：12,760 条 Wiktionary「Chinese chengyu」分类词形记录，逐条保留词形、汉字数、页面 ID 和来源 URL；其中 172 条含非汉字字符，在游戏词库生成时过滤。
- `../src/data/idioms-full.json`：离线运行时成语词库共 12,588 条，全部为汉字词形，其中 12,258 条为四字词形；每行是 `[词形, 汉字数, 来源页面ID, 启发式段位]`。不含释义、拼音、例句、典故或来源难度标签。

重建英语紧凑词库：`python3 scripts/build_vocab.py`。重建成语运行时词库：`python3 scripts/build_idioms.py`，从仓库内的 `idioms-wiktionary.json` 生成，无需联网。正常运行和 `npm run build` 使用仓库中的本地词库。
