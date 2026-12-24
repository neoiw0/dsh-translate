# DSH-Translate

**为 DeepSeek Harness 提供显示层翻译的分叉增强版。**
读懂思考、跟上任务、看清回答；原文完整保留，译文**不进入模型上下文**。

这是 [dsh-think-translate](https://github.com/UncleK/dsh-think-translate)（作者 UncleK，MIT 许可）的分叉版本，
由 [neoiw0](https://github.com/neoiw0) 维护。基础能力、架构与绝大多数代码来自上游，本项目在其上加了三项增强。

- npm：`@neoiw/dsh-translate`
- 版本：`2.0.0`（基于上游 `1.2.28`）
- 许可：MIT（见 [LICENSE](LICENSE)，同时保留原作者版权声明）

> 上游的 9 份原始 README（含各语言版本）完整保留在 [`docs/upstream/`](docs/upstream/)，
> 便于对照上游功能与历史说明。

---

## 安装

```bash
# 方式一：npm（推荐）
dsh plugin --profile web add @neoiw/dsh-translate
# 然后重启 web

# 方式二：GitHub
dsh plugin --profile web add github:neoiw0/dsh-translate
```

装完**必须重启** `dsh web` / DSH 桌面版：客户端插件图每个进程只在启动时组合一次，只刷新页面有时不够。

### 从上游版本迁移过来

本项目会**自动迁移**旧设置：首次启动时把 `dsh-think-translate:*` 下的目标语言、各项开关复制到新键
`@neoiw/dsh-translate:*`，旧键保留不删（方便回滚）。**翻译缓存不迁移** —— 上游 1.2.28 已把缓存格式升到 v6，
旧缓存本来就会作废，重翻一次即可。

因为两边都用同一个 host 路由前缀 `/_xlate/*`，**两个插件不能同时安装**。换过来之前请先卸掉上游那个。

---

## 这个分叉比上游多了什么

### 1. 九个免密钥免费翻译源（host 半边）

上游默认依赖 Google gtx 与 Bing `ttranslatev3`，而这两个网页接口在不少网络下已经返回 **403 或直接超时**。
本分叉内置九个**不需要 API key**的提供方，各自可在设置页单独开关、拖动排序、单独测试：

`microsoft` · `alibaba` · `iciba` · `volcengine` · `youdao` · `yandex` · `bilibili` · `mymemory` · `lingvanex`

默认链是**免费源优先**：

```
microsoft → alibaba → iciba → volcengine → youdao → yandex → bilibili → mymemory → lingvanex → google → bing → openai
```

Google / Bing / OpenAI 仍然保留为可开关项，但**默认关闭**：一条能用的默认链不应依赖随时可能 403 的接口。

> ⚠️ 这九个都是供应商的**匿名网页接口**，不是有 SLA 的公开 API，可能限流、改协议或下线。
> 全部请求走本机系统代理感知的原生传输（与上游同一套 `transport.js`）。
> 敏感内容请改用本地 Ollama，或关掉对应提供方。

### 2. 翻译命令说明（client 半边）

DSH 会把 shell 工具的 `description` 参数显示成命令行摘要。本分叉把这句说明翻成目标语言：

- 只处理对话主视图里的 `bash` / `pwsh` / `ops_bash` 摘要，**其他工具摘要不碰**；
- 译文直接显示在摘要位置，**原文放进悬停 `title`**；展开后的原始命令与参数 JSON 保持原文；
- 视口懒翻译：滚入视口才发请求，滚回来直接读缓存；
- 有独立开关「翻译命令说明」（默认开启），与「翻译思考链」互不影响；
- 只有真正带 `description` 的调用才翻：没有 `description` 时摘要显示的是原始命令，会被识别并跳过，
  **不会把命令当说明发出去**；
- 失败、已经是目标语言、内容像代码时**保持原文**，不弹错误。

### 3. 思考链折叠时只翻第一句

上游折叠态直接显示**原文**的第一行。本分叉额外做一层：折叠时只翻译**第一句**并显示译文。

- 首句不足 10 个词时，按整句向后补到 10 词左右，**绝不从句子中间切断**，也**不截断长首句**；
- 展开后才翻译全文；
- 这样历史消息里的每一条思考行只为「看得见的那一句话」付一次翻译请求，而不是整段。

---

## 其余能力（均来自上游 1.2.28）

- **9 种目标语言**：中文 / English / 日本語 / 한국어 / Español / Français / Deutsch / Русский / Português
- **零上下文成本**：纯显示层，模型看到的仍是原文
- **本地 Ollama**：免费、无限、不出本机；首次选择会自动下载模型并显示进度
- **自定义提供方**：任意 OpenAI 兼容端点，或原生 Anthropic Messages API
- **继承 DSH 已配置的提供方**：自动发现 `settings.yaml` 里的只读条目，密钥运行时从凭据解析，绝不写进插件配置
- **术语表**：内置 AI/编程术语 + 自定义 `source => target` 对照
- **代码安全**：文件路径、命令、URL、正则、纯代码行不翻
- **段落与句子感知切分**：长思考链按空行切段，再按句分批
- **韧性**：退避重试、按行测试按钮、失败结果不缓存
- **翻译时机三档**：全部预翻译 / 懒加载 / 仅展开时翻译

---

## 与上游的关系

| | 上游 `dsh-think-translate` | 本项目 `@neoiw/dsh-translate` |
|---|---|---|
| 维护者 | UncleK | neoiw0 |
| 当前基于 | 1.2.28 | 1.2.28 |
| 免费翻译源 | 无（依赖 Google/Bing） | **9 个免密钥源** |
| 命令说明翻译 | 无 | **有** |
| 折叠态思考摘要 | 原文第一行 | **首句译文** |
| 许可 | MIT | MIT（保留原署名） |

`docs/` 下的发布说明与维护笔记描述的是上游行为；与上文三个差异冲突处，以本 README 为准。

---

## 开发与测试

```bash
npm ci --ignore-scripts
npm test        # node --test：802 个用例
```

测试只依赖 Node 内置模块与仓库内 `lib/`，HTTP 用例走本地回环，不需要外网。

---

## 许可与署名

MIT。原始版权归 **UncleK and dsh-think-translate contributors**；分叉部分的版权归 **neoiw0 and DSH-Translate contributors**。
两者都写在 [LICENSE](LICENSE) 里。按 MIT 要求，再分发时请保留这两段版权声明与许可全文。
