import { useEffect } from 'react'
import { App as CapApp } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import MapView from './map/MapView'
import Shell from './components/Shell'
import PlannerPanel from './components/PlannerPanel'
import Toolbar from './components/Toolbar'
import SearchBox from './components/SearchBox'
import SelectionBar from './components/SelectionBar'
import LayersMenu from './components/LayersMenu'
import SavedRoutes from './components/SavedRoutes'
import Toast from './components/Toast'
import NavTabs, { RecordingPill } from './components/NavTabs'
import HistoryPanel from './components/HistoryPanel'
import WorkoutPanel from './components/WorkoutPanel'
import Dashboard from './components/Dashboard'
import RecordScreen from './record/RecordScreen'
import { loadDraft, persistDraft, useRoute } from './state/routeStore'
import { useUi } from './state/uiStore'
import { useRecorder } from './record/recorder'
import { isNative } from './record/location'
import { routeFromHash } from './lib/share'
import { openRoute } from './lib/actions'
import { useSync } from './state/syncStore'
import { db } from './db'

async function recoverUnfinished() {
  const open = (await db.workouts.toArray()).filter((w) => w.inProgress).sort((a, b) => b.startedAt - a.startedAt)
  if (!open.length) return
  const [w, ...stale] = open
  for (const s of stale) await db.workouts.update(s.id!, { inProgress: undefined })
  if (confirm(`Ada rekaman "${w.name}" yang belum selesai (${(w.distance / 1000).toFixed(2)} km). Lanjutkan?`)) {
    useRecorder.getState().recover(w)
    useUi.getState().setView('record')
  } else {
    await db.workouts.update(w.id!, { inProgress: undefined })
  }
}

export default function App() {
  const view = useUi((s) => s.view)
  const workoutId = useUi((s) => s.workoutId)

  useEffect(() => {
    const shared = routeFromHash()
    if (shared) {
      history.replaceState(null, '', location.pathname)
      useUi.getState().setView('plan')
      openRoute(shared)
    } else {
      const draft = loadDraft()
      if (draft) useRoute.getState().load(draft, draft.savedId)
    }
    void recoverUnfinished()
    return persistDraft()
  }, [])

  // Android back: go up one screen, or minimize (recording keeps running).
  useEffect(() => {
    if (!isNative) return
    const h = CapApp.addListener('backButton', () => {
      const ui = useUi.getState()
      if (ui.panel) ui.setPanel(null)
      else if (ui.view === 'workout') ui.setView('history')
      else if (ui.view !== 'home') ui.setView('home')
      else void CapApp.minimizeApp()
    })
    return () => void h.then((x) => x.remove())
  }, [])

  // Strava: handle the OAuth redirect, and sync on open / when the app comes back.
  useEffect(() => {
    const { sync, handleCallback } = useSync.getState()
    const onCallback = (url: string) => {
      useUi.getState().setView('history')
      void handleCallback(url)
    }

    if (!isNative && location.search.includes('strava=1')) {
      const url = location.href
      history.replaceState(null, '', location.pathname + location.hash)
      onCallback(url)
    } else {
      void sync(true)
    }

    const onVisible = () => document.visibilityState === 'visible' && void sync(true)
    document.addEventListener('visibilitychange', onVisible)

    const h = isNative
      ? CapApp.addListener('appUrlOpen', ({ url }) => {
          Browser.close().catch(() => {})
          onCallback(url)
        })
      : null

    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      void h?.then((x) => x.remove())
    }
  }, [])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea') || useUi.getState().view !== 'plan') return
      const r = useRoute.getState()
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) r.redo()
        else r.undo()
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        r.redo()
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && r.selected != null) {
        r.removeWaypoint(r.selected)
      } else if (e.key === 'Escape') {
        r.select(null)
        useUi.getState().setPanel(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="relative h-full w-full overflow-hidden">
      <MapView />
      {view === 'home' && <Dashboard />}
      {view !== 'record' && (
        <div className="absolute left-3 right-3 top-3 z-20 flex items-center gap-2 pt-[env(safe-area-inset-top)] md:right-auto">
          <NavTabs />
          {view === 'plan' && <SearchBox />}
        </div>
      )}
      {view === 'plan' && (
        <>
          <Toolbar />
          <LayersMenu />
          <SelectionBar />
          <Shell>
            <PlannerPanel />
          </Shell>
        </>
      )}
      {view === 'history' && (
        <Shell>
          <HistoryPanel />
        </Shell>
      )}
      {view === 'workout' && workoutId != null && (
        <Shell key={workoutId}>
          <WorkoutPanel id={workoutId} />
        </Shell>
      )}
      <RecordScreen />
      <RecordingPill />
      <SavedRoutes />
      <Toast />
    </div>
  )
}
