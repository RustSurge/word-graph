import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AuthModalMode } from './components/AuthModal'
import type { UserToolbarBundle } from './components/ToolbarUserControls'
import { DEFAULT_DECK_ID, getDeckById, VOCAB_DECKS } from './constants/decks'
import { DEFAULT_THEME, getThemeConfig, THEME_MAP } from './constants/themes'
import { useAuthAndProgress } from './hooks/useAuthAndProgress'
import { useStudyPlan } from './hooks/useStudyPlan'
import { useVocabData } from './hooks/useVocabData'
import { GraphModule } from './modules/graph/GraphModule'
import { downloadProgressBackup } from './services/progressService'
import { stopSpeaking } from './services/vocabService'
import type { AppModule } from './types/essay'
import type { PlanEssayFocus, PlanVocabSession } from './types/plan'
import type { WordLearningStatus } from './types/progress'
import type { ThemeMode } from './types/vocab'

const EssayModule = lazy(() =>
  import('./modules/essay/EssayModule').then((m) => ({ default: m.EssayModule }))
)
const PlanModule = lazy(() =>
  import('./modules/plan/PlanModule').then((m) => ({ default: m.PlanModule }))
)
const VocabBookModal = lazy(() =>
  import('./components/VocabBookModal').then((m) => ({ default: m.VocabBookModal }))
)
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
)
const AboutModal = lazy(() =>
  import('./components/AboutModal').then((m) => ({ default: m.AboutModal }))
)

const THEME_STORAGE_KEY = 'word-graph-theme'
const DECK_STORAGE_KEY = 'word-graph-deck'

const LEGACY_THEME_MAP: Record<string, ThemeMode> = {
  onedark: 'midnight',
  'gerry-oceanic': 'midnight',
  nord: 'midnight',
  'tokyo-night': 'midnight',
  'gruvbox-dark': 'midnight',
  forest: 'midnight',
  cyber: 'midnight',
  'gerry-storm': 'midnight',
  'gerry-light': 'mist',
  'catppuccin-latte': 'mist',
  'everforest-light': 'mist',
  porcelain: 'mist',
  'solarized-light': 'parchment',
  paper: 'parchment',
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved) {
      if (saved in THEME_MAP) return saved as ThemeMode
      if (saved in LEGACY_THEME_MAP) return LEGACY_THEME_MAP[saved]
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_THEME
}

function getInitialDeckId(): string {
  try {
    const saved = localStorage.getItem(DECK_STORAGE_KEY)
    if (saved && VOCAB_DECKS.some((d) => d.id === saved)) {
      return saved
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_DECK_ID
}

export function App() {
  const [activeDeckId, setActiveDeckId] = useState<string>(getInitialDeckId)
  const activeDeck = getDeckById(activeDeckId)

  const { dataset, loading, error, groupMap, nodeMap, groupWordsMap } = useVocabData(
    activeDeck.vocabUrl
  )
  const [activeModule, setActiveModule] = useState<AppModule>('graph')
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)
  const [pendingGraphWordId, setPendingGraphWordId] = useState<string | null>(null)
  const [pendingEssayWordId, setPendingEssayWordId] = useState<string | null>(null)
  // Lazy-mount EssayModule / PlanModule on first visit, then keep mounted to preserve state
  const [essayMounted, setEssayMounted] = useState(false)
  const [planMounted, setPlanMounted] = useState(false)
  const [planEssayFocus, setPlanEssayFocus] = useState<PlanEssayFocus | null>(null)
  const [planVocabSession, setPlanVocabSession] = useState<PlanVocabSession | null>(null)
  const planFocusSeqRef = useRef(0)
  const [authModalMounted, setAuthModalMounted] = useState(false)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login')
  const [aboutModalMounted, setAboutModalMounted] = useState(false)
  const [aboutModalOpen, setAboutModalOpen] = useState(false)
  const [vocabBookMounted, setVocabBookMounted] = useState(false)
  const [vocabBookOpen, setVocabBookOpen] = useState(false)
  const [vocabBookFilter, setVocabBookFilter] = useState<WordLearningStatus | 'all'>('new')
  const authProgress = useAuthAndProgress()
  const studyPlan = useStudyPlan(authProgress.user)

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore storage errors
    }
    const cfg = getThemeConfig(theme)
    document.documentElement.style.backgroundColor = cfg.swatchRing
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cfg.swatchRing)
  }, [theme])

  useEffect(() => {
    try {
      localStorage.setItem(DECK_STORAGE_KEY, activeDeckId)
    } catch {
      // ignore storage errors
    }
  }, [activeDeckId])

  const handleChangeModule = useCallback((mod: AppModule) => {
    stopSpeaking()
    if (mod === 'essay') setEssayMounted(true)
    if (mod === 'plan') setPlanMounted(true)
    setActiveModule(mod)
  }, [])

  const handleChangeDeck = useCallback((nextDeckId: string) => {
    stopSpeaking()
    setActiveDeckId(nextDeckId)
    setPendingGraphWordId(null)
    setPendingEssayWordId(null)
    setPlanEssayFocus(null)
  }, [])

  const handleJumpToGraph = useCallback((nodeId: string) => {
    stopSpeaking()
    setPendingGraphWordId(nodeId)
    setActiveModule('graph')
  }, [])

  const handleJumpToEssay = useCallback((nodeId: string) => {
    stopSpeaking()
    setEssayMounted(true)
    setPendingEssayWordId(nodeId)
    setActiveModule('essay')
  }, [])

  const handleJumpToDeckWord = useCallback(
    (deckId: string, wordId: string, targetModule: AppModule) => {
      stopSpeaking()
      const targetDeck = getDeckById(deckId)
      const resolvedModule: AppModule =
        targetModule === 'essay' && targetDeck.essayUrl ? 'essay' : 'graph'
      if (deckId !== activeDeckId) {
        setActiveDeckId(deckId)
      }
      if (resolvedModule === 'essay') {
        setEssayMounted(true)
        setPendingGraphWordId(null)
        setPendingEssayWordId(wordId)
      } else {
        setPendingEssayWordId(null)
        setPendingGraphWordId(wordId)
      }
      setActiveModule(resolvedModule)
    },
    [activeDeckId]
  )

  const handleClearPendingGraphFocus = useCallback(() => {
    setPendingGraphWordId(null)
  }, [])

  const handleClearPendingEssayFocus = useCallback(() => {
    setPendingEssayWordId(null)
  }, [])

  const handleOpenAuth = useCallback(() => {
    setAuthModalMounted(true)
    setAuthModalMode('login')
    setAuthModalOpen(true)
  }, [])

  const handleOpenChangePassword = useCallback(() => {
    setAuthModalMounted(true)
    setAuthModalMode('password')
    setAuthModalOpen(true)
  }, [])

  const handleOpenAbout = useCallback(() => {
    setAboutModalMounted(true)
    setAboutModalOpen(true)
  }, [])

  const handleOpenVocabBook = useCallback((filter: WordLearningStatus | 'all' = 'new') => {
    stopSpeaking()
    setPlanVocabSession(null)
    setVocabBookFilter(filter)
    setVocabBookMounted(true)
    setVocabBookOpen(true)
  }, [])

  const handleCloseVocabBook = useCallback(() => {
    stopSpeaking()
    setVocabBookOpen(false)
    setPlanVocabSession(null)
  }, [])

  const handleOpenPlanEssay = useCallback((focus: PlanEssayFocus) => {
    stopSpeaking()
    planFocusSeqRef.current += 1
    setActiveDeckId(focus.deckId)
    setPendingGraphWordId(null)
    setPendingEssayWordId(null)
    setPlanEssayFocus({ ...focus, focusId: planFocusSeqRef.current })
    setEssayMounted(true)
    setActiveModule('essay')
  }, [])

  const handleClearPlanFocus = useCallback(() => {
    setPlanEssayFocus(null)
  }, [])

  const handleConsumePlanAutoPlay = useCallback(() => {
    setPlanEssayFocus((prev) =>
      prev && (prev.autoPlay || prev.rate !== undefined)
        ? { ...prev, autoPlay: false, rate: undefined }
        : prev
    )
  }, [])

  const handleBackToPlan = useCallback(() => {
    stopSpeaking()
    setPlanMounted(true)
    setActiveModule('plan')
  }, [])

  const handleStartPlanReviewSession = useCallback((session: PlanVocabSession) => {
    stopSpeaking()
    setPlanVocabSession(session)
    setVocabBookMounted(true)
    setVocabBookOpen(true)
  }, [])

  const handleClearPlanVocabSession = useCallback(() => {
    setPlanVocabSession(null)
  }, [])

  const handleExportProgress = useCallback(() => {
    downloadProgressBackup(authProgress.progressMap, authProgress.user?.username)
  }, [authProgress.progressMap, authProgress.user?.username])

  const userToolbar = useMemo<UserToolbarBundle>(
    () => ({
      user: authProgress.user,
      syncing: authProgress.syncing,
      stats: authProgress.stats,
      onOpenAuth: handleOpenAuth,
      onOpenChangePassword: handleOpenChangePassword,
      onOpenVocabBook: handleOpenVocabBook,
      onOpenAbout: handleOpenAbout,
      onExportProgress: handleExportProgress,
      onImportProgress: authProgress.importProgress,
      onLogout: authProgress.logout,
    }),
    [
      authProgress.user,
      authProgress.syncing,
      authProgress.stats,
      authProgress.importProgress,
      authProgress.logout,
      handleOpenAuth,
      handleOpenChangePassword,
      handleOpenVocabBook,
      handleOpenAbout,
      handleExportProgress,
    ]
  )

  const tCfg = getThemeConfig(theme)
  const moduleLoadingFallback = (
    <div className="w-full h-full flex flex-col items-center justify-center gap-3">
      <div
        className="w-8 h-8 rounded-full border-2 animate-spin"
        style={{ borderColor: tCfg.swatch, borderTopColor: 'transparent' }}
      />
      <p className={`text-xs ${tCfg.mutedTextClass}`}>正在加载板块...</p>
    </div>
  )

  if (loading) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center gap-3 ${tCfg.canvasClass} ${tCfg.pageTextClass}`}
      >
        <div
          className="w-9 h-9 rounded-full border-2 animate-spin"
          style={{ borderColor: tCfg.swatch, borderTopColor: 'transparent' }}
        />
        <p className={`text-sm ${tCfg.mutedTextClass}`}>
          正在加载 {activeDeck.shortSeries}（{activeDeck.wordCount} 词）...
        </p>
      </div>
    )
  }

  if (error || !dataset) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-6 text-center ${tCfg.canvasClass} ${tCfg.pageTextClass}`}
      >
        <p className="text-base font-semibold text-rose-400">加载失败</p>
        <p className={`mt-1 text-sm ${tCfg.mutedTextClass}`}>{error ?? '未找到词库数据'}</p>
      </div>
    )
  }

  return (
    <main
      className={`relative w-full h-full overflow-hidden transition-colors duration-300 ${tCfg.canvasClass} ${tCfg.pageTextClass}`}
    >
      {/* Keep GraphModule mounted per deck so Cytoscape preserves viewport state across tab switches */}
      <div className={activeModule === 'graph' ? 'w-full h-full' : 'hidden'}>
        <GraphModule
          key={activeDeckId}
          dataset={dataset}
          groupMap={groupMap}
          nodeMap={nodeMap}
          groupWordsMap={groupWordsMap}
          activeModule={activeModule}
          activeDeckId={activeDeckId}
          isVisible={activeModule === 'graph'}
          theme={theme}
          pendingFocusWordId={pendingGraphWordId}
          progressMap={authProgress.progressMap}
          userToolbar={userToolbar}
          onToggleWordStatus={authProgress.toggleWordStatus}
          onClearPendingFocus={handleClearPendingGraphFocus}
          onChangeModule={handleChangeModule}
          onChangeDeck={handleChangeDeck}
          onChangeTheme={setTheme}
          onJumpToEssay={activeDeck.essayUrl ? handleJumpToEssay : undefined}
          onJumpToDeckWord={(deckId, wordId) => handleJumpToDeckWord(deckId, wordId, 'graph')}
        />
      </div>

      {/* Keep EssayModule mounted per deck after first visit so reading position & selected word persist */}
      {essayMounted && (
        <div className={activeModule === 'essay' ? 'w-full h-full' : 'hidden'}>
          <Suspense fallback={moduleLoadingFallback}>
            <EssayModule
              key={activeDeckId}
              activeModule={activeModule}
              activeDeckId={activeDeckId}
              isVisible={activeModule === 'essay'}
              theme={theme}
              nodeMap={nodeMap}
              groupMap={groupMap}
              pendingFocusWordId={pendingEssayWordId}
              progressMap={authProgress.progressMap}
              userToolbar={userToolbar}
              onToggleWordStatus={authProgress.toggleWordStatus}
              onSetWordStatus={authProgress.setWordStatus}
              onClearPendingFocus={handleClearPendingEssayFocus}
              onChangeModule={handleChangeModule}
              onChangeDeck={handleChangeDeck}
              onChangeTheme={setTheme}
              onJumpToGraph={handleJumpToGraph}
              onJumpToDeckWord={(deckId, wordId) => handleJumpToDeckWord(deckId, wordId, 'essay')}
              planFocus={planEssayFocus}
              onClearPlanFocus={handleClearPlanFocus}
              onConsumePlanAutoPlay={handleConsumePlanAutoPlay}
              onBackToPlan={handleBackToPlan}
            />
          </Suspense>
        </div>
      )}

      {/* Keep PlanModule mounted after first visit so selected day & filters persist */}
      {planMounted && (
        <div className={activeModule === 'plan' ? 'w-full h-full' : 'hidden'}>
          <Suspense fallback={moduleLoadingFallback}>
            <PlanModule
              activeModule={activeModule}
              theme={theme}
              progressMap={authProgress.progressMap}
              userToolbar={userToolbar}
              planStore={studyPlan.store}
              planSyncing={studyPlan.syncing}
              planSyncNotice={studyPlan.syncNotice}
              onChangeModule={handleChangeModule}
              onChangeTheme={setTheme}
              onToggleWordStatus={authProgress.toggleWordStatus}
              onUpsertPlan={studyPlan.upsertPlan}
              onSelectPlanDeck={studyPlan.selectPlanDeck}
              onToggleCheckin={studyPlan.toggleCheckin}
              onResetPlan={studyPlan.resetPlan}
              onOpenPlanEssay={handleOpenPlanEssay}
              onStartPlanReviewSession={handleStartPlanReviewSession}
              onJumpToDeckWord={handleJumpToDeckWord}
            />
          </Suspense>
        </div>
      )}

      {authModalMounted && (
        <Suspense fallback={null}>
          <AuthModal
            open={authModalOpen}
            initialMode={authModalMode}
            currentUsername={authProgress.user?.username}
            theme={theme}
            guestCount={authProgress.user ? 0 : authProgress.stats.totalCount}
            onClose={() => setAuthModalOpen(false)}
            onLogin={authProgress.login}
            onRegister={authProgress.register}
            onChangePassword={authProgress.changePassword}
          />
        </Suspense>
      )}

      {aboutModalMounted && (
        <Suspense fallback={null}>
          <AboutModal
            open={aboutModalOpen}
            theme={theme}
            onClose={() => setAboutModalOpen(false)}
          />
        </Suspense>
      )}

      {vocabBookMounted && (
        <Suspense fallback={null}>
          <VocabBookModal
            open={vocabBookOpen}
            initialFilter={vocabBookFilter}
            activeDeckId={activeDeckId}
            theme={theme}
            progressMap={authProgress.progressMap}
            planStore={studyPlan.store}
            stats={authProgress.stats}
            scopedSession={planVocabSession}
            onClearScopedSession={handleClearPlanVocabSession}
            onClose={handleCloseVocabBook}
            onToggleWordStatus={authProgress.toggleWordStatus}
            onSetWordStatus={authProgress.setWordStatus}
            onJumpToDeckWord={handleJumpToDeckWord}
            onExportProgress={handleExportProgress}
            onImportProgress={authProgress.importProgress}
          />
        </Suspense>
      )}
    </main>
  )
}

export default App
