import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, Footprints, Medal, Mountain } from 'lucide-react'
import { db } from '../db'
import { useUi } from '../state/uiStore'
import { EMPTY_FC, fitTo, setOverlay } from '../map/mapInstance'
import { personalRecords, startOfWeek, totals } from '../record/records'
import { clock, km } from '../record/format'
import { formatPace } from '../lib/pace'
import type { Workout } from '../types'
import { useSync } from '../state/syncStore'
import StravaCard from './StravaCard'

const WEEK = 7 * 24 * 3600 * 1000

export default function HistoryPanel() {
  const setView = useUi((s) => s.setView)
  const [list, setList] = useState<Workout[] | null>(null)
  const [period, setPeriod] = useState<'week' | 'month' | 'all'>('week')
  const syncVersion = useSync((s) => s.version)

  useEffect(() => {
    void (async () => {
      const ws = (await db.workouts.orderBy('startedAt').reverse().toArray()).filter((w) => !w.inProgress)
      setList(ws)
      // draw every track as a poor man's heatmap
      const features: GeoJSON.Feature[] = ws.map((w) => ({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: w.points.map((p) => [p.lng, p.lat]) },
      }))
      setOverlay('track', { type: 'FeatureCollection', features })
      const all = ws.flatMap((w) => w.points.map((p) => [p.lng, p.lat] as [number, number]))
      if (all.length) fitTo(all, 15)
    })()
    return () => setOverlay('track', EMPTY_FC)
  }, [syncVersion])

  const stats = useMemo(() => {
    if (!list) return null
    const now = Date.now()
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()
    const from = period === 'week' ? startOfWeek(now) : period === 'month' ? monthStart : 0
    const t = totals(list, from)
    const thisWeek = startOfWeek(now)
    const weeks = Array.from({ length: 8 }, (_, i) => {
      const start = thisWeek - (7 - i) * WEEK
      return { start, distance: totals(list, start).distance - totals(list, start + WEEK).distance }
    })
    return { t, weeks, pr: personalRecords(list) }
  }, [list, period])

  if (!list || !stats) return <div className="p-6 text-center text-sm text-slate-500">Memuat…</div>

  const maxWeek = Math.max(1, ...stats.weeks.map((w) => w.distance))
  const prs = Object.entries(stats.pr.best).sort((a, b) => Number(a[0]) - Number(b[0]))

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-bold">Aktivitas</h2>
      <StravaCard />

      <section className="border-y border-slate-200 py-3 dark:border-slate-800">
        <div className="mb-3 grid grid-cols-3 gap-1 rounded-lg border border-slate-200 p-0.5 text-xs font-semibold dark:border-slate-800">
          {(['week', 'month', 'all'] as const).map((p) => (
            <button key={p} onClick={() => setPeriod(p)} className={`rounded-md py-1 ${period === p ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950' : 'text-slate-500'}`}>
              {p === 'week' ? 'Minggu ini' : p === 'month' ? 'Bulan ini' : 'Semua'}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1 text-center">
          <Mini label="Jarak" value={`${km(stats.t.distance, 1)} km`} />
          <Mini label="Waktu" value={clock(stats.t.time)} />
          <Mini label="Naik" value={`${Math.round(stats.t.ascent)} m`} />
          <Mini label="Aktivitas" value={String(stats.t.count)} />
        </div>
        <div className="mt-3 flex h-16 items-end gap-1.5" aria-label="Jarak per minggu, 8 minggu terakhir">
          {stats.weeks.map((w, i) => (
            <div key={w.start} className="flex flex-1 flex-col items-center gap-0.5">
              <div className={`w-full rounded-t ${i === 7 ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-700'}`} style={{ height: `${Math.max(3, (w.distance / maxWeek) * 48)}px` }} title={`${km(w.distance, 1)} km`} />
              <span className="text-[8px] text-slate-500">{new Date(w.start).toLocaleDateString('id-ID', { day: 'numeric', month: 'numeric' })}</span>
            </div>
          ))}
        </div>
      </section>

      {(prs.length > 0 || stats.pr.longest) && (
        <section>
          <h3 className="mb-2 flex items-center gap-1 text-sm font-semibold">
            <Medal size={16} className="text-brand-600" /> Rekor pribadi
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {prs.map(([m, pr]) => (
              <button key={m} onClick={() => setView('workout', pr.workoutId)} className="rounded-xl border border-slate-200 px-3 py-2 text-left dark:border-slate-800">
                <div className="text-[10px] font-semibold uppercase text-slate-500">{pr.label}</div>
                <div className="num text-xl font-semibold">{clock(pr.value)}</div>
                <div className="text-[10px] text-slate-500">{formatPace((pr.value / Number(m)) * 1000)}/km · {new Date(pr.date).toLocaleDateString('id-ID')}</div>
              </button>
            ))}
            {stats.pr.longest && (
              <button onClick={() => setView('workout', stats.pr.longest!.workoutId)} className="rounded-xl border border-slate-200 px-3 py-2 text-left dark:border-slate-800">
                <div className="text-[10px] font-semibold uppercase text-slate-500">Terjauh</div>
                <div className="num text-xl font-semibold">{km(stats.pr.longest.value)} km</div>
                <div className="text-[10px] text-slate-500">{new Date(stats.pr.longest.date).toLocaleDateString('id-ID')}</div>
              </button>
            )}
            {stats.pr.climb && stats.pr.climb.value > 0 && (
              <button onClick={() => setView('workout', stats.pr.climb!.workoutId)} className="rounded-xl border border-slate-200 px-3 py-2 text-left dark:border-slate-800">
                <div className="text-[10px] font-semibold uppercase text-slate-500">Tanjakan terbanyak</div>
                <div className="num text-xl font-semibold">{Math.round(stats.pr.climb.value)} m</div>
                <div className="text-[10px] text-slate-500">{new Date(stats.pr.climb.date).toLocaleDateString('id-ID')}</div>
              </button>
            )}
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-1 text-sm font-semibold">Riwayat</h3>
        {list.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Belum ada aktivitas. Tekan tombol rekam untuk mulai lari!</p>}
        {list.map((w) => (
          <button key={w.id} onClick={() => setView('workout', w.id)} className="flex w-full items-center gap-3 border-b border-slate-200/70 py-2.5 text-left dark:border-slate-700/60">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
              {w.type === 'run' ? <Footprints size={18} /> : <Mountain size={18} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate font-semibold">{w.name}</span>
                {w.source === 'strava' && <span className="shrink-0 rounded px-1 text-[9px] font-bold uppercase text-white" style={{ background: '#FC4C02' }}>Strava</span>}
              </span>
              <span className="block text-xs text-slate-500">
                {new Date(w.startedAt).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })} · {km(w.distance)} km · {formatPace((w.movingTime / Math.max(w.distance, 1)) * 1000)}/km · {clock(w.movingTime)}
              </span>
            </span>
            <ChevronRight size={16} className="text-slate-400" />
          </button>
        ))}
      </section>
    </div>
  )
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="num truncate text-xl font-semibold">{value}</div>
    </div>
  )
}
