import type { PosCategory } from '../constants/themes'
import type { EssayDataset } from '../types/essay'
import type { WordProgressMap } from '../types/progress'
import type { VocabNode } from '../types/vocab'

export type ClozeSourceMode = 'plan' | 'new' | 'core'
export type ClozeBlankState = 'idle' | 'correct' | 'wrong' | 'revealed'

export interface ClozeBlankSpec {
  blankKey: string
  sentenceId: string
  wordIndex: number
  expectedSurface: string
  lookupKey: string
  meaningHint: string
  firstLetterHint: string
}

export interface ClozeAnswerEntry {
  value: string
  state: ClozeBlankState
  attempts: number
  hintShown: boolean
}

export interface ClozeTokenInput {
  text: string
  isWord: boolean
  lookupKey?: string
  wordIndex: number
  posCat: PosCategory
}

export function normalizeClozeInput(raw: string): string {
  return raw.trim().toLowerCase().replace(/['’]/g, "'").replace(/\s+/g, ' ')
}

export function isClozeAnswerMatch(userInput: string, expectedSurface: string): boolean {
  const cleaned = normalizeClozeInput(userInput)
  if (!cleaned) return false
  return cleaned === normalizeClozeInput(expectedSurface)
}

export function buildFirstLetterHint(surface: string): string {
  if (!surface) return ''
  let out = ''
  for (let i = 0; i < surface.length; i += 1) {
    const ch = surface[i]
    if (i === 0) {
      out += ch
    } else if (/[A-Za-z]/.test(ch)) {
      out += '_'
    } else {
      out += ch
    }
  }
  return out
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function maskClozeWordsInSentence(sentenceEn: string, words: readonly string[]): string {
  const unique = Array.from(
    new Set(words.map((w) => w.trim()).filter((w) => w.length > 0))
  ).sort((a, b) => b.length - a.length)
  if (unique.length === 0) return sentenceEn
  const alts = unique.map((w) => escapeRegExp(w).replace(/\s+/g, '\\s+')).join('|')
  const regex = new RegExp(`(?<![A-Za-z])(?:${alts})(?![A-Za-z])`, 'gi')
  return sentenceEn.replace(regex, '_____')
}

function conciseMeaningHint(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (trimmed.length <= 16) return trimmed
  const firstClause = trimmed.split(/[;；]/)[0]?.trim() ?? trimmed
  return firstClause.length > 16 ? `${firstClause.slice(0, 15)}…` : firstClause
}

export interface BuildEssayClozeParams {
  sentences: ReadonlyArray<{ id: string }>
  tokensBySentence: Map<string, ClozeTokenInput[]>
  mode: ClozeSourceMode
  progressMap: WordProgressMap
  nodeMap: Map<string, VocabNode>
  hoverMetaMap: Map<string, { summaryMeaning: string }>
  sentenceRoles?: EssayDataset['sentenceRoles']
  /** Optional override set of target word keys for frozen 'new' mode snapshots */
  frozenNewKeys?: ReadonlySet<string> | null
  planSentenceIds?: ReadonlySet<string> | null
  planWordKeys?: ReadonlySet<string> | null
  coreSeed?: number
}

export function buildEssayClozeBlanks({
  sentences,
  tokensBySentence,
  mode,
  progressMap,
  nodeMap,
  hoverMetaMap,
  sentenceRoles,
  frozenNewKeys = null,
  planSentenceIds = null,
  planWordKeys = null,
  coreSeed = 0,
}: BuildEssayClozeParams): {
  blanks: ClozeBlankSpec[]
  blankByKey: Map<string, ClozeBlankSpec>
} {
  const blanks: ClozeBlankSpec[] = []
  const blankByKey = new Map<string, ClozeBlankSpec>()
  const usedCoreWords = new Set<string>()

  const getMeaningHint = (sentenceId: string, lookupKey: string): string => {
    const roleMeaning = sentenceRoles?.[sentenceId]?.[lookupKey]?.meaningInSentence
    if (roleMeaning) return conciseMeaningHint(roleMeaning)
    const metaMeaning = hoverMetaMap.get(lookupKey)?.summaryMeaning
    if (metaMeaning) return conciseMeaningHint(metaMeaning)
    const nodeMeaning = nodeMap.get(lookupKey)?.meaning
    return nodeMeaning ? conciseMeaningHint(nodeMeaning) : ''
  }

  const pushBlank = (sentenceId: string, seg: ClozeTokenInput) => {
    if (!seg.lookupKey) return
    const blankKey = `${sentenceId}:${seg.wordIndex}`
    const spec: ClozeBlankSpec = {
      blankKey,
      sentenceId,
      wordIndex: seg.wordIndex,
      expectedSurface: seg.text,
      lookupKey: seg.lookupKey,
      meaningHint: getMeaningHint(sentenceId, seg.lookupKey),
      firstLetterHint: buildFirstLetterHint(seg.text),
    }
    blanks.push(spec)
    blankByKey.set(blankKey, spec)
  }

  for (let sIdx = 0; sIdx < sentences.length; sIdx += 1) {
    const s = sentences[sIdx]
    const tokens = tokensBySentence.get(s.id) ?? []

    if (mode === 'plan') {
      if (planSentenceIds && planSentenceIds.size > 0 && !planSentenceIds.has(s.id)) {
        continue
      }
      if (!planWordKeys || planWordKeys.size === 0) continue
      const seenInSent = new Set<string>()
      for (const seg of tokens) {
        if (!seg.isWord || !seg.lookupKey) continue
        if (!planWordKeys.has(seg.lookupKey) || seenInSent.has(seg.lookupKey)) continue
        seenInSent.add(seg.lookupKey)
        pushBlank(s.id, seg)
      }
      continue
    }

    if (mode === 'new') {
      const seenInSent = new Set<string>()
      for (const seg of tokens) {
        if (!seg.isWord || !seg.lookupKey) continue
        const isTarget = frozenNewKeys
          ? frozenNewKeys.has(seg.lookupKey)
          : progressMap[seg.lookupKey]?.status === 'new'
        if (!isTarget || seenInSent.has(seg.lookupKey)) continue
        seenInSent.add(seg.lookupKey)
        pushBlank(s.id, seg)
      }
      continue
    }

    // 'core' mode: deterministically pick up to 2 content words per sentence
    const candidates: ClozeTokenInput[] = []
    const seenCandKeys = new Set<string>()
    for (const seg of tokens) {
      if (!seg.isWord || !seg.lookupKey) continue
      if (seg.posCat === 'func') continue
      if (seg.text.length < 4) continue
      if (!nodeMap.has(seg.lookupKey)) continue
      if (seenCandKeys.has(seg.lookupKey)) continue
      seenCandKeys.add(seg.lookupKey)
      candidates.push(seg)
    }

    if (candidates.length === 0) continue
    const fresh = candidates.filter((c) => c.lookupKey && !usedCoreWords.has(c.lookupKey))
    const pool = fresh.length > 0 ? fresh : candidates
    const score = (idx: number) => (sIdx * 31 + idx + coreSeed * 7) % pool.length

    const ranked = pool
      .map((cand, idx) => ({ cand, order: score(idx) }))
      .sort((a, b) => a.order - b.order)
      .slice(0, 2)
      .map((entry) => entry.cand)
      .sort((a, b) => a.wordIndex - b.wordIndex)

    for (const chosen of ranked) {
      if (chosen.lookupKey) usedCoreWords.add(chosen.lookupKey)
      pushBlank(s.id, chosen)
    }
  }

  return { blanks, blankByKey }
}
