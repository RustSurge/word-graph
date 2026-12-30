import { useSyncExternalStore } from 'react'
import { VOCAB_DECKS, type VocabDeck } from '../constants/decks'
import type { WordLearningStatus, WordProgressMap } from '../types/progress'
import type { PosMeaningItem, VocabDataset, VocabGroup, VocabNode } from '../types/vocab'

export interface DeckSearchEntry {
  deck: VocabDeck
  nodes: VocabNode[]
  groupMap: Map<string, VocabGroup>
}

export interface GlobalSearchMatch {
  deck: VocabDeck
  node: VocabNode
  group?: VocabGroup
}

export interface ProgressWordOccurrence {
  deck: VocabDeck
  node: VocabNode
  group?: VocabGroup
}

export interface ResolvedProgressWord {
  wordKey: string
  word: string
  phonetic?: string
  phoneticUs?: string
  phoneticUk?: string
  pos: string
  meaning: string
  meanings?: PosMeaningItem[]
  status: WordLearningStatus
  updatedAt: number
  primaryOccurrence: ProgressWordOccurrence | null
  occurrences: ProgressWordOccurrence[]
}

/**
 * Unified data provider interface.
 * Phase 1: reads static JSON from /data/words-*.json.
 * Phase 2 (6000+ words): swap implementation to Bun + Hono + SQLite REST API
 * without changing any graph or UI components.
 */
export interface VocabDataProvider {
  loadDataset(url?: string): Promise<VocabDataset>
  getCachedDataset(url: string): VocabDataset | null
  getWordDetail?(id: string, url?: string): Promise<VocabNode | null>
  loadAllDecks(): Promise<DeckSearchEntry[]>
}

const DEFAULT_VOCAB_URL = VOCAB_DECKS[0].vocabUrl

class JsonVocabProvider implements VocabDataProvider {
  private readonly defaultUrl: string
  private readonly cache = new Map<string, VocabDataset>()
  private readonly inFlight = new Map<string, Promise<VocabDataset>>()
  private allDecksCache: DeckSearchEntry[] | null = null
  private allDecksPromise: Promise<DeckSearchEntry[]> | null = null

  constructor(defaultUrl = DEFAULT_VOCAB_URL) {
    this.defaultUrl = defaultUrl
  }

  getCachedDataset(url: string): VocabDataset | null {
    return this.cache.get(url) ?? null
  }

  async loadDataset(url = this.defaultUrl): Promise<VocabDataset> {
    const cached = this.cache.get(url)
    if (cached) return cached
    const pending = this.inFlight.get(url)
    if (pending) return pending

    const request = fetch(url)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`加载词库数据失败 (${res.status})`)
        }
        const data = (await res.json()) as VocabDataset
        this.cache.set(url, data)
        return data
      })
      .finally(() => {
        this.inFlight.delete(url)
      })

    this.inFlight.set(url, request)
    return request
  }

  async getWordDetail(id: string, url = this.defaultUrl): Promise<VocabNode | null> {
    const data = await this.loadDataset(url)
    return data.nodes.find((n) => n.id === id) ?? null
  }

  async loadAllDecks(): Promise<DeckSearchEntry[]> {
    if (this.allDecksCache) return this.allDecksCache
    if (this.allDecksPromise) return this.allDecksPromise

    this.allDecksPromise = Promise.all(
      VOCAB_DECKS.map(async (deck) => {
        const dataset = await this.loadDataset(deck.vocabUrl)
        const groupMap = new Map<string, VocabGroup>(dataset.groups.map((g) => [g.id, g]))
        return { deck, nodes: dataset.nodes, groupMap }
      })
    )
      .then((entries) => {
        this.allDecksCache = entries
        return entries
      })
      .catch((err) => {
        this.allDecksPromise = null
        throw err
      })

    return this.allDecksPromise
  }
}

export function searchAcrossDecks(
  entries: DeckSearchEntry[],
  normalizedQuery: string,
  excludeDeckId?: string,
  limit = 20
): GlobalSearchMatch[] {
  const q = normalizedQuery.trim().toLowerCase()
  if (!q) return []

  const exact: GlobalSearchMatch[] = []
  const prefix: GlobalSearchMatch[] = []
  const contains: GlobalSearchMatch[] = []

  for (const entry of entries) {
    if (excludeDeckId && entry.deck.id === excludeDeckId) continue
    for (const node of entry.nodes) {
      const w = node.word.toLowerCase()
      const m = node.meaning.toLowerCase()
      if (w === q) {
        exact.push({ deck: entry.deck, node, group: entry.groupMap.get(node.groupId) })
      } else if (w.startsWith(q)) {
        prefix.push({ deck: entry.deck, node, group: entry.groupMap.get(node.groupId) })
      } else if (w.includes(q) || m.includes(q)) {
        contains.push({ deck: entry.deck, node, group: entry.groupMap.get(node.groupId) })
      }
    }
  }

  return [...exact, ...prefix, ...contains].slice(0, limit)
}

export function resolveProgressWords(
  entries: DeckSearchEntry[],
  progressMap: WordProgressMap,
  preferredDeckId?: string
): ResolvedProgressWord[] {
  const index = new Map<string, ProgressWordOccurrence[]>()

  for (const entry of entries) {
    for (const node of entry.nodes) {
      const occ: ProgressWordOccurrence = {
        deck: entry.deck,
        node,
        group: entry.groupMap.get(node.groupId),
      }
      const key = node.id.toLowerCase()
      const list = index.get(key)
      if (list) {
        list.push(occ)
      } else {
        index.set(key, [occ])
      }
    }
  }

  const resolved: ResolvedProgressWord[] = []
  for (const [wordKey, record] of Object.entries(progressMap)) {
    const occurrences = index.get(wordKey) ?? []
    const preferred = preferredDeckId
      ? occurrences.find((o) => o.deck.id === preferredDeckId)
      : undefined
    const primary = preferred ?? occurrences[0] ?? null

    resolved.push({
      wordKey,
      word: primary?.node.word ?? wordKey,
      phonetic: primary?.node.phonetic,
      phoneticUs: primary?.node.phoneticUs,
      phoneticUk: primary?.node.phoneticUk,
      pos: primary?.node.pos ?? '',
      meaning: primary?.node.meaning ?? '',
      meanings: primary?.node.meanings,
      status: record.status,
      updatedAt: record.updatedAt,
      primaryOccurrence: primary,
      occurrences,
    })
  }

  resolved.sort((a, b) => b.updatedAt - a.updatedAt)
  return resolved
}

export interface DeckMasteryItem {
  deck: VocabDeck
  totalWords: number
  newCount: number
  knownCount: number
  knownPercent: number
}

export interface AllDecksMasterySummary {
  uniqueTotalWords: number
  uniqueNewCount: number
  uniqueKnownCount: number
  decks: DeckMasteryItem[]
}

export function summarizeAllDecksProgress(
  entries: DeckSearchEntry[],
  progressMap: WordProgressMap
): AllDecksMasterySummary {
  const uniqueKeys = new Set<string>()
  let uniqueNewCount = 0
  let uniqueKnownCount = 0

  const decks: DeckMasteryItem[] = entries.map((entry) => {
    let newCount = 0
    let knownCount = 0
    for (const n of entry.nodes) {
      const key = n.id.toLowerCase()
      const status = progressMap[key]?.status
      if (!uniqueKeys.has(key)) {
        uniqueKeys.add(key)
        if (status === 'new') uniqueNewCount += 1
        else if (status === 'known') uniqueKnownCount += 1
      }
      if (status === 'new') newCount += 1
      else if (status === 'known') knownCount += 1
    }
    const totalWords = entry.nodes.length
    const knownPercent = totalWords > 0 ? Math.round((knownCount / totalWords) * 100) : 0
    return { deck: entry.deck, totalWords, newCount, knownCount, knownPercent }
  })

  return {
    uniqueTotalWords: uniqueKeys.size,
    uniqueNewCount,
    uniqueKnownCount,
    decks,
  }
}

export interface MeaningQuizChoice {
  wordKey: string
  word: string
  meaning: string
  isCorrect: boolean
}

export function shuffleItems<T>(list: T[]): T[] {
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function buildMeaningQuizOptions(
  target: ResolvedProgressWord,
  entries: DeckSearchEntry[],
  optionCount = 4
): MeaningQuizChoice[] {
  const targetMeaning = target.meaning.trim()
  if (!targetMeaning || entries.length === 0) return []

  const seenMeanings = new Set<string>([targetMeaning.toLowerCase()])
  const seenKeys = new Set<string>([target.wordKey])
  const sameDeckSamePos: VocabNode[] = []
  const sameDeckOther: VocabNode[] = []
  const otherDecks: VocabNode[] = []

  const primaryDeckId = target.primaryOccurrence?.deck.id
  for (const entry of entries) {
    const isSameDeck = entry.deck.id === primaryDeckId
    for (const node of entry.nodes) {
      const k = node.id.toLowerCase()
      const m = node.meaning.trim()
      if (!m || seenKeys.has(k) || seenMeanings.has(m.toLowerCase())) continue
      if (isSameDeck && node.pos && node.pos === target.pos) {
        sameDeckSamePos.push(node)
      } else if (isSameDeck) {
        sameDeckOther.push(node)
      } else {
        otherDecks.push(node)
      }
    }
  }

  const distractors: MeaningQuizChoice[] = []
  const pools = [shuffleItems(sameDeckSamePos), shuffleItems(sameDeckOther), shuffleItems(otherDecks)]
  for (const pool of pools) {
    for (const node of pool) {
      if (distractors.length >= optionCount - 1) break
      const key = node.id.toLowerCase()
      const m = node.meaning.trim()
      if (seenKeys.has(key) || seenMeanings.has(m.toLowerCase())) continue
      seenKeys.add(key)
      seenMeanings.add(m.toLowerCase())
      distractors.push({
        wordKey: key,
        word: node.word,
        meaning: m,
        isCorrect: false,
      })
    }
    if (distractors.length >= optionCount - 1) break
  }

  return shuffleItems([
    {
      wordKey: target.wordKey,
      word: target.word,
      meaning: targetMeaning,
      isCorrect: true,
    },
    ...distractors,
  ])
}

export const vocabService: VocabDataProvider = new JsonVocabProvider(DEFAULT_VOCAB_URL)

// ==================== Enhanced Pronunciation Controller ====================

export type SpeechAccent = 'us' | 'uk'
export type SpeechRate = 0.75 | 1 | 1.25
export type PlaybackScope = 'all' | 'para' | 'plan'

export const SPEECH_RATE_OPTIONS: readonly SpeechRate[] = [0.75, 1, 1.25]

export interface SpeakOptions {
  rate?: SpeechRate
  forceRestart?: boolean
  onEnd?: () => void
  onError?: (reason?: string) => void
}

const SPEECH_RATE_STORAGE_KEY = 'word-graph-speech-rate'
const SPEECH_ACCENT_STORAGE_KEY = 'word-graph-speech-accent'

export function computeWebSpeechRate(rate: SpeechRate = 1): number {
  return Math.min(2, Math.max(0.5, Number((0.94 * rate).toFixed(2))))
}

export function getNextPlaybackSentenceId(
  playlistIds: readonly string[],
  currentId: string,
  loopSingle: boolean
): string | null {
  if (playlistIds.length === 0) return null
  if (loopSingle && playlistIds.includes(currentId)) return currentId
  const idx = playlistIds.indexOf(currentId)
  if (idx >= 0 && idx + 1 < playlistIds.length) {
    return playlistIds[idx + 1]
  }
  return null
}

export function getPrevPlaybackSentenceId(
  playlistIds: readonly string[],
  currentId: string
): string | null {
  const idx = playlistIds.indexOf(currentId)
  return idx > 0 ? playlistIds[idx - 1] : null
}

export function buildScopedPlaylistIds<T extends { id: string; paraId: string }>(
  items: readonly T[],
  scope: PlaybackScope,
  scopeParaId: string | null,
  scopeSentenceIds?: readonly string[] | null
): string[] {
  if (scope === 'para' && scopeParaId) {
    return items.filter((item) => item.paraId === scopeParaId).map((item) => item.id)
  }
  if (scope === 'plan' && scopeSentenceIds && scopeSentenceIds.length > 0) {
    const allowed = new Set(scopeSentenceIds)
    return items.filter((item) => allowed.has(item.id)).map((item) => item.id)
  }
  return items.map((item) => item.id)
}

export function loadSavedSpeechRate(): SpeechRate {
  if (typeof window === 'undefined') return 1
  try {
    const raw = Number(localStorage.getItem(SPEECH_RATE_STORAGE_KEY))
    if (raw === 0.75 || raw === 1 || raw === 1.25) return raw
  } catch {
    // ignore storage errors
  }
  return 1
}

export function saveSpeechRate(rate: SpeechRate): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(SPEECH_RATE_STORAGE_KEY, String(rate))
  } catch {
    // ignore storage errors
  }
}

export function loadSavedSpeechAccent(): SpeechAccent {
  if (typeof window === 'undefined') return 'us'
  try {
    const raw = localStorage.getItem(SPEECH_ACCENT_STORAGE_KEY)
    if (raw === 'us' || raw === 'uk') return raw
  } catch {
    // ignore storage errors
  }
  return 'us'
}

export function saveSpeechAccent(accent: SpeechAccent): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(SPEECH_ACCENT_STORAGE_KEY, accent)
  } catch {
    // ignore storage errors
  }
}

let activeSpeechKey: string | null = null
let activeAudio: HTMLAudioElement | null = null
let activeUtterance: SpeechSynthesisUtterance | null = null
let pendingTimer: number | null = null
let speechSessionId = 0
const cachedPreferredVoice: Partial<Record<SpeechAccent, SpeechSynthesisVoice | null>> = {}
const speechListeners = new Set<() => void>()

function notifySpeechListeners() {
  for (const listener of speechListeners) {
    listener()
  }
}

function emitSpeechState(nextKey: string | null) {
  if (activeSpeechKey === nextKey) return
  activeSpeechKey = nextKey
  notifySpeechListeners()
}

function subscribeSpeech(listener: () => void) {
  speechListeners.add(listener)
  return () => {
    speechListeners.delete(listener)
  }
}

function getSpeechSnapshot() {
  return activeSpeechKey
}

/** Monotonic session counter incremented on every stopSpeaking() / speakWord() start */
export function getSpeechSessionId(): number {
  return speechSessionId
}

/** Reactive hook returning the key of the currently playing word/sentence/paragraph (or null) */
export function useActiveSpeechKey(): string | null {
  return useSyncExternalStore(subscribeSpeech, getSpeechSnapshot, () => null)
}

/** Reactive hook returning the current speech session counter */
export function useSpeechSessionId(): number {
  return useSyncExternalStore(subscribeSpeech, getSpeechSessionId, () => 0)
}

function pickBestEnglishVoice(accent: SpeechAccent = 'us'): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices()
  if (voices.length === 0) return cachedPreferredVoice[accent] ?? null

  const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  if (enVoices.length === 0) return null

  const targetLang = accent === 'uk' ? 'en-gb' : 'en-us'
  const preferredPatterns =
    accent === 'uk'
      ? [
          /microsoft\s+(sonia|libby|ryan|maisie).*online/i,
          /google\s+uk\s+english/i,
          /daniel|martha|serena|kate/i,
          /george|hazel|susan/i,
        ]
      : [
          /microsoft\s+(aria|jenny|guy|ana).*online/i,
          /google\s+us\s+english/i,
          /samantha/i,
          /alex/i,
          /aria|jenny|zira/i,
        ]

  for (const pattern of preferredPatterns) {
    const match = enVoices.find((v) => pattern.test(v.name))
    if (match) {
      cachedPreferredVoice[accent] = match
      return match
    }
  }

  const regional = enVoices.find((v) => v.lang.toLowerCase() === targetLang) ?? enVoices[0]
  cachedPreferredVoice[accent] = regional
  return regional
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickBestEnglishVoice('us')
  pickBestEnglishVoice('uk')
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    pickBestEnglishVoice('us')
    pickBestEnglishVoice('uk')
  })
}

function stopSpeakingInternal(notify = true): boolean {
  speechSessionId += 1
  if (pendingTimer !== null) {
    window.clearTimeout(pendingTimer)
    pendingTimer = null
  }
  if (activeAudio) {
    activeAudio.onplaying = null
    activeAudio.onended = null
    activeAudio.onerror = null
    activeAudio.pause()
    activeAudio.src = ''
    activeAudio = null
  }
  let hadActiveSynth = false
  if (activeUtterance) {
    hadActiveSynth = true
    activeUtterance.onend = null
    activeUtterance.onerror = null
    activeUtterance = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const synth = window.speechSynthesis
    if (synth.speaking || synth.pending) {
      hadActiveSynth = true
    }
    if (hadActiveSynth) {
      try {
        synth.cancel()
      } catch {
        // ignore synthesis cancel errors
      }
    }
  }
  activeSpeechKey = null
  if (notify) {
    notifySpeechListeners()
  }
  return hadActiveSynth
}

export function stopSpeaking(): void {
  stopSpeakingInternal(true)
}

function speakViaWebSpeech(
  text: string,
  session: number,
  accent: SpeechAccent = 'us',
  options?: SpeakOptions,
  hadActiveSynth = false
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (session === speechSessionId) {
      emitSpeechState(null)
      options?.onError?.('synthesis-unavailable')
    }
    return false
  }

  const synth = window.speechSynthesis
  const wasBusy = synth.speaking || synth.pending
  try {
    if (wasBusy) synth.cancel()
  } catch {
    // ignore
  }

  const start = () => {
    if (session !== speechSessionId) return
    try {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = accent === 'uk' ? 'en-GB' : 'en-US'
      utterance.rate = computeWebSpeechRate(options?.rate ?? 1)
      const voice = pickBestEnglishVoice(accent)
      if (voice) utterance.voice = voice

      // Keep strong reference so Chromium doesn't GC long utterances mid-playback
      activeUtterance = utterance
      const clearUtterance = (failed: boolean, errorReason?: string) => {
        if (session !== speechSessionId) return
        if (activeUtterance) {
          activeUtterance.onend = null
          activeUtterance.onerror = null
          activeUtterance = null
        }
        emitSpeechState(null)
        if (failed) {
          options?.onError?.(errorReason)
        } else {
          options?.onEnd?.()
        }
      }
      utterance.onend = () => clearUtterance(false)
      utterance.onerror = (ev) => clearUtterance(true, ev.error)
      synth.speak(utterance)
    } catch {
      if (session === speechSessionId) {
        if (activeUtterance) {
          activeUtterance.onend = null
          activeUtterance.onerror = null
          activeUtterance = null
        }
        emitSpeechState(null)
        options?.onError?.('synthesis-failed')
      }
    }
  }

  // Chromium occasionally drops utterances invoked synchronously right after cancel()
  if (wasBusy || hadActiveSynth) {
    pendingTimer = window.setTimeout(() => {
      pendingTimer = null
      start()
    }, 45)
  } else {
    start()
  }
  return true
}

const SINGLE_WORD_RE = /^[A-Za-z]+(?:[-'][A-Za-z]+)*$/

/**
 * Play English pronunciation:
 * - Single words try real human dictionary audio (US type=2 / UK type=1) first, falling back seamlessly to Web Speech API.
 * - Sentences/paragraphs use upgraded Web Speech API with best available en-US / en-GB voice.
 * - Clicking the same playing key again toggles playback off unless forceRestart is set.
 */
export function speakWord(
  text: string,
  key?: string,
  accent: SpeechAccent = 'us',
  options?: SpeakOptions
): boolean {
  const clean = text.trim()
  if (!clean || typeof window === 'undefined') return false

  const targetKey = key ?? `${accent}:${clean}`
  if (!options?.forceRestart && activeSpeechKey === targetKey) {
    stopSpeaking()
    return false
  }

  const hadActiveSynth = stopSpeakingInternal(false)
  const session = speechSessionId
  activeSpeechKey = targetKey
  notifySpeechListeners()

  if (SINGLE_WORD_RE.test(clean) && typeof Audio !== 'undefined') {
    const youdaoType = accent === 'uk' ? 1 : 2
    const audio = new Audio(
      `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(clean.toLowerCase())}&type=${youdaoType}`
    )
    audio.playbackRate = options?.rate ?? 1
    activeAudio = audio
    let settled = false

    const fallback = () => {
      if (settled || session !== speechSessionId) return
      settled = true
      if (pendingTimer !== null) {
        window.clearTimeout(pendingTimer)
        pendingTimer = null
      }
      if (activeAudio === audio) {
        activeAudio.onplaying = null
        activeAudio.onended = null
        activeAudio.onerror = null
        activeAudio.pause()
        activeAudio = null
      }
      speakViaWebSpeech(clean, session, accent, options, false)
    }

    // Fast fallback if remote audio hangs on restricted networks
    pendingTimer = window.setTimeout(fallback, 2200)

    audio.onplaying = () => {
      if (pendingTimer !== null) {
        window.clearTimeout(pendingTimer)
        pendingTimer = null
      }
    }
    audio.onended = () => {
      settled = true
      if (session === speechSessionId) {
        activeAudio = null
        emitSpeechState(null)
        options?.onEnd?.()
      }
    }
    audio.onerror = fallback

    const playPromise = audio.play()
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(fallback)
    }
    return true
  }

  return speakViaWebSpeech(clean, session, accent, options, hadActiveSynth)
}
