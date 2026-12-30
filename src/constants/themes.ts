import type { PosMeaningItem, ThemeMode } from '../types/vocab'

export interface ThemeConfig {
  id: ThemeMode
  name: string
  nameEn: string
  desc: string
  isDark: boolean
  /** Unified theme accent hex */
  swatch: string
  /** Canvas surface preview hex */
  swatchRing: string
  canvasClass: string
  pageTextClass: string
  /** 3-tier UI surface classes */
  panelClass: string
  panelSolidClass: string
  mutedTextClass: string
  subtleBgClass: string
  hoverBgClass: string
  borderClass: string
  accentBtnClass: string
  accentSoftClass: string
  /** Cytoscape canvas tuning (neutral regular nodes, OKLCH-uniform group accents) */
  graph: {
    baseNodeHex: string
    baseBorderHex: string
    nodeText: string
    centerText: string
    groupBgAlpha: number
    groupBorderAlpha: number
    groupLabelBg: string
    edgeNeutral: string
    edgeOpacity: number
    underlayOpacity: number
    underlayPadding: string
    focusBorder: string
    focusUnderlay: string
    dimNodeOpacity: number
    groupColors: Record<string, string>
  }
}

export const DEFAULT_THEME: ThemeMode = 'mist'

export const THEME_LIST: ThemeConfig[] = [
  {
    id: 'mist',
    name: '雾白',
    nameEn: 'Mist',
    desc: '日间主力 · 清澈低噪',
    isDark: false,
    swatch: '#315DD4',
    swatchRing: '#EDF1F7',
    canvasClass: 'canvas-mist',
    pageTextClass: 'text-[#1A2130]',
    panelClass:
      'bg-white/92 border-[#E2E7F0] text-[#1A2130] shadow-[0_2px_12px_rgba(15,23,42,0.05),0_1px_2px_rgba(15,23,42,0.03)]',
    panelSolidClass:
      'bg-white/98 border-[#DCE2EC] text-[#1A2130] shadow-[0_12px_32px_rgba(15,23,42,0.08),0_1px_3px_rgba(15,23,42,0.04)]',
    mutedTextClass: 'text-[#667085]',
    subtleBgClass: 'bg-[#EFF2F7]/85',
    hoverBgClass: 'hover:bg-[#E9EEF6]',
    borderClass: 'border-[#E2E7F0]',
    accentBtnClass: 'bg-[#315DD4] text-white',
    accentSoftClass: 'bg-[#315DD4]/10 text-[#2850BE]',
    graph: {
      baseNodeHex: '#FFFFFF',
      baseBorderHex: '#CBD5E1',
      nodeText: '#1A2130',
      centerText: '#FFFFFF',
      groupBgAlpha: 0.065,
      groupBorderAlpha: 0.42,
      groupLabelBg: '#EDF1F7',
      edgeNeutral: '#94A3B8',
      edgeOpacity: 0.45,
      underlayOpacity: 0.14,
      underlayPadding: '5px',
      focusBorder: '#315DD4',
      focusUnderlay: '#315DD4',
      dimNodeOpacity: 0.26,
      // OKLCH L=0.54, perceptual-uniform sRGB-in-gamut group accents (grammar/time-func = neutral)
      groupColors: {
        g_people: '#366DBE',
        g_study: '#7E57B1',
        g_work: '#976202',
        g_health: '#2A824A',
        g_time: '#127E83',
        g_action: '#B14648',
        g_mind: '#A44882',
        g_quality: '#AD5010',
        g_pronoun: '#19799B',
        g_grammar: '#66707D',
        // Deck 02 (507 words · 12 groups)
        g2_society: '#366DBE',
        g2_academic: '#7E57B1',
        g2_career: '#976202',
        g2_economy: '#AD5010',
        g2_digital: '#19799B',
        g2_medical: '#2A824A',
        g2_nature: '#647920',
        g2_feeling: '#A44882',
        g2_action: '#B14648',
        g2_thinking: '#6163BB',
        g2_quality: '#127E83',
        g2_time: '#66707D',
        // 14-hue OKLCH palette slots for Oxford CEFR decks (A1 / A2 / ...)
        slot_blue: '#366DBE',
        slot_purple: '#7E57B1',
        slot_amber: '#976202',
        slot_emerald: '#2A824A',
        slot_teal: '#127E83',
        slot_crimson: '#B14648',
        slot_magenta: '#A44882',
        slot_orange: '#AD5010',
        slot_sky: '#19799B',
        slot_slate: '#66707D',
        slot_olive: '#647920',
        slot_indigo: '#6163BB',
        slot_coral: '#B54566',
        slot_plum: '#8F4796',
      },
    },
  },
  {
    id: 'midnight',
    name: '墨夜',
    nameEn: 'Midnight',
    desc: '夜间主力 · 深邃克制',
    isDark: true,
    swatch: '#86A4F7',
    swatchRing: '#0B0E14',
    canvasClass: 'canvas-midnight',
    pageTextClass: 'text-[#E8ECF3]',
    panelClass:
      'bg-[#161B24]/92 border-[#252D3B] text-[#E8ECF3] shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_8px_24px_rgba(0,0,0,0.36)]',
    panelSolidClass:
      'bg-[#161B24]/98 border-[#2A3343] text-[#E8ECF3] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_14px_36px_rgba(0,0,0,0.48)]',
    mutedTextClass: 'text-[#8A94A6]',
    subtleBgClass: 'bg-[#1D2330]/90',
    hoverBgClass: 'hover:bg-[#232B3B]',
    borderClass: 'border-[#252D3B]',
    accentBtnClass: 'bg-[#86A4F7] text-[#0F1218]',
    accentSoftClass: 'bg-[#86A4F7]/15 text-[#9BB4FA]',
    graph: {
      baseNodeHex: '#1A2230',
      baseBorderHex: '#323D52',
      nodeText: '#E8ECF3',
      centerText: '#0F1218',
      groupBgAlpha: 0.08,
      groupBorderAlpha: 0.42,
      groupLabelBg: '#0B0E14',
      edgeNeutral: '#526078',
      edgeOpacity: 0.5,
      underlayOpacity: 0.18,
      underlayPadding: '5px',
      focusBorder: '#86A4F7',
      focusUnderlay: '#86A4F7',
      dimNodeOpacity: 0.22,
      // OKLCH L=0.75, perceptual-uniform sRGB-in-gamut group accents (grammar/time-func = neutral)
      groupColors: {
        g_people: '#7BAFFC',
        g_study: '#BD9AF0',
        g_work: '#DFA04B',
        g_health: '#6CC586',
        g_time: '#5AC0C6',
        g_action: '#F38C8A',
        g_mind: '#E58DC1',
        g_quality: '#EE9465',
        g_pronoun: '#5DBBE2',
        g_grammar: '#8E99A8',
        // Deck 02 (507 words · 12 groups)
        g2_society: '#7BAFFC',
        g2_academic: '#BD9AF0',
        g2_career: '#DFA04B',
        g2_economy: '#EE9465',
        g2_digital: '#5DBBE2',
        g2_medical: '#6CC586',
        g2_nature: '#A2BA64',
        g2_feeling: '#E58DC1',
        g2_action: '#F38C8A',
        g2_thinking: '#9FA5F9',
        g2_quality: '#5AC0C6',
        g2_time: '#8E99A8',
        // 14-hue OKLCH palette slots
        slot_blue: '#7BAFFC',
        slot_purple: '#BD9AF0',
        slot_amber: '#DFA04B',
        slot_emerald: '#6CC586',
        slot_teal: '#5AC0C6',
        slot_crimson: '#F38C8A',
        slot_magenta: '#E58DC1',
        slot_orange: '#EE9465',
        slot_sky: '#5DBBE2',
        slot_slate: '#8E99A8',
        slot_olive: '#A2BA64',
        slot_indigo: '#9FA5F9',
        slot_coral: '#F288A4',
        slot_plum: '#CF8FD6',
      },
    },
  },
  {
    id: 'parchment',
    name: '暖纸',
    nameEn: 'Parchment',
    desc: '护眼阅读 · 温润纸感',
    isDark: false,
    swatch: '#AB572A',
    swatchRing: '#EFE7D8',
    canvasClass: 'canvas-parchment',
    pageTextClass: 'text-[#2A241C]',
    panelClass:
      'bg-[#FBF7EE]/94 border-[#E0D6C3] text-[#2A241C] shadow-[0_2px_12px_rgba(62,48,30,0.05),0_1px_2px_rgba(62,48,30,0.03)]',
    panelSolidClass:
      'bg-[#FCF9F2]/98 border-[#D8CCB6] text-[#2A241C] shadow-[0_12px_30px_rgba(62,48,30,0.08),0_1px_3px_rgba(62,48,30,0.04)]',
    mutedTextClass: 'text-[#7A6E5D]',
    subtleBgClass: 'bg-[#EFE7D6]/85',
    hoverBgClass: 'hover:bg-[#E8DEC9]',
    borderClass: 'border-[#E0D6C3]',
    accentBtnClass: 'bg-[#AB572A] text-[#FBF7EE]',
    accentSoftClass: 'bg-[#AB572A]/11 text-[#964920]',
    graph: {
      baseNodeHex: '#FCF9F2',
      baseBorderHex: '#D4C6AD',
      nodeText: '#2A241C',
      centerText: '#FBF7EE',
      groupBgAlpha: 0.07,
      groupBorderAlpha: 0.42,
      groupLabelBg: '#EFE7D8',
      edgeNeutral: '#A3947E',
      edgeOpacity: 0.48,
      underlayOpacity: 0.13,
      underlayPadding: '5px',
      focusBorder: '#AB572A',
      focusUnderlay: '#AB572A',
      dimNodeOpacity: 0.26,
      // OKLCH L=0.53, low-chroma editorial ink accents (grammar/time-func = neutral warm gray)
      groupColors: {
        g_people: '#446CA8',
        g_study: '#775C9E',
        g_work: '#916016',
        g_health: '#357D4D',
        g_time: '#25797E',
        g_action: '#A05150',
        g_mind: '#95517B',
        g_quality: '#9C5731',
        g_pronoun: '#2B7592',
        g_grammar: '#75695F',
        // Deck 02 (507 words · 12 groups)
        g2_society: '#446CA8',
        g2_academic: '#775C9E',
        g2_career: '#916016',
        g2_economy: '#9C5731',
        g2_digital: '#2B7592',
        g2_medical: '#357D4D',
        g2_nature: '#637431',
        g2_feeling: '#95517B',
        g2_action: '#A05150',
        g2_thinking: '#6164A4',
        g2_quality: '#25797E',
        g2_time: '#75695F',
        // 14-hue OKLCH palette slots
        slot_blue: '#446CA8',
        slot_purple: '#775C9E',
        slot_amber: '#916016',
        slot_emerald: '#357D4D',
        slot_teal: '#25797E',
        slot_crimson: '#A05150',
        slot_magenta: '#95517B',
        slot_orange: '#9C5731',
        slot_sky: '#2B7592',
        slot_slate: '#75695F',
        slot_olive: '#637431',
        slot_indigo: '#6164A4',
        slot_coral: '#9F4F67',
        slot_plum: '#844E8B',
      },
    },
  },
]

export const THEME_MAP: Record<ThemeMode, ThemeConfig> = Object.fromEntries(
  THEME_LIST.map((t) => [t.id, t])
) as Record<ThemeMode, ThemeConfig>

export function getThemeConfig(theme: ThemeMode): ThemeConfig {
  return THEME_MAP[theme] ?? THEME_MAP[DEFAULT_THEME]
}

const SEMANTIC_SLOT_MAP: Record<string, string> = {
  people: 'slot_blue',
  society: 'slot_indigo',
  school: 'slot_purple',
  culture: 'slot_plum',
  leisure: 'slot_plum',
  work: 'slot_amber',
  home: 'slot_orange',
  appearance: 'slot_coral',
  food: 'slot_emerald',
  nature: 'slot_olive',
  travel: 'slot_sky',
  sport: 'slot_teal',
  time: 'slot_teal',
  tech: 'slot_indigo',
  action: 'slot_crimson',
  quality: 'slot_magenta',
  links: 'slot_slate',
  feeling: 'slot_magenta',
  thinking: 'slot_indigo',
  health: 'slot_emerald',
  politics: 'slot_purple',
  law: 'slot_teal',
  security: 'slot_crimson',
  life: 'slot_coral',
  business: 'slot_orange',
  finance: 'slot_olive',
  computing: 'slot_blue',
  science: 'slot_teal',
  inquiry: 'slot_purple',
  advance: 'slot_emerald',
  control: 'slot_crimson',
  scale: 'slot_sky',
  family: 'slot_blue',
  greet: 'slot_emerald',
  feel: 'slot_magenta',
  verb: 'slot_crimson',
  pronoun: 'slot_sky',
  link: 'slot_slate',
  room: 'slot_orange',
  item: 'slot_indigo',
  kitchen: 'slot_olive',
  dining: 'slot_amber',
  body: 'slot_coral',
  state: 'slot_magenta',
  routine: 'slot_sky',
  clothes: 'slot_coral',
  style: 'slot_plum',
  city: 'slot_blue',
  transport: 'slot_sky',
  direction: 'slot_teal',
  trip: 'slot_emerald',
  move: 'slot_crimson',
  study: 'slot_blue',
  money: 'slot_olive',
  talk: 'slot_coral',
  think: 'slot_teal',
  logic: 'slot_slate',
  media: 'slot_plum',
  char: 'slot_coral',
  eco: 'slot_emerald',
  act: 'slot_crimson',
  rhythm: 'slot_slate',
  team: 'slot_blue',
  ops: 'slot_indigo',
  market: 'slot_orange',
  exec: 'slot_crimson',
  comm: 'slot_sky',
  qual: 'slot_amber',
  rel: 'slot_blue',
  mood: 'slot_magenta',
  edu: 'slot_purple',
  art: 'slot_amber',
  eval: 'slot_teal',
  sci: 'slot_blue',
  eng: 'slot_indigo',
  med: 'slot_emerald',
  diet: 'slot_olive',
  build: 'slot_orange',
  cog: 'slot_purple',
  prec: 'slot_teal',
  soc: 'slot_blue',
  gov: 'slot_purple',
  sec: 'slot_crimson',
  debate: 'slot_orange',
  probe: 'slot_indigo',
  pros: 'slot_magenta',
  conn: 'slot_slate',
  geo: 'slot_olive',
  voyage: 'slot_sky',
  era: 'slot_amber',
  macro: 'slot_purple',
  sum: 'slot_slate',
}

const GROUP_SLOT_OVERRIDES: Record<string, string> = {
  gb1_society: 'slot_purple',
  gb2a_leisure: 'slot_sky',
  gb2a_thinking: 'slot_teal',
  gb2b_thinking: 'slot_purple',
  gb2b_sport: 'slot_emerald',
  sa1_life: 'slot_orange',
  sa3_scale: 'slot_amber',
  sb2_media: 'slot_sky',
  sb3_item: 'slot_amber',
}

export function resolveGroupColor(groupId: string | undefined, defaultColor: string, theme: ThemeMode): string {
  if (!groupId) return defaultColor
  const colors = getThemeConfig(theme).graph.groupColors
  if (colors[groupId]) return colors[groupId]
  const overrideSlot = GROUP_SLOT_OVERRIDES[groupId]
  if (overrideSlot && colors[overrideSlot]) return colors[overrideSlot]
  const suffix = groupId.replace(/^(?:g|sa|sb)[a-z0-9]*_/, '')
  const slotKey = SEMANTIC_SLOT_MAP[suffix]
  if (slotKey && colors[slotKey]) return colors[slotKey]
  return defaultColor
}

export type PosCategory = 'noun' | 'verb' | 'adj' | 'adv' | 'func'

export const POS_LEGEND_ITEMS: ReadonlyArray<{
  key: PosCategory
  label: string
  abbr: string
  detail: string
}> = [
  { key: 'noun', label: '名词', abbr: 'n.', detail: '名词、不可数名词、动名词 (n.)' },
  { key: 'verb', label: '动词', abbr: 'v.', detail: '动词、系动词、助动词、情态动词 (v. / aux. / modal v.)' },
  { key: 'adj', label: '形容词', abbr: 'adj.', detail: '形容词、比较级、最高级 (adj.)' },
  { key: 'adv', label: '副词', abbr: 'adv.', detail: '副词、频率副词、疑问副词 (adv.)' },
  {
    key: 'func',
    label: '虚词',
    abbr: 'prep./conj./pron./art./det.',
    detail: '介词、连词、代词、冠词、限定词 (prep. / conj. / pron. / art. / det.)',
  },
]

export function formatPosAbbr(posText: string): string {
  if (!posText) return ''
  // Strip parenthetical explanations like （过去分词/过去式） before splitting on '/'
  const cleaned = posText.replace(/[（(][^）)]*[）)]/g, '')
  const parts = cleaned.split(/[\/／]/).map((p) => p.trim()).filter(Boolean)
  const mapped: string[] = []

  const pushUnique = (abbr: string) => {
    if (!mapped.includes(abbr)) mapped.push(abbr)
  }

  for (const part of parts) {
    const lowerPart = part.toLowerCase()
    if (lowerPart === 'infinitive marker') {
      pushUnique('inf.')
      continue
    }
    if (lowerPart === 'modal') {
      pushUnique('modal v.')
      continue
    }
    if (/^[A-Za-z.\s-]+$/.test(part)) {
      pushUnique(part)
      continue
    }
    if (part.includes('动名词') || part.includes('现在分词')) {
      pushUnique('v-ing')
    } else if (part.includes('过去分词')) {
      pushUnique('v-ed')
    } else if (part.includes('分词')) {
      pushUnique(/v\.?-?ed\b/i.test(posText) ? 'v-ed' : 'v-ing')
    } else if (part.includes('情态动词') || part.includes('情态短语')) {
      pushUnique('modal v.')
    } else if (part.includes('助动词')) {
      pushUnique('aux.')
    } else if (part.includes('不定式')) {
      pushUnique('inf.')
    } else if (part.includes('感叹词')) {
      pushUnique('int.')
    } else if (part.includes('小品词')) {
      pushUnique('part.')
    } else if (part.includes('代词')) {
      pushUnique('pron.')
    } else if (part.includes('冠词')) {
      pushUnique('art.')
    } else if (part.includes('限定词')) {
      pushUnique('det.')
    } else if (part.includes('介词')) {
      pushUnique('prep.')
    } else if (part.includes('连词')) {
      pushUnique('conj.')
    } else if (part.includes('数词') || part.includes('序数词')) {
      pushUnique('num.')
    } else if (part.includes('形容词')) {
      pushUnique('adj.')
    } else if (part.includes('副词')) {
      pushUnique('adv.')
    } else if (part.includes('动词') || part.includes('系动词')) {
      pushUnique('v.')
    } else if (part.includes('名词') || part.includes('称谓') || part.includes('缩写')) {
      pushUnique('n.')
    } else {
      pushUnique(part)
    }
  }

  return mapped.length > 0 ? mapped.join(' / ') : posText
}

/** Shared POS-aligned dictionary row resolver used by WordCardHeader and Essay hover popover */
export function resolveMeaningRows(
  meanings?: PosMeaningItem[],
  fallbackPos?: string,
  fallbackMeaning?: string
): PosMeaningItem[] {
  if (meanings && meanings.length > 0) {
    return meanings.map((item) => ({
      pos: item.pos ? formatPosAbbr(item.pos) : '',
      def: item.def.replace(/;\s*/g, '；'),
    }))
  }
  if (!fallbackMeaning) return []
  return [
    {
      pos: fallbackPos ? formatPosAbbr(fallbackPos).split(' / ')[0] : '',
      def: fallbackMeaning.replace(/;\s*/g, '；'),
    },
  ]
}

const POS_TO_GROUP_KEY: Record<PosCategory, string> = {
  noun: 'g_people',
  verb: 'g_action',
  adj: 'g_health',
  adv: 'g_work',
  func: 'g_grammar',
}

export function classifyPosCategory(posText: string | undefined): PosCategory {
  if (!posText) return 'func'
  const s = posText.trim()
  const lower = s.toLowerCase()

  if (
    s.includes('代词') ||
    s.includes('介词') ||
    s.includes('连词') ||
    s.includes('冠词') ||
    s.includes('限定词') ||
    s.includes('不定式') ||
    s.includes('小品词') ||
    s.includes('感叹词') ||
    s.includes('固定短语') ||
    s.includes('数词') ||
    /\b(pron|prep|conj|art|det|num|inf|part|int)\b/.test(lower)
  ) {
    return 'func'
  }
  if (s.includes('动名词')) return 'noun'
  if (s.includes('形容词') || /\badj\b/.test(lower)) return 'adj'
  if (s.includes('副词') || /\badv\b/.test(lower)) return 'adv'
  if (
    s.includes('动词') ||
    s.includes('分词') ||
    s.includes('助动词') ||
    s.includes('系动词') ||
    s.includes('情态短语') ||
    /\b(v|vi|vt|aux|modal|v-ing|v-ed)\b/.test(lower)
  ) {
    return 'verb'
  }
  if (s.includes('名词') || /\bn\b/.test(lower)) return 'noun'
  return 'func'
}

export function resolvePosColor(category: PosCategory, theme: ThemeMode): string {
  const cfg = getThemeConfig(theme)
  return cfg.graph.groupColors[POS_TO_GROUP_KEY[category]] ?? cfg.swatch
}
