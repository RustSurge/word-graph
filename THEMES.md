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

## 二、 11 套主题基础色板（6 深 + 5 浅）

| 主题 ID | 名称 | 定位 | 画布底色 | 悬浮面板 | 次级底块 | 边框色 | 主文字 | 次文字 | 主强调色 | 聚焦高亮 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `onedark` | **One Dark**（默认） | 经典暗灰语法风 | `#282C34` | `#21252B` | `#2C313A` | `#363C47` | `#D7DAE0` | `#8B93A3` | `#61AFEF` | `#E5C07B` |
| `gerry-oceanic` | **Gerry Oceanic** | 深海青蓝低眩光 | `#1D272E` | `#161F25` | `#212E36` | `#2A3943` | `#D3E0E8` | `#7F97A6` | `#5CCFE6` | `#FFCC66` |
| `gerry-storm` | **Gerry Storm** | 午夜靛紫沉静风 | `#232635` | `#1C1F2C` | `#282C3E` | `#32374D` | `#D6DCF0` | `#8992B3` | `#82AAFF` | `#FFCB6B` |
| `nord` | **Nord** | 北欧极地冷灰蓝 | `#2E3440` | `#242933` | `#333A47` | `#3B4252` | `#E5E9F0` | `#8F9BB0` | `#88C0D0` | `#EBCB8B` |
| `tokyo-night` | **Tokyo Night** | 东京深邃夜空 | `#1A1B26` | `#16161E` | `#202333` | `#292E42` | `#C0CAF5` | `#737AA2` | `#7AA2F7` | `#E0AF68` |
| `gruvbox-dark` | **Gruvbox Dark** | 复古暖棕护眼暗色 | `#282828` | `#1D2021` | `#32302F` | `#3C3836` | `#EBDBB2` | `#A89984` | `#FABD2F` | `#FABD2F` |
| `gerry-light` | **Gerry Light** | 清爽极简亮白 | `#F5F7FA` | `#FFFFFF` | `#F1F4F9` | `#DDE3EC` | `#2C3340` | `#6B7688` | `#4078F2` | `#C18401` |
| `catppuccin-latte` | **Catppuccin Latte** | 拿铁柔灰淡雅风 | `#EFF1F5` | `#F8F9FC` | `#E6E9EF` | `#DCE0E8` | `#4C4F69` | `#7C7F93` | `#8839EF` | `#DF8E1D` |
| `solarized-light` | **Solarized Light** | 经典柔光米黄 | `#FDF6E3` | `#F7F0DC` | `#EEE8D5` | `#DFD6BE` | `#4F636B` | `#839496` | `#268BD2` | `#B58900` |
| `everforest-light` | **Everforest Light** | 森雾浅绿护眼 | `#F2F6F0` | `#F8FBF6` | `#E9F0E6` | `#D4E0D1` | `#3C4B42` | `#6F8275` | `#35A77C` | `#DFA000` |
| `paper` | **暖纸护眼** | 低蓝光羊皮纸 | `#F5EFE4` | `#FAF5EB` | `#EFE6D5` | `#DFD3BE` | `#292524` | `#78716C` | `#B45309` | `#B45309` |

---

## 三、 10 大单词分组配色对照表

### 深色主题（6 套）

| 分组 ID | 主题名称（中心词） | One Dark | Gerry Oceanic | Gerry Storm | Nord | Tokyo Night | Gruvbox Dark |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `g_people` | 人物与社会 (`people`) | `#61AFEF` | `#5CCFE6` | `#82AAFF` | `#88C0D0` | `#7AA2F7` | `#83A598` |
| `g_study` | 教育与科研 (`study`) | `#C678DD` | `#C3A6FF` | `#C792EA` | `#B48EAD` | `#BB9AF7` | `#D3869B` |
| `g_work` | 工作与商业 (`work`) | `#E5C07B` | `#FFCC66` | `#FFCB6B` | `#EBCB8B` | `#E0AF68` | `#FABD2F` |
| `g_health` | 健康与生活 (`health`) | `#98C379` | `#87D37C` | `#C3E88D` | `#A3BE8C` | `#9ECE6A` | `#B8BB26` |
| `g_time` | 时间与数量 (`time`) | `#56B6C2` | `#64D2C4` | `#89DDFF` | `#8FBCBB` | `#7DCFFF` | `#8EC07C` |
| `g_action` | 动作与变化 (`make`) | `#E06C75` | `#F28779` | `#F07178` | `#BF616A` | `#F7768E` | `#FB4934` |
| `g_mind` | 思维与表达 (`think`) | `#D19A66` | `#E091C8` | `#E298D4` | `#D08770` | `#FF9E64` | `#FE8019` |
| `g_quality` | 性质与程度 (`good`) | `#E89B72` | `#FFA759` | `#F78C6C` | `#E0A485` | `#2AC3DE` | `#E5A95C` |
| `g_pronoun` | 人称与指代 (`they`) | `#89A4F5` | `#7AA2F7` | `#9AA7FF` | `#81A1C1` | `#9D7CD8` | `#9AB8A8` |
| `g_grammar` | 介词与连接 (`with`) | `#9DA5B4` | `#8DA3B2` | `#959DCB` | `#9AA7BC` | `#8B95BA` | `#A89984` |

### 浅色主题（5 套）

| 分组 ID | 主题名称（中心词） | Gerry Light | Catppuccin Latte | Solarized Light | Everforest Light | 暖纸护眼 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `g_people` | 人物与社会 (`people`) | `#4078F2` | `#1E66F5` | `#268BD2` | `#3A94C5` | `#2E7D9B` |
| `g_study` | 教育与科研 (`study`) | `#A626A4` | `#8839EF` | `#6C71C4` | `#B8629B` | `#7C5BA6` |
| `g_work` | 工作与商业 (`work`) | `#C18401` | `#DF8E1D` | `#B58900` | `#C78E00` | `#C27D38` |
| `g_health` | 健康与生活 (`health`) | `#50A14F` | `#40A02B` | `#859900` | `#6D9100` | `#3A8767` |
| `g_time` | 时间与数量 (`time`) | `#0184BC` | `#179299` | `#2AA198` | `#35A77C` | `#2E8B84` |
| `g_action` | 动作与变化 (`make`) | `#E45649` | `#D20F39` | `#DC322F` | `#E65350` | `#C2555A` |
| `g_mind` | 思维与表达 (`think`) | `#B84B92` | `#EA76CB` | `#D33682` | `#C96D95` | `#A85587` |
| `g_quality` | 性质与程度 (`good`) | `#D2691E` | `#FE640B` | `#CB4B16` | `#E07224` | `#CC6B3A` |
| `g_pronoun` | 人称与指代 (`they`) | `#5B6CE6` | `#7287FD` | `#4E7AC7` | `#5680B8` | `#5669A8` |
| `g_grammar` | 介词与连接 (`with`) | `#697587` | `#6C6F85` | `#657B83` | `#687C70` | `#6E7A85` |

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
* **画布点阵背景**：`src/index.css`（`.canvas-onedark` / `.canvas-gerry-oceanic` / `.canvas-gerry-storm` / `.canvas-nord` / `.canvas-tokyo-night` / `.canvas-gruvbox-dark` / `.canvas-gerry-light` / `.canvas-catppuccin-latte` / `.canvas-solarized-light` / `.canvas-everforest-light` / `.canvas-paper`）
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

