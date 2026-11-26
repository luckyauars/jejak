import { ArrowDownUp, ArrowLeftRight, Layers, LocateFixed, Navigation, Redo2, Repeat, Route, Spline, Undo2 } from 'lucide-react'
import { useRoute } from '../state/routeStore'
import { useUi } from '../state/uiStore'
import { locateOnce } from '../live/locate'

export default function Toolbar() {
  const r = useRoute()
  const ui = useUi()
  const has = r.waypoints.length >= 2

  const Btn = ({ onClick, title, children, on = false, disabled = false }: { onClick: () => void; title: string; children: React.ReactNode; on?: boolean; disabled?: boolean }) => (
    <button className={`icon-btn ${on ? 'on' : ''}`} onClick={onClick} title={title} aria-label={title} disabled={disabled}>
      {children}
    </button>
  )

  return (
    <div className="absolute right-3 top-[7.5rem] z-10 flex flex-col gap-2">
      <div className="glass flex flex-col rounded-2xl p-1">
        <Btn onClick={r.undo} title="Undo (Ctrl+Z)" disabled={!r.past.length}>
          <Undo2 size={20} />
        </Btn>
        <Btn onClick={r.redo} title="Redo (Ctrl+Shift+Z)" disabled={!r.future.length}>
          <Redo2 size={20} />
        </Btn>
      </div>
      <div className="glass flex flex-col rounded-2xl p-1">
        <Btn onClick={() => r.setSnap(!r.snap)} title={r.snap ? 'Ikuti jalan/jalur: AKTIF' : 'Garis lurus (freehand)'} on={r.snap}>
          {r.snap ? <Route size={20} /> : <Spline size={20} />}
        </Btn>
        <Btn onClick={r.loopToStart} title="Loop kembali ke start" disabled={!has}>
          <Repeat size={20} />
        </Btn>
        <Btn onClick={r.outAndBack} title="Pulang-pergi (out & back)" disabled={!has}>
          <ArrowLeftRight size={20} />
        </Btn>
        <Btn onClick={r.reverse} title="Balik arah rute" disabled={!has}>
          <ArrowDownUp size={20} />
        </Btn>
      </div>
      <div className="glass flex flex-col rounded-2xl p-1">
        <Btn onClick={() => ui.setPanel(ui.panel === 'layers' ? null : 'layers')} title="Layer peta" on={ui.panel === 'layers'}>
          <Layers size={20} />
        </Btn>
        <Btn onClick={locateOnce} title="Lokasi saya">
          <LocateFixed size={20} />
        </Btn>
      </div>
      <button
        className="flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg transition active:scale-95"
        onClick={() => ui.setView('record')}
        title="Rekam aktivitas"
        aria-label="Rekam aktivitas"
      >
        <Navigation size={22} />
      </button>
    </div>
  )
}
