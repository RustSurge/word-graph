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
    /** Optional per-group color harmonization for specialized themes */
    groupColors?: Record<string, string>
  }
}

export const THEME_LIST: ThemeConfig[] = [
  {
    id: 'midnight',
    name: '星空深蓝',
    desc: '默认午夜星云',
    isDark: true,
    swatch: '#38BDF8',
    swatchRing: '#0B1020',
    canvasClass: 'canvas-midnight',
    pageTextClass: 'text-slate-100',
    panelClass: 'bg-slate-900/82 border-slate-700/70 text-slate-100',
    panelSolidClass: 'bg-slate-900/95 border-slate-700/80 text-slate-100',
    mutedTextClass: 'text-slate-400',
    subtleBgClass: 'bg-slate-800/70',
    hoverBgClass: 'hover:bg-slate-800',
    borderClass: 'border-slate-700/70',
    accentBtnClass: 'bg-indigo-500 text-white',
    accentSoftClass: 'bg-indigo-500/20 text-indigo-300',
    graph: {
      baseNodeHex: '#11182C',
      baseBorderHex: '#1E293B',
      nodeTintRatio: 0.16,
      borderTintRatio: 0.56,
      nodeText: '#E8EEF8',
      centerMode: 'luminous',
      groupBgAlpha: 0.055,
      groupBorderAlpha: 0.24,
      groupLabelBg: '#0D1326',
      edgeOpacity: 0.24,
      underlayOpacity: 0.24,
      underlayPadding: '7px',
      focusBorder: '#FDE047',
      focusUnderlay: '#FDE047',
      dimNodeOpacity: 0.14,
    },
  },
  {
    id: 'porcelain',
    name: '极简浅白',
    desc: '清爽瓷白画布',
    isDark: false,
    swatch: '#6366F1',
    swatchRing: '#F6F8FC',
    canvasClass: 'canvas-porcelain',
    pageTextClass: 'text-slate-900',
    panelClass: 'bg-white/90 border-slate-200/90 text-slate-900',
    panelSolidClass: 'bg-white/96 border-slate-200 text-slate-900',
    mutedTextClass: 'text-slate-500',
    subtleBgClass: 'bg-slate-100/80',
    hoverBgClass: 'hover:bg-slate-100',
    borderClass: 'border-slate-200',
    accentBtnClass: 'bg-indigo-600 text-white',
    accentSoftClass: 'bg-indigo-500/12 text-indigo-600',
    graph: {
      baseNodeHex: '#FFFFFF',
      baseBorderHex: '#CBD5E1',
      nodeTintRatio: 0.1,
      borderTintRatio: 0.62,
      nodeText: '#1E293B',
      centerMode: 'jewel',
      groupBgAlpha: 0.065,
      groupBorderAlpha: 0.24,
      groupLabelBg: '#F6F8FC',
      edgeOpacity: 0.26,
      underlayOpacity: 0.15,
      underlayPadding: '6px',
      focusBorder: '#D97706',
      focusUnderlay: '#F59E0B',
      dimNodeOpacity: 0.18,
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
      nodeTintRatio: 0.12,
      borderTintRatio: 0.58,
      nodeText: '#292524',
      centerMode: 'jewel',
      groupBgAlpha: 0.075,
      groupBorderAlpha: 0.28,
      groupLabelBg: '#F5EFE4',
      edgeOpacity: 0.28,
      underlayOpacity: 0.14,
      underlayPadding: '6px',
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
  {
    id: 'forest',
    name: '森系护眼',
    desc: '沉静松林墨绿',
    isDark: true,
    swatch: '#34D399',
    swatchRing: '#0A1612',
    canvasClass: 'canvas-forest',
    pageTextClass: 'text-emerald-50',
    panelClass: 'bg-[#0E1F19]/86 border-emerald-800/60 text-emerald-50',
    panelSolidClass: 'bg-[#0F231C]/96 border-emerald-800/70 text-emerald-50',
    mutedTextClass: 'text-emerald-300/70',
    subtleBgClass: 'bg-emerald-950/75',
    hoverBgClass: 'hover:bg-emerald-900/60',
    borderClass: 'border-emerald-800/60',
    accentBtnClass: 'bg-emerald-500 text-emerald-950',
    accentSoftClass: 'bg-emerald-500/20 text-emerald-300',
    graph: {
      baseNodeHex: '#10221C',
      baseBorderHex: '#1E3A31',
      nodeTintRatio: 0.17,
      borderTintRatio: 0.54,
      nodeText: '#E6F7F0',
      centerMode: 'luminous',
      groupBgAlpha: 0.06,
      groupBorderAlpha: 0.25,
      groupLabelBg: '#0B1814',
      edgeOpacity: 0.24,
      underlayOpacity: 0.22,
      underlayPadding: '7px',
      focusBorder: '#FDE047',
      focusUnderlay: '#FDE047',
      dimNodeOpacity: 0.15,
      groupColors: {
        g_people: '#5EEAD4',
        g_study: '#A3E635',
        g_work: '#FCD34D',
        g_health: '#34D399',
        g_time: '#67E8F9',
        g_action: '#FCA5A5',
        g_mind: '#C4B5FD',
        g_quality: '#FDBA74',
        g_pronoun: '#86EFAC',
        g_grammar: '#94B8AE',
      },
    },
  },
  {
    id: 'cyber',
    name: '赛博霓虹',
    desc: '高对比暗紫光晕',
    isDark: true,
    swatch: '#F43F5E',
    swatchRing: '#0A0618',
    canvasClass: 'canvas-cyber',
    pageTextClass: 'text-fuchsia-50',
    panelClass: 'bg-[#120B26]/86 border-fuchsia-500/30 text-fuchsia-50',
    panelSolidClass: 'bg-[#150D2E]/96 border-fuchsia-500/35 text-fuchsia-50',
    mutedTextClass: 'text-violet-300/75',
    subtleBgClass: 'bg-violet-950/70',
    hoverBgClass: 'hover:bg-violet-900/55',
    borderClass: 'border-fuchsia-500/25',
    accentBtnClass: 'bg-fuchsia-500 text-white',
    accentSoftClass: 'bg-fuchsia-500/20 text-fuchsia-300',
    graph: {
      baseNodeHex: '#140D2B',
      baseBorderHex: '#2E1A5C',
      nodeTintRatio: 0.18,
      borderTintRatio: 0.72,
      nodeText: '#F5F3FF',
      centerMode: 'neon',
      groupBgAlpha: 0.065,
      groupBorderAlpha: 0.34,
      groupLabelBg: '#0D071E',
      edgeOpacity: 0.32,
      underlayOpacity: 0.34,
      underlayPadding: '9px',
      focusBorder: '#22D3EE',
      focusUnderlay: '#22D3EE',
      dimNodeOpacity: 0.13,
      groupColors: {
        g_people: '#00E5FF',
        g_study: '#C084FC',
        g_work: '#FFE600',
        g_health: '#00FF9D',
        g_time: '#2DD4BF',
        g_action: '#FF3D7F',
        g_mind: '#FF4DFF',
        g_quality: '#FF8A00',
        g_pronoun: '#6366F1',
        g_grammar: '#A5B4FC',
      },
    },
  },
]

export const THEME_MAP: Record<ThemeMode, ThemeConfig> = Object.fromEntries(
  THEME_LIST.map((t) => [t.id, t])
) as Record<ThemeMode, ThemeConfig>

export function getThemeConfig(theme: ThemeMode): ThemeConfig {
  return THEME_MAP[theme] ?? THEME_MAP.midnight
}

export function resolveGroupColor(groupId: string, defaultColor: string, theme: ThemeMode): string {
  return getThemeConfig(theme).graph.groupColors?.[groupId] ?? defaultColor
}
