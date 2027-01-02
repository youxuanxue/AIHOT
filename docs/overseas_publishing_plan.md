# AIHOT 海外五平台宣发方案（Overseas Publishing Plan）

> **SSOT 声明**：本方案严格对齐 `copublisher` `ops-ui/matrix_routing.json` **`v3.2`**（项目标识 `aihot`，别名 `ai-hot`、`ai_hot`）。执行任何打包或投递前，先通过 `copublisher routing --project aihot --json` 或 `modules/editorial/backend/handoff.ts` 的 `fetchCopublisherMatrixRouting({ project: "aihot" })` 校验当期路由与禁发清单。

---

## 1. 项目定位与海外内容母题

`AIHOT` 是具备「三级信源分级 + 双次独立评分 + 48 小时多源事件聚簇 + 日报/周报/月报」能力的 AI 行业热点引擎。面向海外分发时，不简单搬运中文摘要，而是把站内高热度聚簇事件转化为**快、准、有实证拆解**的三类核心母题：

1. **Breaking AI Model Teardowns（前沿模型快拆）**：新模型/多模态/推理模型发布后 1–24 小时内，提炼真实 Benchmark 增量、Token 成本/延迟变化、API 迁移影响与一手实测对比。
2. **AI Security & Supply-Chain Teardowns（AI 安全与 Agent 漏洞拆解）**：Prompt Injection、MCP/Skill 投毒、开源权重/依赖链漏洞、企业数据泄露事件的攻击路径还原与防御检查清单。
3. **AI Tool & Open-Source Repo Teardowns（AI 工具与开源框架拆解）**：围绕当天多源热议的 Agent 框架、IDE 插件、本地推理与评测工具，给出「架构亮点 + 3 分钟上手路径 + 与现有主流方案的边界对比」。

- **版权与信源红线**：遵守 `site_fulltext` 默认关闭原则——只基于一手公开文档、官方博客、arXiv/GitHub 与多源事实交叉提炼**原创拆解**，并标注一手原文链接；严禁搬运他方全文或未授权媒体视频片段。

---

## 2. 路由矩阵与平台契约（`matrix_routing.json v3.2`）

所有海外渠道在 `aihot` 项目下统一归属 **`p2`** 梯队，共享品牌主体 `懿起智能`（X 显示名 `懿起智能 | YiQi AI`）：

| 平台 | `copublisher` platform | 目标账号 | 支持 `media_types` | 投递路由（`unified_accounts`） | 互动/评论约束 |
|---|---|---|---|---|---|
| **YouTube** | `youtube` | `懿起智能` | `short_video` | `official_api`（`youtube_video`） | `interact_enabled=True`，允许置顶官方信源链接 |
| **Instagram** | `instagram` | `懿起智能` | `image_post`, `short_video` | `web_playwright`（`instagram_post`） | `interact_enabled=True`，引导 Save / Share |
| **TikTok** | `tiktok` | `懿起智能` | `short_video` | `web_playwright`（`tiktok_video`） | `interact_enabled=True`，引导搜索关键词与收藏 |
| **X (Twitter)** | `twitter` | `懿起智能 \| YiQi AI` | `micro_post`, `image_post` | `web_playwright`（`twitter_post`） | **代码强约束 `allow_comment=False`**（`light_no_comment_platforms`），纯快讯/Thread 播报，不写评论互动 CTA、不触发自动回评 |
| **Telegram** | `telegram` | `懿起智能` | `micro_post` | `official_api`（`telegram_channel`） | **代码强约束 `allow_comment=False`**（`light_no_comment_platforms`），纯频道雷达快讯，不写评论引导 |

- **禁发边界**：
  - `bilibili`：仅分配给 `mia`，严禁生成 B 站物料。
  - `douyin`：抖音 `懿起好物剧` 聚焦 `ads` 与 `china` 短剧带货，不混发纯 AI 热点资讯。
- **事实与反套话门禁**：所有海外稿件须通过 `modules/editorial/backend/quality.ts` 的 `checkDeterministicDraftGates`（及 `copublisher deai`）核验——严禁把原文未提及的公司、版本号或 Benchmark 数字写入标题或图卡。

---

## 3. 分平台人群画像与爆款机制

### 3.1 YouTube（`懿起智能` — Shorts / 60s 热点快拆）
- **头部人群（Core）**：全球 AI Engineers、ML Developers、Tech Founders、Security Engineers（追求高信息密度、拒绝标题党水时长）。
- **增长人群（Growth）**：关注 AI 行业趋势的产品经理、投资分析与科技爱好者。
- **爆款机制**：
  - **30s Social-Search Hook**：前 3 秒直接抛核心变化数据或漏洞影响面（*"New open-weight model just cut reasoning cost by 60% — here's the real benchmark catch"*），同步出现清晰对比图表。
  - **结构**：`0–3s 关键数据/事件钩子` → `3–20s 官方数据/代码/攻击链拆解` → `20–45s 开发者行动建议（Upgrade / Patch / Skip）`。
  - **搜索友好**：标题精确包含模型名、CVE/漏洞名或工具名（如 `DeepSeek`, `Claude`, `MCP Security`, `Open-Source Agent`），挂双语 `.srt` 字幕。

### 3.2 Instagram（`懿起智能` — Carousel 信息图卡 + Reels）
- **头部人群（Core）**：海外科技从业者、设计师、创业者（偏好一图看懂新模型对比、安全架构图与工具清单）。
- **增长人群（Growth）**：泛 AI 工具玩家与职场提效受众。
- **爆款机制**：
  - **Carousel 滑动结构（6–8 页，4:5 竖版 `1080×1350`）**：
    - Slide 1（封面钩子）：事件主角 + 一句话结论（大字高对比，不堆砌段落）。
    - Slide 2（发生了什么）：1 张时间线或架构变更图。
    - Slides 3–5（核心拆解）：Benchmark 实测表 / 安全攻击路径 3 步图 / 工具优缺点矩阵。
    - Slide 6（谁受影响 & 怎么应对）：明确区分「立刻升级 / 观察 / 避坑」。
    - Slide 7（收口 CTA）：**Save this cheat sheet** / **Share with your dev team**。
  - **Reels（`short_video`）**：复用 YouTube Shorts 9:16 竖屏成片，确保字幕在安全区内且无第三方水印。

### 3.3 TikTok（`懿起智能` — 30–45s 热点速递与实测）
- **头部人群（Core）**：通过 TikTok Search 追 AI 新工具、新模型实测的年轻开发者与科技尝鲜人群（18–34 岁）。
- **增长人群（Growth）**：关注 AI 安全趣闻与爆款工具 Demo 的泛科技观众。
- **爆款机制**：
  - **30s Social-Search Hook**：顶部固定搜索型关键词横幅（如 `New AI Tool Breakdown` / `AI Security Alert`），前 2 秒直接切入真实对比画面或终端实测结果。
  - **极简结论**：只讲 1 个最炸裂的变化点 + 1 个真实演示 + 1 句是否值得切换的判断，避免长篇背景科普。

### 3.4 X / Twitter（`懿起智能 | YiQi AI` — 突发雷达 + Thread 拆解）
- **头部人群（Core）**：AI 研究员、开源维护者、硅谷与全球 Tech Twitter 核心信息节点。
- **增长人群（Growth）**：关注一手 AI 资讯与安全预警的跨境开发者。
- **爆款机制**：
  - **双轨格式**：
    - **快讯单帖（`image_post`）**：Tier-1 事件（大厂模型发布/高危 CVE）在聚簇确认后 1–2 小时内发「1 句结论 + 3 条核心事实 + 1 张数据对比图 + 一手原文链」。
    - **深度 Thread（`micro_post`）**：4–6 条推文拆解技术细节、复现条件与行业影响。
  - **强约束**：`allow_comment=False`（代码强约束），禁止写「评论区讨论」「Reply with your take」等互动引导，保持高信噪比情报流定位。

### 3.5 Telegram（`懿起智能` — 频道情报快报）
- **头部人群（Core）**：订阅 `懿起智能` 的高频 AI 资讯消费者、工程师与量化/投研/安全从业者。
- **增长人群（Growth）**：通过群组转发获取每日 AI 精选的泛技术读者。
- **爆款机制**：
  - **标准化情报卡片（`micro_post`）**：
    1. 事件等级标签：`[Model]` / `[Security]` / `[Tool]` + 英文标题
    2. `Signal`：2 句答案先行的核心结论（复用 AIHOT 摘要标准）
    3. `Key Specs / Impact`：3 条量化事实（参数、价格、影响范围、修复版本）
    4. `Primary Source`：一手官方公告 / 论文 / GitHub 链接
  - **强约束**：`allow_comment=False`（代码强约束），纯频道单向推送，不设评论互动引导。

---

## 4. 最佳发布时段（UTC+8 对应欧美/全球流量峰谷）

AIHOT 具备每日 08:00 日报与实时事件聚簇两条节奏，海外发布统一对齐三个 UTC+8 黄金档位（Tier-1 突发模型/高危安全事件可在确认后启动 X/Telegram 快速通道）：

| UTC+8 档位 | 对应欧美/全球时段 | 优先投放平台 | 适配内容形态 |
|---|---|---|---|
| **`20:30`** | US East 08:30 / Europe 13:30 | **X**、**Telegram**、**YouTube Shorts** | 欧美早间科技新闻高峰：X 当日头号热点 Thread/图卡、Telegram 情报播报、YouTube 30s 模型/工具快拆 |
| **`21:30`** | US East 09:30 / US West 06:30 / Europe 14:30 | **Instagram**、**YouTube** | 深度消化窗口：Instagram 6–8 页对比图卡 Carousel、YouTube 安全/工具拆解 |
| **`09:00`** | US East 21:00（前日）/ US West 18:00（前日）/ APAC 09:00 | **TikTok**、**Telegram**（晨报对齐 AIHOT 08:00 日报）、**X**（美西晚间波次） | AIHOT 08:00 日报出刊后 1 小时内完成海外晨报投递，叠加美西晚间 TikTok 30s 工具实测 |

---

## 5. 双语文案与事实校验规范（Bilingual Caption Rules）

1. **英文优先（EN-First），精准术语不丢真**：
   - **YouTube / TikTok / Instagram**：全英文检索标题与主 Caption，保留官方模型名、版本号、CVE 编号与论文简称；视频配备英/双语 `.srt` 字幕。
   - **X (`懿起智能 | YiQi AI`)**：英文主帖面向全球 AI 圈传播，必要时在结尾附一句极简中文定位摘要。
   - **Telegram (`懿起智能`)**：采用「英文标题 + 中英精炼要点」，兼顾海外订阅者与国内 AIHOT 读者。
2. **标签纪律（Hashtags）**：每平台 **3–5 个精准实体标签**（如 `#LLM #AISecurity #OpenSourceAI #AIAgents` + 具体模型/工具名），拒绝无关热词蹭流。
3. **事实锁死与清洗**：
   - 所有数字、基准分数、CVE 编号必须可回溯至 AIHOT 入库的一手信源。
   - 交接给 `copublisher` 的 Markdown 必须是干净的标准 CommonMark，剔除任何内部编辑注记、评分过程草稿或临时排期字段。

---

## 6. `copublisher bundle` 目录契约与执行命令

按 `copublisher` `distribution_bundler.py` 的 `PLATFORM_DIR_MAP` 契约，每个海外宣发批次使用以下标准目录结构（`YouTube/`、`Instagram/`、`TikTok/`、`X/`、`Telegram/`）：

```text
<release-batch>/
├── content/                         # 传给 --content-dir
│   ├── YouTube/
│   │   └── post.md                  # # 英文检索标题 + 拆解简介与一手信源链接（前 500 字入 description）
│   ├── Instagram/
│   │   ├── post.md                  # # 标题 + 英文 Caption + ![s1](./slide-01.png) ...
│   │   ├── slide-01.png             # 4:5 对比/架构图卡（发 Reels 时省略图片，由 video/Instagram 提供 mp4）
│   │   └── slide-02.png
│   ├── TikTok/
│   │   └── post.md                  # # 标题 + 30s 检索型 Caption + 3-5 Hashtags
│   ├── X/
│   │   ├── post.md                  # # 标题 + 快讯/Thread 正文（无评论 CTA）+ ![chart](./chart.png)
│   │   └── chart.png                # Benchmark / 攻击链 / 架构对比图
│   └── Telegram/
│       └── post.md                  # # 标题 + 标准化情报播报正文（无评论 CTA）
└── video/                           # 传给 --video-dir（视频类平台必需）
    ├── YouTube/
    │   ├── teardown.mp4             # 9:16 竖屏 Shorts（或 16:9 横屏）
    │   ├── cover.png                # 可选封面
    │   └── subtitles.srt            # 可选字幕
    ├── TikTok/
    │   ├── teardown.mp4             # 9:16 竖屏、无水印
    │   ├── cover.png
    │   └── subtitles.srt
    └── Instagram/                   # 仅当 Instagram 发 Reels 时提供
        ├── reel.mp4
        └── cover.png
```

### 标准执行命令

```bash
# 1. 校验 aihot 矩阵路由与禁发清单（SSOT）
copublisher routing --project aihot --json

# 2. 投递前体检海外账号登录态与 API 凭证
copublisher preflight --project aihot --json

# 3. 先干跑生成 distribution.json，核对 5 平台目标、禁发过滤与素材路径
copublisher bundle --project aihot \
  --content-dir <release-batch>/content \
  --video-dir <release-batch>/video

# 4. 确认无误后执行投递（大视频自动串行，twitter/telegram 自动强约束 allow_comment=False）
copublisher bundle --project aihot \
  --content-dir <release-batch>/content \
  --video-dir <release-batch>/video \
  --run --route auto
```
