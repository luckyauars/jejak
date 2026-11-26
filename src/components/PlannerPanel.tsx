import { useRef, useState } from 'react'
import { ChevronDown, Download, FolderOpen, Footprints, Mountain, Save, Share2, Trash2, Upload } from 'lucide-react'
import { useRoute } from '../state/routeStore'
import { useUi } from '../state/uiStore'
import { useStats } from '../state/useStats'
import { GRADE_LEGEND } from '../lib/profile'
import { exportGpx, importFile, saveCurrent, shareCurrent } from '../lib/actions'
import StatsGrid from './StatsGrid'
import ElevationChart from './ElevationChart'
import SplitsTable from './SplitsTable'
import PaceInput from './PaceInput'
import type { Activity } from '../types'

const ACTIVITIES: { id: Activity; label: string; icon: typeof Footprints; hint: string }[] = [
  { id: 'run', label: 'Lari', icon: Footprints, hint: 'Jalan & trotoar' },
  { id: 'trail', label: 'Trail / Hiking', icon: Mountain, hint: 'Jalur setapak & gunung' },
]

export default function PlannerPanel() {
  const name = useRoute((s) => s.name)
  const setName = useRoute((s) => s.setName)
  const activity = useRoute((s) => s.activity)
  const setActivity = useRoute((s) => s.setActivity)
  const count = useRoute((s) => s.waypoints.length)
  const loading = useRoute((s) => s.segments.some((x) => x.loading))
  const clear = useRoute((s) => s.clear)
  const setPanel = useUi((s) => s.setPanel)
  const { stats } = useStats()
  const fileRef = useRef<HTMLInputElement>(null)
  const [showSplits, setShowSplits] = useState(false)
  const has = count >= 2

  return (
    <div className="flex flex-col gap-3">
      <div className="order-first md:order-none">
        <StatsGrid stats={stats} />
      </div>
      <div className="order-first flex items-center gap-2 md:-order-1">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nama rute…"
          className="min-w-0 flex-1 rounded-lg bg-transparent px-1 py-1 text-lg font-bold outline-none placeholder:text-slate-400 focus:bg-slate-100 dark:focus:bg-slate-800"
        />
        {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" aria-label="Memuat rute" />}
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 p-0.5 dark:border-slate-800">
        {ACTIVITIES.map(({ id, label, icon: Icon, hint }) => (
          <button
            key={id}
            onClick={() => setActivity(id)}
            className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-left transition ${
              activity === id ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Icon size={18} />
            <span>
              <span className="block text-sm font-semibold leading-tight">{label}</span>
              <span className="block text-[10px] leading-tight opacity-70">{hint}</span>
            </span>
          </button>
        ))}
      </div>

      <ElevationChart stats={stats} />
      {stats.hasElevation && (
        <div className="-mt-1 flex items-center justify-between gap-1 text-[9px] text-slate-500">
          {GRADE_LEGEND.map((g) => (
            <span key={g.c} className="flex items-center gap-0.5">
              <span className="inline-block h-2 w-2 rounded-sm" style={{ background: g.c }} />
              {g.l}
            </span>
          ))}
        </div>
      )}

      <PaceInput />

      {stats.splits.length > 0 && (
        <div>
          <button onClick={() => setShowSplits((v) => !v)} className="flex w-full items-center justify-between py-1 text-sm font-semibold">
            Split per km
            <ChevronDown size={16} className={`transition ${showSplits ? 'rotate-180' : ''}`} />
          </button>
          {showSplits && <SplitsTable splits={stats.splits} />}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <button className="btn-primary" onClick={saveCurrent} disabled={!has}>
          <Save size={16} /> Simpan
        </button>
        <button className="btn-ghost" onClick={exportGpx} disabled={!has}>
          <Download size={16} /> GPX
        </button>
        <button className="btn-ghost" onClick={shareCurrent} disabled={!has}>
          <Share2 size={16} /> Bagikan
        </button>
        <button className="btn-ghost" onClick={() => setPanel('saved')}>
          <FolderOpen size={16} /> Rute saya
        </button>
        <button className="btn-ghost" onClick={() => fileRef.current?.click()}>
          <Upload size={16} /> Impor
        </button>
        <button
          className="btn-ghost text-red-600 dark:text-red-400"
          onClick={() => count && confirm('Hapus rute ini dari peta?') && clear()}
          disabled={!count}
        >
          <Trash2 size={16} /> Hapus
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".gpx,.kml,.geojson,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void importFile(f)
          e.target.value = ''
        }}
      />

      {!has && (
        <p className="border-l-2 border-brand-600 pl-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          <b>Cara pakai:</b> tap peta untuk menambah titik — rute otomatis mengikuti jalan/jalur. Geser titik untuk mengubah, tap garis
          rute untuk menyisipkan titik, tap titik untuk menghapus. Tombol di kanan: loop ke start, pulang-pergi, balik arah, dan mode
          olahraga GPS.
        </p>
      )}
    </div>
  )
}
