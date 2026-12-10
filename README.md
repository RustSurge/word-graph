# 英语单词知识图谱 (Word Knowledge Graph)

前端使用 **Bun + Vite + React + TypeScript + Tailwind CSS** 搭建页面（兼顾 PC 和手机端），用 **Cytoscape.js**（配 `fcose` 分组布局）渲染单词知识图谱；
数据前期直接读 **JSON** 文件，后期扩展到 6000+ 词时无缝切换为 **Bun + Hono + SQLite** 轻量后端（配合离线预计算坐标保证流畅）。

## 目录结构

```text
单词图谱/
├── public/data/words-351.json      # 前端静态图谱数据（351词 · 10组 · 341连线）
├── scripts/precompute-layout.ts    # Bun 离线预计算坐标脚本（扩展 6000+ 词时用）
├── src/
│   ├── components/
│   │   ├── WordGraph.tsx           # Cytoscape.js 图谱核心画布（分组/缩放分级/高亮）
│   │   ├── TopToolbar.tsx          # 顶部悬浮栏（实时搜词、双语/分组框/明暗切换）
│   │   ├── GroupFilterBar.tsx      # 10个主题分组快捷导航（横向滚动，适配移动端）
│   │   ├── WordDetailPanel.tsx     # 单词详情（PC 右侧卡片 / 手机底部抽屉 + 发音）
│   │   └── GraphControls.tsx       # 缩放 / 全屏适配 / 重新布局控制栏
│   ├── hooks/useVocabData.ts       # 词库加载与分组索引
│   ├── services/vocabService.ts    # 数据源抽象层（后期切 Hono + SQLite 只改此处）
│   ├── types/vocab.ts              # 前后端共享的 TypeScript 数据契约
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── words-351.txt                   # 原始词表
└── words-351.json                  # 原始生成的 JSON
```

## 快速运行

```bash
# 安装依赖
bun install

# 启动本地开发服务（支持局域网手机扫码/IP 访问）
bun run dev

# 类型检查 + 生产构建
bun run build

# （可选）离线预计算固定坐标，写入 JSON 实现秒开
bun run scripts/precompute-layout.ts
```

## 后期升级到 6000+ 词（Bun + Hono + SQLite）

1. 在 `server/` 中新建 `Hono + bun:sqlite` 服务，建 `groups`、`words`（含 `x, y` 与 FTS5 全文索引）、`edges` 三张表；
2. 用 `bun run scripts/precompute-layout.ts` 离线算好全部单词坐标写入 SQLite；
3. 在 `src/services/vocabService.ts` 中将 `JsonVocabProvider` 切换为 `ApiVocabProvider`，前端图谱与 UI 组件零改动（`WordGraph.tsx` 已内置超 800 节点自动开启 `textureOnViewport` 纹理缓存与 `preset` 坐标直出）。
