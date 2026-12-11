# 英语单词知识图谱 (Word Knowledge Graph)

前端使用 **Bun + Vite + React + TypeScript + Tailwind CSS** 搭建页面（兼顾 PC 和手机端），用 **Cytoscape.js**（配 `fcose` 分组布局）渲染单词知识图谱；
数据前期直接读 **JSON** 文件，后期扩展到 6000+ 词时无缝切换为 **Bun + Hono + SQLite** 轻量后端（配合离线预计算坐标保证流畅）。

## 目录结构

```text
单词图谱/
├── public/data/
│   ├── words-351.json              # 351 词知识图谱数据（10 组 · 341 连线）
│   └── essay-351.json              # 351 词全覆盖精读作文 + 第 1 句全词深度精析
├── scripts/precompute-layout.ts    # Bun 离线预计算坐标脚本（扩展 6000+ 词时用）
├── src/
│   ├── constants/themes.ts         # 5 套全局主题（星空/浅白/暖纸/森系/赛博）
│   ├── modules/
│   │   ├── graph/GraphModule.tsx   # 板块 1：知识图谱
│   │   └── essay/
│   │       ├── EssayModule.tsx     # 板块 2：语境作文精读
│   │       └── EssayWordPanel.tsx  # 右侧（手机端底部抽屉）5 板块单词精析卡片
│   ├── components/                 # 共享切换器、主题选择器及图谱子组件
│   ├── hooks/                      # 词库与作文数据加载 Hooks
│   ├── services/                   # 数据源抽象层（后期切 Hono + SQLite 只改此处）
│   ├── types/                      # 前后端共享的 TypeScript 数据契约
│   ├── App.tsx / main.tsx / index.css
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
