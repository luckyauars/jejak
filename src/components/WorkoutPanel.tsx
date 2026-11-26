import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Download, Medal, Route as RouteIcon, Trash2 } from 'lucide-react'
import { db } from '../db'
import { useUi } from '../state/uiStore'
import { fitTo, setOverlay, EMPTY_FC } from '../map/mapInstance'
import { BEST_DISTANCES, paceSeries, smoothElevation } from '../record/analysis'
import { prsIn } from '../record/records'
import { clock, dateLabel, km } from '../record/format'
import { formatPace } from '../lib/pace'
import { downloadFile, lineToRoute, safeFilename, toGpx } from '../lib/gpx'
import { openRoute } from '../lib/actions'
import PaceChart from './PaceChart'
import SplitBars from './SplitBars'
import type { Workout } from '../types'

export default function WorkoutPanel({ id }: { id: number }) {
  const setView = useUi((s) => s.setView)
  const [w, setW] = useState<Workout | null>(null)
  const [prs, setPrs] = useState<Set<string>>(new Set())

  useEffect(() => {
    let alive = true
    void (async () => {
      const wk = await db.workouts.get(id)
      if (!alive || !wk) return
      setW(wk)
      setPrs(prsIn(wk, await db.workouts.toArray()))
      const coords = wk.points.map((p) => [p.lng, p.lat] as [number, number])
      setOverlay('track', { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } }] })
      fitTo(coords, 17)
    })()
    return () => {
      alive = false
      setOverlay('track', EMPTY_FC)
    }
  }, [id])

  const charts = useMemo(() => {
    if (!w) return null
    const ele = smoothElevation(w.points)
    const step = Math.max(1, Math.floor(w.points.length / 400))
    return {
      pace: paceSeries(w.points),
      ele: w.points.filter((_, i) => i % step === 0).map((p, i) => ({ d: p.d, ele: ele[i * step] })),
    }
  }, [w])

  if (!w) return <div className="p-6 text-center text-sm text-slate-500">Memuat…</div>

  const avgPace = w.distance > 0 ? (w.movingTime / w.distance) * 1000 : 0
  const fullSplits = w.splits.filter((s) => s.distance >= 990)
  const bestKm = fullSplits.length ? Math.min(...fullSplits.map((s) => s.time / (s.distance / 1000))) : null

  const rename = async (name: string) => {
    setW({ ...w, name })
    await db.workouts.update(id, { name })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <button className="icon-btn !h-9 !w-9" onClick={() => setView('history')} aria-label="Kembali ke riwayat">
          <ArrowLeft size={18} />
        </button>
        <div className="min-w-0 flex-1">
          <input value={w.name} onChange={(e) => void rename(e.target.value)} className="w-full rounded bg-transparent text-lg font-bold outline-none focus:bg-slate-100 dark:focus:bg-slate-800" />
          <div className="truncate text-xs text-slate-500">
            {dateLabel(w.startedAt)}
            {w.externalId?.startsWith('strava:') && (
              <>
                {' · '}
                <a href={`https://www.strava.com/activities/${w.externalId.slice(7)}`} target="_blank" rel="noreferrer" className="font-semibold" style={{ color: '#FC4C02' }}>
                  Lihat di Strava
                </a>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-x-3 gap-y-2">
        <Stat label="Jarak" value={`${km(w.distance)} km`} big />
        <Stat label="Pace rata-rata" value={`${formatPace(avgPace)} /km`} big />
        <Stat label="Waktu bergerak" value={clock(w.movingTime)} big />
        <Stat label="Naik" value={`${Math.round(w.ascent)} m`} />
        <Stat label="Waktu total" value={clock(w.elapsed)} />
        <Stat label="Km tercepat" value={bestKm ? formatPace(bestKm) : '–'} />
      </div>

      {charts && (
        <section>
          <h3 className="mb-1 text-sm font-semibold">Pace & elevasi</h3>
          <PaceChart pace={charts.pace} ele={charts.ele} avgPace={avgPace} />
        </section>
      )}

      <section>
        <h3 className="mb-2 text-sm font-semibold">Split per km</h3>
        <SplitBars splits={w.splits} />
      </section>

      {Object.keys(w.best).length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold">Best effort</h3>
          <div className="grid grid-cols-2 gap-2">
            {BEST_DISTANCES.filter((b) => w.best[b.m] != null).map((b) => (
              <div key={b.m} className="flex items-center justify-between border-b border-slate-200 py-2 dark:border-slate-800">
                <span className="text-xs font-semibold">{b.label}</span>
                <span className="num flex items-center gap-1 text-lg font-semibold">
                  {prs.has(String(b.m)) && <Medal size={14} className="text-brand-600" aria-label="Rekor pribadi" />}
                  {clock(w.best[b.m])}
                </span>
              </div>
            ))}
          </div>
          {prs.size > 0 && <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500"><Medal size={12} className="text-brand-600" /> rekor pribadi baru</p>}
        </section>
      )}

      <div className="grid grid-cols-3 gap-2">
        <button
          className="btn-ghost"
          onClick={() => downloadFile(`${safeFilename(w.name)}.gpx`, toGpx(w.name, w.points.map((p) => [p.lng, p.lat, p.ele]), w.points.map((p) => p.t)))}
        >
          <Download size={16} /> GPX
        </button>
        <button
          className="btn-ghost"
          onClick={() => {
            setView('plan')
            openRoute({ ...lineToRoute(w.points.map((p) => [p.lng, p.lat, p.ele]), w.name), activity: w.type })
          }}
        >
          <RouteIcon size={16} /> Jadikan rute
        </button>
        <button
          className="btn-ghost text-red-600 dark:text-red-400"
          onClick={async () => {
            if (!confirm(`Hapus aktivitas "${w.name}"?`)) return
            await db.workouts.delete(id)
            setView('history')
          }}
        >
          <Trash2 size={16} /> Hapus
        </button>
      </div>
    </div>
  )
}

function Stat({ label, value, big = false }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="min-w-0 border-t border-slate-200 pt-1.5 dark:border-slate-800">
      <div className="label">{label}</div>
      <div className={`num ${big ? 'text-[30px]' : 'text-[22px]'} truncate font-semibold leading-tight`}>{value}</div>
    </div>
  )
}
