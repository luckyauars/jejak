import { BarChart3, Circle, House, Map as MapIcon } from 'lucide-react'
import { useUi } from '../state/uiStore'
import { useRecorder } from '../record/recorder'
import { km } from '../record/format'

export default function NavTabs() {
  const view = useUi((s) => s.view)
  const setView = useUi((s) => s.setView)
  const tabs = [
    { id: 'home' as const, label: 'Beranda', icon: House },
    { id: 'plan' as const, label: 'Rencana', icon: MapIcon },
    { id: 'record' as const, label: 'Rekam', icon: Circle },
    { id: 'history' as const, label: 'Aktivitas', icon: BarChart3 },
  ]
  return (
    <nav className="glass flex h-12 shrink-0 items-center gap-0.5 rounded-2xl p-1">
      <img src="/logo.svg" alt="Jejak" className="mx-2 hidden h-6 w-auto md:block dark:invert" />
      {tabs.map(({ id, label, icon: Icon }) => {
        const active = view === id || (id === 'history' && view === 'workout')
        return (
          <button
            key={id}
            onClick={() => setView(id)}
            title={label}
            aria-label={label}
            className={`flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold transition ${active ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900'}`}
          >
            <Icon size={18} className={id === 'record' && !active ? 'fill-red-500 text-red-500' : id === 'record' ? 'fill-current' : ''} />
            <span className="hidden lg:inline">{label}</span>
          </button>
        )
      })}
    </nav>
  )
}

/** Shows that a recording is still running while on another screen. */
export function RecordingPill() {
  const status = useRecorder((s) => s.status)
  const distance = useRecorder((s) => s.distance)
  const view = useUi((s) => s.view)
  const setView = useUi((s) => s.setView)
  if (status === 'idle' || view === 'record') return null
  return (
    <button
      onClick={() => setView('record')}
      className="fixed bottom-[calc(var(--sheet-h,0px)+12px)] left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white shadow-xl md:bottom-6"
    >
      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white" />
      {status === 'paused' ? 'Dijeda' : 'Merekam'} · {km(distance)} km
    </button>
  )
}
