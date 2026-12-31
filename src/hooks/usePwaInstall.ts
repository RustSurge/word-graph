import { useCallback, useSyncExternalStore } from 'react'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[]
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let listenersInitialized = false
const subscribers = new Set<() => void>()

function emitChange() {
  for (const listener of subscribers) listener()
}

export function initPwaInstallListeners() {
  if (listenersInitialized || typeof window === 'undefined') return
  listenersInitialized = true

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    emitChange()
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    emitChange()
  })
}

if (typeof window !== 'undefined') {
  initPwaInstallListeners()
}

function subscribe(listener: () => void): () => void {
  initPwaInstallListeners()
  subscribers.add(listener)
  return () => {
    subscribers.delete(listener)
  }
}

function getSnapshot(): boolean {
  initPwaInstallListeners()
  return deferredPrompt !== null
}

function getServerSnapshot(): boolean {
  return false
}

export function usePwaInstall() {
  const canInstall = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const promptInstall = useCallback(async (): Promise<boolean> => {
    const promptEvent = deferredPrompt
    if (!promptEvent) return false
    deferredPrompt = null
    emitChange()
    try {
      await promptEvent.prompt()
      const choice = await promptEvent.userChoice
      return choice.outcome === 'accepted'
    } catch {
      return false
    }
  }, [])

  return { canInstall, promptInstall }
}
