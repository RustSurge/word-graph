import type { ThemeMode } from '../types/vocab'

export interface ThemeConfig {
  id: ThemeMode
  name: string
  desc: string
  isDark: boolean
  /** Preview swatch dot in theme picker */
  swatch: string
  swatchRing: string
  canvasClass: string
  pageTextClass: string
  /** UI surface classes */
  panelClass: string
  panelSolidClass: string
  mutedTextClass: string
  subtleBgClass: string
  hoverBgClass: string
  borderClass: string
  accentBtnClass: string
  accentSoftClass: string
  /** Cytoscape canvas tuning */
  graph: {
    baseNodeHex: string
    baseBorderHex: string
    nodeTintRatio: number
    borderTintRatio: number
    nodeText: string
    centerMode: 'luminous' | 'jewel' | 'neon'
    groupBgAlpha: number
    groupBorderAlpha: number
    groupLabelBg: string
    edgeOpacity: number
    underlayOpacity: number
    underlayPadding: string
    focusBorder: string
    focusUnderlay: string
    dimNodeOpacity: number
    groupColors?: Record<string, string>
  }
}

export const THEME_LIST: ThemeConfig[] = [
  // ==================== Dark Themes (6) ====================
  {
    id: 'onedark',
    name: 'One Dark',
    desc: '经典暗灰语法配色',
    isDark: true,
    swatch: '#61AFEF',
    swatchRing: '#282C34',
    canvasClass: 'canvas-onedark',
    pageTextClass: 'text-[#D7DAE0]',
    panelClass: 'bg-[#21252B]/90 border-[#363C47] text-[#D7DAE0]',
    panelSolidClass: 'bg-[#21252B]/96 border-[#3A404D] text-[#D7DAE0]',
    mutedTextClass: 'text-[#8B93A3]',
    subtleBgClass: 'bg-[#2C313A]/85',
    hoverBgClass: 'hover:bg-[#323844]',
    borderClass: 'border-[#363C47]',
    accentBtnClass: 'bg-[#61AFEF] text-[#1E222A]',
    accentSoftClass: 'bg-[#61AFEF]/18 text-[#61AFEF]',
    graph: {
      baseNodeHex: '#282C34',
      baseBorderHex: '#3E4451',
      nodeTintRatio: 0.14,
      borderTintRatio: 0.52,
      nodeText: '#D7DAE0',
      centerMode: 'luminous',
      groupBgAlpha: 0.055,
      groupBorderAlpha: 0.26,
      groupLabelBg: '#23272F',
      edgeOpacity: 0.28,
      underlayOpacity: 0.18,
      underlayPadding: '6px',
      focusBorder: '#E5C07B',
      focusUnderlay: '#E5C07B',
      dimNodeOpacity: 0.15,
      groupColors: {
        g_people: '#61AFEF',
        g_study: '#C678DD',
        g_work: '#E5C07B',
        g_health: '#98C379',
        g_time: '#56B6C2',
        g_action: '#E06C75',
        g_mind: '#D19A66',
        g_quality: '#E89B72',
        g_pronoun: '#89A4F5',
        g_grammar: '#9DA5B4',
      },
    },
  },
  {
    id: 'gerry-oceanic',
    name: 'Gerry Oceanic',
    desc: '深海青蓝低眩光',
    isDark: true,
    swatch: '#5CCFE6',
    swatchRing: '#1D272E',
    canvasClass: 'canvas-gerry-oceanic',
    pageTextClass: 'text-[#D3E0E8]',
    panelClass: 'bg-[#161F25]/90 border-[#2A3943] text-[#D3E0E8]',
    panelSolidClass: 'bg-[#172027]/96 border-[#2E3E49] text-[#D3E0E8]',
    mutedTextClass: 'text-[#7F97A6]',
    subtleBgClass: 'bg-[#212E36]/85',
    hoverBgClass: 'hover:bg-[#273640]',
    borderClass: 'border-[#2A3943]',
    accentBtnClass: 'bg-[#5CCFE6] text-[#121A20]',
    accentSoftClass: 'bg-[#5CCFE6]/18 text-[#5CCFE6]',
    graph: {
      baseNodeHex: '#1E2A32',
      baseBorderHex: '#314450',
      nodeTintRatio: 0.14,
      borderTintRatio: 0.5,
      nodeText: '#D6E3EB',
      centerMode: 'luminous',
      groupBgAlpha: 0.055,
      groupBorderAlpha: 0.25,
      groupLabelBg: '#19232A',
      edgeOpacity: 0.27,
      underlayOpacity: 0.18,
      underlayPadding: '6px',
      focusBorder: '#FFCC66',
      focusUnderlay: '#FFCC66',
      dimNodeOpacity: 0.15,
      groupColors: {
        g_people: '#5CCFE6',
        g_study: '#C3A6FF',
        g_work: '#FFCC66',
        g_health: '#87D37C',
        g_time: '#64D2C4',
        g_action: '#F28779',
        g_mind: '#E091C8',
        g_quality: '#FFA759',
        g_pronoun: '#7AA2F7',
        g_grammar: '#8DA3B2',
      },
    },
  },
  {
    id: 'gerry-storm',
    name: 'Gerry Storm',
    desc: '午夜靛紫沉静风',
    isDark: true,
    swatch: '#82AAFF',
    swatchRing: '#232635',
    canvasClass: 'canvas-gerry-storm',
    pageTextClass: 'text-[#D6DCF0]',
    panelClass: 'bg-[#1C1F2C]/90 border-[#32374D] text-[#D6DCF0]',
    panelSolidClass: 'bg-[#1D202E]/96 border-[#363B52] text-[#D6DCF0]',
    mutedTextClass: 'text-[#8992B3]',
    subtleBgClass: 'bg-[#282C3E]/85',
    hoverBgClass: 'hover:bg-[#2F3449]',
    borderClass: 'border-[#32374D]',
    accentBtnClass: 'bg-[#82AAFF] text-[#171A26]',
    accentSoftClass: 'bg-[#82AAFF]/18 text-[#82AAFF]',
    graph: {
      baseNodeHex: '#25293A',
      baseBorderHex: '#3B415C',
      nodeTintRatio: 0.14,
      borderTintRatio: 0.52,
      nodeText: '#DAE0F2',
      centerMode: 'luminous',
      groupBgAlpha: 0.055,
      groupBorderAlpha: 0.26,
      groupLabelBg: '#1F2230',
      edgeOpacity: 0.27,
      underlayOpacity: 0.18,
      underlayPadding: '6px',
      focusBorder: '#FFCB6B',
      focusUnderlay: '#FFCB6B',
      dimNodeOpacity: 0.15,
      groupColors: {
        g_people: '#82AAFF',
        g_study: '#C792EA',
        g_work: '#FFCB6B',
        g_health: '#C3E88D',
        g_time: '#89DDFF',
        g_action: '#F07178',
        g_mind: '#E298D4',
        g_quality: '#F78C6C',
        g_pronoun: '#9AA7FF',
        g_grammar: '#959DCB',
      },
    },
  },
  {
    id: 'nord',
    name: 'Nord',
    desc: '北欧极地冷灰蓝',
    isDark: true,
    swatch: '#88C0D0',
    swatchRing: '#2E3440',
    canvasClass: 'canvas-nord',
    pageTextClass: 'text-[#E5E9F0]',
    panelClass: 'bg-[#242933]/92 border-[#3B4252] text-[#E5E9F0]',
    panelSolidClass: 'bg-[#242933]/97 border-[#434C5E] text-[#E5E9F0]',
    mutedTextClass: 'text-[#8F9BB0]',
    subtleBgClass: 'bg-[#333A47]/85',
    hoverBgClass: 'hover:bg-[#3B4252]',
    borderClass: 'border-[#3B4252]',
    accentBtnClass: 'bg-[#88C0D0] text-[#242933]',
    accentSoftClass: 'bg-[#88C0D0]/18 text-[#88C0D0]',
    graph: {
      baseNodeHex: '#323846',
      baseBorderHex: '#4C566A',
      nodeTintRatio: 0.15,
      borderTintRatio: 0.5,
      nodeText: '#ECEFF4',
      centerMode: 'luminous',
      groupBgAlpha: 0.06,
      groupBorderAlpha: 0.26,
      groupLabelBg: '#292E39',
      edgeOpacity: 0.28,
      underlayOpacity: 0.17,
      underlayPadding: '6px',
      focusBorder: '#EBCB8B',
      focusUnderlay: '#EBCB8B',
      dimNodeOpacity: 0.16,
      groupColors: {
        g_people: '#88C0D0',  // Nord Frost Cyan
        g_study: '#B48EAD',   // Nord Aurora Purple
        g_work: '#EBCB8B',    // Nord Aurora Yellow
        g_health: '#A3BE8C',  // Nord Aurora Green
        g_time: '#8FBCBB',    // Nord Frost Teal
        g_action: '#BF616A',  // Nord Aurora Red
        g_mind: '#D08770',    // Nord Aurora Orange
        g_quality: '#E0A485', // Warm Frost Peach
        g_pronoun: '#81A1C1', // Nord Frost Blue
        g_grammar: '#9AA7BC', // Polar Mist
      },
    },
  },
  {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    desc: '东京深邃夜空',
    isDark: true,
    swatch: '#7AA2F7',
    swatchRing: '#1A1B26',
    canvasClass: 'canvas-tokyo-night',
    pageTextClass: 'text-[#C0CAF5]',
    panelClass: 'bg-[#16161E]/90 border-[#292E42] text-[#C0CAF5]',
    panelSolidClass: 'bg-[#16161E]/96 border-[#2F354D] text-[#C0CAF5]',
    mutedTextClass: 'text-[#737AA2]',
    subtleBgClass: 'bg-[#202333]/88',
    hoverBgClass: 'hover:bg-[#282C40]',
    borderClass: 'border-[#292E42]',
    accentBtnClass: 'bg-[#7AA2F7] text-[#16161E]',
    accentSoftClass: 'bg-[#7AA2F7]/18 text-[#7AA2F7]',
    graph: {
      baseNodeHex: '#1F2335',
      baseBorderHex: '#333B57',
      nodeTintRatio: 0.15,
      borderTintRatio: 0.54,
      nodeText: '#C8D3F5',
      centerMode: 'luminous',
      groupBgAlpha: 0.055,
      groupBorderAlpha: 0.27,
      groupLabelBg: '#171924',
      edgeOpacity: 0.27,
      underlayOpacity: 0.2,
      underlayPadding: '6px',
      focusBorder: '#E0AF68',
      focusUnderlay: '#E0AF68',
      dimNodeOpacity: 0.14,
      groupColors: {
        g_people: '#7AA2F7',  // Tokyo Blue
        g_study: '#BB9AF7',   // Tokyo Purple
        g_work: '#E0AF68',    // Tokyo Amber
        g_health: '#9ECE6A',  // Tokyo Green
        g_time: '#7DCFFF',    // Tokyo Sky Cyan
        g_action: '#F7768E',  // Tokyo Rose
        g_mind: '#FF9E64',    // Tokyo Orange
        g_quality: '#2AC3DE', // Tokyo Electric Teal
        g_pronoun: '#9D7CD8', // Tokyo Violet
        g_grammar: '#8B95BA', // Tokyo Mist
      },
    },
  },
  {
    id: 'gruvbox-dark',
    name: 'Gruvbox Dark',
    desc: '复古暖棕护眼暗色',
    isDark: true,
    swatch: '#FABD2F',
    swatchRing: '#282828',
    canvasClass: 'canvas-gruvbox-dark',
    pageTextClass: 'text-[#EBDBB2]',
    panelClass: 'bg-[#1D2021]/92 border-[#3C3836] text-[#EBDBB2]',
    panelSolidClass: 'bg-[#1D2021]/97 border-[#504945] text-[#EBDBB2]',
    mutedTextClass: 'text-[#A89984]',
    subtleBgClass: 'bg-[#32302F]/88',
    hoverBgClass: 'hover:bg-[#3C3836]',
    borderClass: 'border-[#3C3836]',
    accentBtnClass: 'bg-[#FABD2F] text-[#1D2021]',
    accentSoftClass: 'bg-[#FABD2F]/18 text-[#FABD2F]',
    graph: {
      baseNodeHex: '#2E2C2A',
      baseBorderHex: '#504945',
      nodeTintRatio: 0.15,
      borderTintRatio: 0.52,
      nodeText: '#F2E5BC',
      centerMode: 'luminous',
      groupBgAlpha: 0.06,
      groupBorderAlpha: 0.27,
      groupLabelBg: '#242322',
      edgeOpacity: 0.28,
      underlayOpacity: 0.17,
      underlayPadding: '6px',
      focusBorder: '#FABD2F',
      focusUnderlay: '#FABD2F',
      dimNodeOpacity: 0.16,
      groupColors: {
        g_people: '#83A598',  // Gruvbox Blue-Aqua
        g_study: '#D3869B',   // Gruvbox Dusty Pink
        g_work: '#FABD2F',    // Gruvbox Warm Yellow
        g_health: '#B8BB26',  // Gruvbox Olive Green
        g_time: '#8EC07C',    // Gruvbox Sage Aqua
        g_action: '#FB4934',  // Gruvbox Warm Red
        g_mind: '#FE8019',    // Gruvbox Amber Orange
        g_quality: '#E5A95C', // Gruvbox Ochre
        g_pronoun: '#9AB8A8', // Soft Eucalyptus
        g_grammar: '#A89984', // Gruvbox Warm Gray
      },
    },
  },

  // ==================== Light Themes (5) ====================
  {
    id: 'gerry-light',
    name: 'Gerry Light',
    desc: '清爽极简亮白',
    isDark: false,
    swatch: '#4078F2',
    swatchRing: '#F5F7FA',
    canvasClass: 'canvas-gerry-light',
    pageTextClass: 'text-[#2C3340]',
    panelClass: 'bg-white/92 border-[#DDE3EC] text-[#2C3340]',
    panelSolidClass: 'bg-white/97 border-[#D8DFE9] text-[#2C3340]',
    mutedTextClass: 'text-[#6B7688]',
    subtleBgClass: 'bg-[#F1F4F9]/90',
    hoverBgClass: 'hover:bg-[#E9EEF6]',
    borderClass: 'border-[#DDE3EC]',
    accentBtnClass: 'bg-[#4078F2] text-white',
    accentSoftClass: 'bg-[#4078F2]/12 text-[#3266D6]',
    graph: {
      baseNodeHex: '#FFFFFF',
      baseBorderHex: '#CFD7E3',
      nodeTintRatio: 0.09,
      borderTintRatio: 0.56,
      nodeText: '#2C3340',
      centerMode: 'jewel',
      groupBgAlpha: 0.055,
      groupBorderAlpha: 0.24,
      groupLabelBg: '#F5F7FA',
      edgeOpacity: 0.26,
      underlayOpacity: 0.13,
      underlayPadding: '5px',
      focusBorder: '#C18401',
      focusUnderlay: '#E5A00D',
      dimNodeOpacity: 0.18,
      groupColors: {
        g_people: '#4078F2',
        g_study: '#A626A4',
        g_work: '#C18401',
        g_health: '#50A14F',
        g_time: '#0184BC',
        g_action: '#E45649',
        g_mind: '#B84B92',
        g_quality: '#D2691E',
        g_pronoun: '#5B6CE6',
        g_grammar: '#697587',
      },
    },
  },
  {
    id: 'catppuccin-latte',
    name: 'Catppuccin Latte',
    desc: '拿铁柔灰淡雅风',
    isDark: false,
    swatch: '#8839EF',
    swatchRing: '#EFF1F5',
    canvasClass: 'canvas-catppuccin-latte',
    pageTextClass: 'text-[#4C4F69]',
    panelClass: 'bg-[#F8F9FC]/92 border-[#DCE0E8] text-[#4C4F69]',
    panelSolidClass: 'bg-[#FAFBFE]/97 border-[#D4D8E3] text-[#4C4F69]',
    mutedTextClass: 'text-[#7C7F93]',
    subtleBgClass: 'bg-[#E6E9EF]/80',
    hoverBgClass: 'hover:bg-[#E6E9EF]',
    borderClass: 'border-[#DCE0E8]',
    accentBtnClass: 'bg-[#8839EF] text-white',
    accentSoftClass: 'bg-[#8839EF]/12 text-[#742ED4]',
    graph: {
      baseNodeHex: '#FFFFFF',
      baseBorderHex: '#CCD0DA',
      nodeTintRatio: 0.1,
      borderTintRatio: 0.55,
      nodeText: '#4C4F69',
      centerMode: 'jewel',
      groupBgAlpha: 0.06,
      groupBorderAlpha: 0.24,
      groupLabelBg: '#EFF1F5',
      edgeOpacity: 0.26,
      underlayOpacity: 0.13,
      underlayPadding: '5px',
      focusBorder: '#DF8E1D',
      focusUnderlay: '#DF8E1D',
      dimNodeOpacity: 0.19,
      groupColors: {
        g_people: '#1E66F5',
        g_study: '#8839EF',
        g_work: '#DF8E1D',
        g_health: '#40A02B',
        g_time: '#179299',
        g_action: '#D20F39',
        g_mind: '#EA76CB',
        g_quality: '#FE640B',
        g_pronoun: '#7287FD',
        g_grammar: '#6C6F85',
      },
    },
  },
  {
    id: 'solarized-light',
    name: 'Solarized Light',
    desc: '经典柔光米黄',
    isDark: false,
    swatch: '#268BD2',
    swatchRing: '#FDF6E3',
    canvasClass: 'canvas-solarized-light',
    pageTextClass: 'text-[#4F636B]',
    panelClass: 'bg-[#F7F0DC]/92 border-[#DFD6BE] text-[#4F636B]',
    panelSolidClass: 'bg-[#FAF3E1]/97 border-[#D8CEB4] text-[#4F636B]',
    mutedTextClass: 'text-[#839496]',
    subtleBgClass: 'bg-[#EEE8D5]/85',
    hoverBgClass: 'hover:bg-[#E9E2CE]',
    borderClass: 'border-[#DFD6BE]',
    accentBtnClass: 'bg-[#268BD2] text-white',
    accentSoftClass: 'bg-[#268BD2]/14 text-[#1E75B4]',
    graph: {
      baseNodeHex: '#FFFCF2',
      baseBorderHex: '#D6CCB2',
      nodeTintRatio: 0.1,
      borderTintRatio: 0.56,
      nodeText: '#475B62',
      centerMode: 'jewel',
      groupBgAlpha: 0.065,
      groupBorderAlpha: 0.25,
      groupLabelBg: '#FDF6E3',
      edgeOpacity: 0.27,
      underlayOpacity: 0.13,
      underlayPadding: '5px',
      focusBorder: '#B58900',
      focusUnderlay: '#B58900',
      dimNodeOpacity: 0.2,
      groupColors: {
        g_people: '#268BD2',  // Solarized Blue
        g_study: '#6C71C4',   // Solarized Violet
        g_work: '#B58900',    // Solarized Yellow
        g_health: '#859900',  // Solarized Olive Green
        g_time: '#2AA198',    // Solarized Cyan
        g_action: '#DC322F',  // Solarized Red
        g_mind: '#D33682',    // Solarized Magenta
        g_quality: '#CB4B16', // Solarized Orange
        g_pronoun: '#4E7AC7', // Soft Cobalt
        g_grammar: '#657B83', // Solarized Base00
      },
    },
  },
  {
    id: 'everforest-light',
    name: 'Everforest Light',
    desc: '森雾浅绿护眼',
    isDark: false,
    swatch: '#35A77C',
    swatchRing: '#F2F6F0',
    canvasClass: 'canvas-everforest-light',
    pageTextClass: 'text-[#3C4B42]',
    panelClass: 'bg-[#F8FBF6]/92 border-[#D4E0D1] text-[#3C4B42]',
    panelSolidClass: 'bg-[#FAFDF8]/97 border-[#CBD9C7] text-[#3C4B42]',
    mutedTextClass: 'text-[#6F8275]',
    subtleBgClass: 'bg-[#E9F0E6]/85',
    hoverBgClass: 'hover:bg-[#E1EBDD]',
    borderClass: 'border-[#D4E0D1]',
    accentBtnClass: 'bg-[#35A77C] text-white',
    accentSoftClass: 'bg-[#35A77C]/14 text-[#268460]',
    graph: {
      baseNodeHex: '#FCFDFB',
      baseBorderHex: '#C8D7C4',
      nodeTintRatio: 0.11,
      borderTintRatio: 0.56,
      nodeText: '#37463D',
      centerMode: 'jewel',
      groupBgAlpha: 0.065,
      groupBorderAlpha: 0.25,
      groupLabelBg: '#F2F6F0',
      edgeOpacity: 0.27,
      underlayOpacity: 0.13,
      underlayPadding: '5px',
      focusBorder: '#DFA000',
      focusUnderlay: '#DFA000',
      dimNodeOpacity: 0.19,
      groupColors: {
        g_people: '#3A94C5',  // Everforest Blue
        g_study: '#B8629B',   // Everforest Plum
        g_work: '#C78E00',    // Everforest Yellow
        g_health: '#6D9100',  // Everforest Moss Green
        g_time: '#35A77C',    // Everforest Aqua
        g_action: '#E65350',  // Everforest Coral Red
        g_mind: '#C96D95',    // Botanical Rose
        g_quality: '#E07224', // Everforest Orange
        g_pronoun: '#5680B8', // Slate Mist Blue
        g_grammar: '#687C70', // Forest Gray
      },
    },
  },
  {
    id: 'paper',
    name: '暖纸护眼',
    desc: '低蓝光羊皮纸',
    isDark: false,
    swatch: '#C27D38',
    swatchRing: '#F5EFE4',
    canvasClass: 'canvas-paper',
    pageTextClass: 'text-stone-800',
    panelClass: 'bg-[#FAF5EB]/92 border-[#DFD3BE] text-stone-800',
    panelSolidClass: 'bg-[#FCF8F0]/96 border-[#DFD3BE] text-stone-800',
    mutedTextClass: 'text-stone-500',
    subtleBgClass: 'bg-[#EFE6D5]/80',
    hoverBgClass: 'hover:bg-[#EFE6D5]',
    borderClass: 'border-[#DFD3BE]',
    accentBtnClass: 'bg-amber-700 text-amber-50',
    accentSoftClass: 'bg-amber-700/12 text-amber-800',
    graph: {
      baseNodeHex: '#FFFDF8',
      baseBorderHex: '#D6C7B2',
      nodeTintRatio: 0.11,
      borderTintRatio: 0.56,
      nodeText: '#292524',
      centerMode: 'jewel',
      groupBgAlpha: 0.07,
      groupBorderAlpha: 0.26,
      groupLabelBg: '#F5EFE4',
      edgeOpacity: 0.27,
      underlayOpacity: 0.13,
      underlayPadding: '5px',
      focusBorder: '#B45309',
      focusUnderlay: '#D97706',
      dimNodeOpacity: 0.2,
      groupColors: {
        g_people: '#2E7D9B',
        g_study: '#7C5BA6',
        g_work: '#C27D38',
        g_health: '#3A8767',
        g_time: '#2E8B84',
        g_action: '#C2555A',
        g_mind: '#A85587',
        g_quality: '#CC6B3A',
        g_pronoun: '#5669A8',
        g_grammar: '#6E7A85',
      },
    },
  },
]

export const THEME_MAP: Record<ThemeMode, ThemeConfig> = Object.fromEntries(
  THEME_LIST.map((t) => [t.id, t])
) as Record<ThemeMode, ThemeConfig>

export function getThemeConfig(theme: ThemeMode): ThemeConfig {
  return THEME_MAP[theme] ?? THEME_MAP.onedark
}

export function resolveGroupColor(groupId: string, defaultColor: string, theme: ThemeMode): string {
  return getThemeConfig(theme).graph.groupColors?.[groupId] ?? defaultColor
}
