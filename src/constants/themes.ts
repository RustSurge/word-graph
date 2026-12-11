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
      // Authentic Atom / JetBrains One Dark syntax accents
      groupColors: {
        g_people: '#61AFEF',  // One Dark Blue
        g_study: '#C678DD',   // One Dark Purple
        g_work: '#E5C07B',    // One Dark Chalk Yellow
        g_health: '#98C379',  // One Dark Green
        g_time: '#56B6C2',    // One Dark Cyan
        g_action: '#E06C75',  // One Dark Coral Red
        g_mind: '#D19A66',    // One Dark Soft Orange
        g_quality: '#E89B72', // Warm Peach
        g_pronoun: '#89A4F5', // Soft Periwinkle
        g_grammar: '#9DA5B4', // Calm Cool Gray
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
        g_people: '#5CCFE6',  // Oceanic Sky
        g_study: '#C3A6FF',   // Soft Violet
        g_work: '#FFCC66',    // Warm Sand Gold
        g_health: '#87D37C',  // Oceanic Sage Green
        g_time: '#64D2C4',    // Seafoam Teal
        g_action: '#F28779',  // Muted Coral
        g_mind: '#E091C8',    // Soft Orchid
        g_quality: '#FFA759', // Soft Apricot
        g_pronoun: '#7AA2F7', // Calm Ocean Blue
        g_grammar: '#8DA3B2', // Mist Slate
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
        g_people: '#82AAFF',  // Storm Blue
        g_study: '#C792EA',   // Palenight Purple
        g_work: '#FFCB6B',    // Soft Amber
        g_health: '#C3E88D',  // Soft Lime Mint
        g_time: '#89DDFF',    // Ice Cyan
        g_action: '#F07178',  // Soft Rose
        g_mind: '#E298D4',    // Lavender Pink
        g_quality: '#F78C6C', // Warm Terracotta
        g_pronoun: '#9AA7FF', // Periwinkle
        g_grammar: '#959DCB', // Storm Mist
      },
    },
  },
  {
    id: 'gerry-light',
    name: 'Gerry Light',
    desc: '清爽极简亮色',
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
      // Authentic One Light / Gerry Light crisp ink accents
      groupColors: {
        g_people: '#4078F2',  // One Light Blue
        g_study: '#A626A4',   // One Light Purple
        g_work: '#C18401',    // One Light Gold
        g_health: '#50A14F',  // One Light Green
        g_time: '#0184BC',    // One Light Cyan
        g_action: '#E45649',  // One Light Coral
        g_mind: '#B84B92',    // Berry Rose
        g_quality: '#D2691E', // Warm Sienna
        g_pronoun: '#5B6CE6', // Indigo
        g_grammar: '#697587', // Slate Ink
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
