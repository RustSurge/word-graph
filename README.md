# 英语单词知识图谱 (Word Knowledge Graph)

前端基于 **Bun + Vite + React 19 + TypeScript + Tailwind CSS v4** 构建（兼容桌面与移动端），使用 **Cytoscape.js**（`fcose` 聚类布局 + 离线预计算坐标）渲染交互式词汇图谱，并配套 **语境短文精读**、**全系列跨词库搜索**、**全局生词本（闪卡 / 词义四选一 / 听音拼写 / 掌握度看板）**，以及 **Cloudflare Pages + Hono + D1** 云端账号与跨词库学习进度同步。

## 词库矩阵（19 套词库 · 共 9,496 词条）

> 保留原有 **9 套经典分级/考试词库（5,815 词）** 不动，并新增 **10 册情景剧双季词库（3,681 独立词，零重叠，完整覆盖 Oxford A1–B2）**。

| 系列 | 分辑 | 词数 | 主题分组 | 语境短文句数 |
| --- | --- | --- | --- | --- |
| CET4 · 英语四级 | 基础 01 | 351 | 10 组 | 56 句 |
| CET4 · 英语四级 | 基础 02 | 507 | 12 组 | 80 句 |
| Oxford · CEFR 分级 | A1 入门词汇 | 900 | 14 组 | 132 句 |
| Oxford · CEFR 分级 | A2 基础词汇 | 793 | 13 组 | 120 句 |
| Oxford · CEFR 分级 | B1 中级词汇 | 690 | 12 组 | 110 句 |
| Oxford · CEFR 分级 | B2·上 中高级词汇 | 652 | 12 组 | 99 句 |
| Oxford · CEFR 分级 | B2·下 中高级词汇 | 646 | 12 组 | 99 句 |
| Oxford · CEFR 分级 | C1·上 高级词汇 | 643 | 12 组 | 99 句 |
| Oxford · CEFR 分级 | C1·下 高级词汇 | 633 | 12 组 | 99 句 |
| 情景剧 A 阶 · 生活通关 | A-01 初来乍到 · 开口破冰 | 319 | 8 组 | 100 句 |
| 情景剧 A 阶 · 生活通关 | A-02 烟火人间 · 三餐起居 | 329 | 8 组 | 100 句 |
| 情景剧 A 阶 · 生活通关 | A-03 出门闯荡 · 穿搭出行 | 320 | 8 组 | 100 句 |
| 情景剧 A 阶 · 生活通关 | A-04 成长日常 · 校园打工 | 365 | 8 组 | 108 句 |
| 情景剧 A 阶 · 生活通关 | A-05 热爱生活 · 兴趣社交 | 360 | 8 组 | 108 句 |
| 情景剧 B 阶 · 职场进阶 | B-01 职场突围 · 商业协作 | 376 | 8 组 | 112 句 |
| 情景剧 B 阶 · 职场进阶 | B-02 读懂人心 · 情感传媒 | 434 | 8 组 | 120 句 |
| 情景剧 B 阶 · 职场进阶 | B-03 硬核生活 · 科技医疗 | 395 | 8 组 | 112 句 |
| 情景剧 B 阶 · 职场进阶 | B-04 大城风云 · 社会法治 | 373 | 8 组 | 112 句 |
| 情景剧 B 阶 · 职场进阶 | B-05 远方时代 · 生态突破 | 410 | 8 组 | 120 句 |

## 核心功能

* **词汇图谱**：按语义主题分组辐射，支持固化坐标秒开、中英文即时搜词（`/` 或 `Ctrl+K`）、异步跨词库搜索直达、双语节点释义切换、「生词 N」聚焦筛选与「语境定位」一键跳转。
* **语境短文**：全词汇覆盖的分章英文精读短文，支持逐词高亮精析、桌面悬停词卡、模糊译文点击揭示、`← / →` 方向键逐词步进、**「生词句 N」筛选**、**「下个生词」顺序定位**、**生词 / 今日计划词 / 核心词行内挖空填空（Cloze）自测** 与 **「盲听模式」**（模糊中英文配合 `0.75x` 慢速磨耳，点击单句核对原文与译文），并内置 **单句朗读 / 本段朗读 / 今日句段 / 全篇连续朗读**（播到哪句自动高亮并平滑滚动跟随）、语速切换（`0.75x / 1.0x / 1.25x`）、美/英口音切换、单句循环复读与 `Space` 暂停/继续。
* **30（可改）日学习计划**：全站 19 套词库任选（按系列折叠分组）、支持 `7–120` 天自由调节与可选「每 7 天纯复习日（6 学 1 复）」，采用动态规划按**每日新词均衡**切分连续短文句子，内置 **今日 4 步任务流**（0.75x 盲听 & 慢速磨耳精读 → 新词快筛 → 艾宾浩斯 `1/2/4/7/15` 天间隔复习闪卡&四选一 → 语境挖空 / 听写收尾与打卡），底部内置紧凑版 **近 90 天学习热力图与近 8 周掌握趋势**，支持中途改天数保留历史进度及云端 D1 同步。
* **全局生词本与多种复习检验**：
  * **词汇列表**：跨 19 套词库统一聚合，支持按状态/词库筛选、遮罩释义自测与美/英双音发音。
  * **闪卡自测**：支持随机打乱顺序、`Space` 翻看释义与 `1 / 2`（或 `← / →`）快速标定巩固或掌握。
  * **测验模式**：提供 **英译中四选一**（支持 `1–4` 快捷键）与 **听音拼写**（支持首字母提示与自动判错留存生词）。
  * **掌握看板**：去重统计全系列独立核心词及 19 套词库各自掌握进度（按系列折叠），内置 **近 90 天学习热力图**（联动掌握 / 生词 / 打卡记录）与 **近 8 周掌握趋势图**，词库下拉菜单同步显示各分辑学习进度条。
* **账号与云端进度同步**：未登录时默认写入浏览器 `localStorage`，登录/注册后通过 Cloudflare Pages Functions + D1 自动合并并跨设备同步，支持修改密码与 `.json` 进度备份导入导出。
* **手机 PWA 离线安装**：提供 Web App Manifest、高清应用图标与构建期版本化 Service Worker（`/api/*` 永不缓存，静态资源与词库 JSON 离线可访问），支持手机/桌面「添加到主屏幕」与顶栏条件「安装」入口。
* **3 套内置主题**：雾白 `mist`（日间）/ 墨夜 `midnight`（夜间）/ 暖纸 `parchment`（护眼阅读），采用 OKLCH 感知等亮分组配色，详见 [THEMES.md](./THEMES.md)。

## 目录结构

```text
单词图谱/
├── db/
│   ├── schema.sql                  # SQLite 数据底库 DDL（牛津 3000/5000 + ECDICT）
│   └── vocab.db                    # 本地词汇底库与中文表字段注释
├── functions/
│   ├── api/[[route]].ts            # Hono 云端 API（认证、修改密码、进度同步与合并）
│   └── lib/crypto.ts               # Web Crypto PBKDF2 密码哈希与会话摘要工具
├── migrations/
│   └── 01_init.sql                 # Cloudflare D1 全量建表初始化脚本（用户 / 会话 / 进度 / 学习计划 / 打卡 / 注释）
├── public/
│   ├── _headers                    # Cloudflare Pages 缓存与安全头配置
│   ├── manifest.webmanifest        # PWA 应用清单
│   ├── sw.js                       # 构建期版本化 Service Worker（离线缓存，跳过 /api/*）
│   ├── icons/                      # PWA 图标（192/512/maskable/apple-touch-icon）
│   └── data/                       # 19 套词库图谱与语境短文静态 JSON（words-*.json / essay-*.json）
├── scripts/
│   ├── build-vocab-db.py           # 本地 SQLite 词汇底库构建脚本
│   └── precompute-layout.ts        # 图谱节点固化坐标离线预计算脚本
├── src/
│   ├── components/                 # 顶栏、词库选择器、全局生词本、闪卡/测验/看板与账号弹窗
│   ├── constants/                  # 词库目录配置（decks.ts）与 3 套主题系统（themes.ts）
│   ├── hooks/                      # 数据加载、跨词库搜索与认证同步 Hooks
│   ├── modules/
│   │   ├── graph/GraphModule.tsx   # 模块 1：词汇图谱
│   │   ├── essay/EssayModule.tsx   # 模块 2：语境短文精读
│   │   └── plan/PlanModule.tsx     # 模块 3：30（可改）日学习计划
│   ├── services/                   # 词库、短文、朗读与云端进度服务层
│   ├── types/                      # 前后端 TypeScript 类型定义
│   └── utils/                      # 初始布局与节点辅助工具
├── wrangler.jsonc                  # Cloudflare Pages + D1 (DB) 部署与绑定配置
└── LICENSE                         # MIT License
```

## 本地开发与调试

```powershell
# 安装依赖
bun install

# 启动前端开发服务器
bun run dev

# 前后端类型检查与生产构建
bun run typecheck
bun run build

# 本地初始化 D1 模拟数据库并启动全栈调试（前端 + Functions + D1）
bun run cf:migrate:local
bun run cf:dev
```

## Cloudflare Pages + D1 部署指南

1. 登录 Cloudflare 并创建 D1 数据库（若尚未创建）：
   ```powershell
   bunx wrangler login
   bunx wrangler d1 create word-knowledge-graph-db
   ```
   将生成的 `database_id` 填入 [wrangler.jsonc](./wrangler.jsonc) 的 `"binding": "DB"` 条目中。
2. 应用远程数据库建表迁移：
   ```powershell
   bun run cf:migrate:remote
   ```
3. 部署方式（二选一）：
   * **GitHub 自动部署（推荐）**：推送代码至 GitHub，在 Cloudflare Dashboard 创建 Pages 并关联仓库，Build command 设为 `bun run build`，Build output directory 设为 `dist`，在 **Settings → Bindings** 确认 `DB` 绑定至 `word-knowledge-graph-db`。
   * **Wrangler CLI 直接发布**：
     ```powershell
     bun run build
     bunx wrangler pages deploy dist --project-name=word-knowledge-graph
     ```
