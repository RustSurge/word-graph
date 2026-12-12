# 英语单词知识图谱 (Word Knowledge Graph)

前端使用 **Bun + Vite + React + TypeScript + Tailwind CSS** 搭建页面（兼顾 PC 和手机端），用 **Cytoscape.js**（配 `fcose` 分组布局 + 固化坐标）渲染单词知识图谱，并配套「语境作文精读」与「10 套深浅主题（参考 One Dark / Gerry Themes）」；
数据前期直接读静态 **JSON** 文件（免服务器托管于 Cloudflare Pages），后期扩展到 6000+ 词时可无缝切换为 **Bun + Hono + SQLite / Cloudflare D1**。

## 核心功能

* **知识图谱板块**：351 高频词按 10 大主题分组辐射，支持固化坐标秒开、中英文即时搜词（`/` 或 `Ctrl+K`）、固定卡片尺寸双语释义切换、点击朗读与「作文定位」跳转。
* **语境作文板块**：全覆盖 351 词的 6 段英文短文，支持点击单词查看 5 板块精析（单词信息 / 记忆口诀 / 句中状态 / 常见场景 / 常见结构）、毛玻璃译文自测、`← / →` 方向键逐词精读与「图谱定位」双向联动。
* **10 套精选主题**：5 深（One Dark / Gerry Oceanic / Nord / Tokyo Night / Gruvbox Dark）+ 5 浅（Gerry Light / Catppuccin Latte / Solarized Light / Everforest Light / 暖纸护眼），详见 [THEMES.md](./THEMES.md)。

## 目录结构

```text
单词图谱/
├── public/
│   ├── _headers                    # Cloudflare Pages 缓存与安全头配置
│   └── data/
│       ├── words-351.json          # 351 词知识图谱数据（含固化坐标）
│       └── essay-351.json          # 351 词全覆盖精读作文与两层精析数据
├── scripts/precompute-layout.ts    # Bun 离线预计算坐标脚本（扩展 6000+ 词用）
├── src/
│   ├── constants/themes.ts         # 10 套全局主题配色配置
│   ├── modules/
│   │   ├── graph/GraphModule.tsx   # 板块 1：知识图谱
│   │   └── essay/
│   │       ├── EssayModule.tsx     # 板块 2：语境作文精读
│   │       └── EssayWordPanel.tsx  # 5 板块单词精析卡片
│   ├── components/                 # 共享切换器、主题选择器及图谱子组件
│   ├── hooks/                      # 词库与作文数据加载 Hooks
│   ├── services/                   # 数据源抽象层（后期切 Hono + SQLite 只改此处）
│   ├── types/                      # 前后端共享的 TypeScript 数据契约
│   └── utils/                      # 节点卡片固定尺寸与初始布局计算
├── words-351.txt                   # 原始 351 词表
├── THEMES.md                       # 配色与字体排版设计规范
└── LICENSE                         # MIT License
```

## 本地开发

```bash
# 安装依赖
bun install

# 启动本地开发服务（支持同局域网手机访问）
bun run dev

# 类型检查 + 生产构建
bun run build

# （可选）词库扩充后离线重新预计算固定坐标
bun run scripts/precompute-layout.ts
```

## Cloudflare Pages 部署指南（免费、支持私有仓库）

1. 将本仓库推送到 GitHub（公开或私有仓库均可）；
2. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**；
3. 选择该仓库并填写构建参数：
   * **Framework preset**：`Vite`
   * **Build command**：`bun run build`（若构建机 Bun 版本过低解析 `bun.lock` 报错，可添加环境变量 `BUN_VERSION=1.2.15`，或直接将构建命令改为 `npm install && npm run build`）
   * **Build output directory**：`dist`
4. 点击 **Save and Deploy** 即可上线；后续每次 `git push` 自动重新构建部署。

## 后期升级至 6000+ 词（Bun + Hono + SQLite / D1）

1. 使用 `Hono + bun:sqlite`（或 Cloudflare Workers + D1）建立 `groups`、`words`（含 `x, y` 与 FTS5 全文索引）、`edges` 表；
2. 通过 `scripts/precompute-layout.ts` 离线计算全部坐标入库；
3. 在 `src/services/vocabService.ts` 与 `src/services/essayService.ts` 中替换数据 Provider，前端图谱与 UI 组件零改动。
