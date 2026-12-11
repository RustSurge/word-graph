# 配色与主题设计方案 (Theme Palette Guide)

本项目的配色体系参考了 JetBrains IDE 生态中耐看、低眩光的经典主题 **[One Dark Theme](https://plugins.jetbrains.com/plugin/11938-one-dark-theme)** 与 **[Gerry Themes](https://plugins.jetbrains.com/plugin/18922-gerry-themes)**，兼顾**知识图谱画布**与**语境作文长文精读**，同时适配 PC 与手机 Web 端。

---

## 一、 设计原则

1. **低眩光、长时间耐看**：避免纯黑（`#000000`）与纯白刺眼反差，深色主题采用柔和炭灰/深海蓝底色配柔和灰白文字（`#D7DAE0`），浅色主题采用清透冷白或暖羊皮纸底色。
2. **画布与浮层分层**：画布背景（Canvas）、悬浮面板（Panel）、二级底块（Subtle Surface）三层亮度递进，搭配 `1px` 细边框与轻量点阵网格。
3. **节点“着色玻璃”混色**：图谱普通单词节点不直接铺高饱和纯色，而是用 `mixHex(baseNodeHex, groupColor, 0.09~0.14)` 做不透明混色，既区分分组又防止底线透出。
4. **中心词自动高对比**：
   * 深色主题（`luminous`）：中心词使用高明度语法色填充 + 深墨文字（按感知亮度自动切换黑/白字）+ 柔和 `underlay` 光晕（`0.18`）；
   * 浅色主题（`jewel`）：中心词加深为高对比宝石色 + 纯白文字 + 极轻光晕（`0.13`）。

---

## 二、 5 套主题基础色板

| 主题 ID | 名称 | 定位 | 画布底色 | 悬浮面板 | 次级底块 | 边框色 | 主文字 | 次文字 | 主强调色 | 聚焦高亮 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `onedark` | **One Dark**（默认） | 经典暗灰语法风 | `#282C34` | `#21252B` | `#2C313A` | `#363C47` | `#D7DAE0` | `#8B93A3` | `#61AFEF` | `#E5C07B` |
| `gerry-oceanic` | **Gerry Oceanic** | 深海青蓝低眩光 | `#1D272E` | `#161F25` | `#212E36` | `#2A3943` | `#D3E0E8` | `#7F97A6` | `#5CCFE6` | `#FFCC66` |
| `gerry-storm` | **Gerry Storm** | 午夜靛紫沉静风 | `#232635` | `#1C1F2C` | `#282C3E` | `#32374D` | `#D6DCF0` | `#8992B3` | `#82AAFF` | `#FFCB6B` |
| `gerry-light` | **Gerry Light** | 清爽极简亮色 | `#F5F7FA` | `#FFFFFF` | `#F1F4F9` | `#DDE3EC` | `#2C3340` | `#6B7688` | `#4078F2` | `#C18401` |
| `paper` | **暖纸护眼** | 低蓝光羊皮纸 | `#F5EFE4` | `#FAF5EB` | `#EFE6D5` | `#DFD3BE` | `#292524` | `#78716C` | `#B45309` | `#B45309` |

---

## 三、 10 大单词分组配色对照表

每个主题都对 10 个词库分组做了色相和明度校准，避免相邻分组撞色：

| 分组 ID | 主题名称（中心词） | One Dark | Gerry Oceanic | Gerry Storm | Gerry Light | 暖纸护眼 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `g_people` | 人物与社会 (`people`) | `#61AFEF` | `#5CCFE6` | `#82AAFF` | `#4078F2` | `#2E7D9B` |
| `g_study` | 教育与科研 (`study`) | `#C678DD` | `#C3A6FF` | `#C792EA` | `#A626A4` | `#7C5BA6` |
| `g_work` | 工作与商业 (`work`) | `#E5C07B` | `#FFCC66` | `#FFCB6B` | `#C18401` | `#C27D38` |
| `g_health` | 健康与生活 (`health`) | `#98C379` | `#87D37C` | `#C3E88D` | `#50A14F` | `#3A8767` |
| `g_time` | 时间与数量 (`time`) | `#56B6C2` | `#64D2C4` | `#89DDFF` | `#0184BC` | `#2E8B84` |
| `g_action` | 动作与变化 (`make`) | `#E06C75` | `#F28779` | `#F07178` | `#E45649` | `#C2555A` |
| `g_mind` | 思维与表达 (`think`) | `#D19A66` | `#E091C8` | `#E298D4` | `#B84B92` | `#A85587` |
| `g_quality` | 性质与程度 (`good`) | `#E89B72` | `#FFA759` | `#F78C6C` | `#D2691E` | `#CC6B3A` |
| `g_pronoun` | 人称与指代 (`they`) | `#89A4F5` | `#7AA2F7` | `#9AA7FF` | `#5B6CE6` | `#5669A8` |
| `g_grammar` | 介词与连接 (`with`) | `#9DA5B4` | `#8DA3B2` | `#959DCB` | `#697587` | `#6E7A85` |

---

## 四、 图谱画布参数约定

| 参数项 | 深色主题（One Dark / Oceanic / Storm） | 浅色主题（Gerry Light / Paper） |
| :--- | :--- | :--- |
| 普通词底色混色比 (`nodeTintRatio`) | `0.14` | `0.09 ~ 0.11` |
| 普通词边框混色比 (`borderTintRatio`) | `0.50 ~ 0.52` | `0.56` |
| 分组容器填充透明度 (`groupBgAlpha`) | `0.055` | `0.055 ~ 0.07` |
| 分组容器边框透明度 (`groupBorderAlpha`) | `0.25 ~ 0.26` | `0.24 ~ 0.26` |
| 连线默认透明度 (`edgeOpacity`) | `0.27 ~ 0.28` | `0.26 ~ 0.27` |
| 中心词光晕透明度 (`underlayOpacity`) | `0.18`（`6px`） | `0.13`（`5px`） |
| 非焦点淡化透明度 (`dimNodeOpacity`) | `0.15` | `0.18 ~ 0.20` |

---

## 五、 代码落地位置与扩展方式

* **主题定义**：`src/constants/themes.ts`（`THEME_LIST`、`getThemeConfig`、`resolveGroupColor`）
* **画布点阵背景**：`src/index.css`（`.canvas-onedark` / `.canvas-gerry-oceanic` / `.canvas-gerry-storm` / `.canvas-gerry-light` / `.canvas-paper`）
* **类型定义**：`src/types/vocab.ts`（`ThemeMode`）
* **持久化缓存**：`localStorage` 键名 `word-graph-theme`（默认 `onedark`）

后续新增主题时，只需在以上 3 处补充一条配置即可自动接入顶部调色盘、知识图谱与语境作文全站生效。

---

## 六、 字体、排版与交互规范

### 1. 三层字体栈
| 层级 | 字体栈 | 适用范围 |
| :--- | :--- | :--- |
| **英文与 UI 主字体** | `"Inter", "Noto Sans SC", "PingFang SC", "Segoe UI", "Microsoft YaHei UI", sans-serif` | 全局界面、单词标题、作文中英文正文 |
| **等宽字体（音标与结构）** | `"JetBrains Mono", "Cascadia Code", "Fira Code", Consolas, monospace` | IPA 音标（`/əˈbaʊt/`）、句中搭配与结构公式 |
| **图谱画布字体** | `"Inter", "Noto Sans SC", "PingFang SC", "Segoe UI", "Microsoft YaHei UI", sans-serif` | Cytoscape.js 分组标题、普通单词与中心词节点 |

> 字体通过 `font-display: swap` 异步加载，弱网/离线环境秒级平滑回退至本机系统字体，不阻塞首屏渲染。

### 2. 编辑器风微交互与快捷键
* **当前句左指示线**：激活句子左侧显示 `3px` 主题色细竖条（类 JetBrains 编辑器当前行标识）；
* **知识图谱快捷键**：按 `/` 或 `Ctrl/Cmd + K` 快速聚焦搜索框，按 `Esc` 关闭单词详情；
* **语境作文快捷键**：按 `←` / `→` 方向键在当前句中逐词切换右侧精析卡片，按 `Esc` 取消选中。

