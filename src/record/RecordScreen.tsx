import { useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import { ArrowLeft, Crosshair, Flag, Footprints, Mountain, Pause, Play } from 'lucide-react'
import { useUi } from '../state/uiStore'
import { useStats } from '../state/useStats'
import { useRoute } from '../state/routeStore'
import { EMPTY_FC, mapRef, setOverlay } from '../map/mapInstance'
import { nearestOnLine } from '../lib/geo'
import { formatPace } from '../lib/pace'
import type { ProfilePoint } from '../lib/profile'
import { hideLocateMarker } from '../live/locate'
import ElevationChart from '../components/ElevationChart'
import { useRecorder } from './recorder'
import { useTicker } from './useTicker'
import { clock, km } from './format'
import { isNative } from './location'

const OFF_ROUTE_M = 40

function progressOnRoute(p: [number, number], pts: ProfilePoint[], prev: number | null) {
  const search = (from: number, to: number) => {
    const slice = pts.slice(from, to + 1)
    if (slice.length < 2) return null
    const n = nearestOnLine(p, slice.map((q) => [q.lng, q.lat] as [number, number]))
    const a = slice[n.index]
    const b = slice[n.index + 1]
    return { d: a.d + (b.d - a.d) * n.t, dist: n.dist }
  }
  if (prev != null) {
    let from = 0
    while (from < pts.length - 1 && pts[from].d < prev - 300) from++
    let to = from
    while (to < pts.length - 1 && pts[to].d < prev + 1500) to++
    const local = search(from, to)
    if (local && local.dist < OFF_ROUTE_M * 1.5) return local
  }
  return search(0, pts.length - 1)
}

export default function RecordScreen() {
  const view = useUi((s) => s.view)
  if (view !== 'record') return null
  return <RecordInner />
}

function RecordInner() {
  const setView = useUi((s) => s.setView)
  const showToast = useRoute((s) => s.showToast)
  const rec = useRecorder()
  const { stats } = useStats()
  const [follow, setFollow] = useState(true)
  const [progress, setProgress] = useState<{ d: number; dist: number } | null>(null)
  const [offCount, setOffCount] = useState(0)
  const [finishing, setFinishing] = useState(false)
  const marker = useRef<maplibregl.Marker | null>(null)
  const followRef = useRef(follow)
  followRef.current = follow
  useTicker(rec.status === 'recording')

  useEffect(() => {
    hideLocateMarker()
    void rec.startGps()
    const el = document.createElement('div')
    el.className = 'me'
    marker.current = new maplibregl.Marker({ element: el })
    const map = mapRef.current
    const onDrag = () => setFollow(false)
    map?.on('dragstart', onDrag)
    return () => {
      marker.current?.remove()
      map?.off('dragstart', onDrag)
      setOverlay('me', EMPTY_FC)
      setOverlay('track', EMPTY_FC)
      useRecorder.getState().stopGps()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Position and route progress
  const fix = rec.gps
  useEffect(() => {
    const map = mapRef.current
    if (!fix || !map) return
    const ll: [number, number] = [fix.lng, fix.lat]
    marker.current?.setLngLat(ll).addTo(map)
    setOverlay('me', {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: { kind: 'acc', r: (fix.acc * 26.7) / Math.cos((fix.lat * Math.PI) / 180) }, geometry: { type: 'Point', coordinates: ll } }],
    })
    if (followRef.current) map.easeTo({ center: ll, zoom: Math.max(map.getZoom(), 16), duration: 600 })
    if (stats.points.length > 1) {
      const pr = progressOnRoute(ll, stats.points, progress?.d ?? null)
      if (pr) {
        setProgress(pr)
        if (fix.acc < 50 && rec.status === 'recording') {
          setOffCount((n) => {
            const next = pr.dist > OFF_ROUTE_M ? n + 1 : 0
            if (next === 3) navigator.vibrate?.([300, 150, 300])
            return next
          })
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fix])

  useEffect(() => {
    setOverlay(
      'track',
      rec.points.length > 1
        ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: rec.points.map((p) => [p.lng, p.lat]) } }] }
        : EMPTY_FC,
    )
  }, [rec.points])

  const elapsed = rec.movingTime + (rec.status === 'recording' && !rec.autoPaused && rec.points.length ? Math.min((Date.now() - rec.mtWall) / 1000, 5) : 0)
  const avgPace = rec.distance > 50 ? (rec.movingTime / rec.distance) * 1000 : null
  const lastSplit = rec.splits.length > 1 ? rec.splits[rec.splits.length - 2] : null
  const hasRoute = stats.points.length > 1
  const remaining = hasRoute && progress ? Math.max(0, stats.distance - progress.d) : null
  const offRoute = hasRoute && offCount >= 3 && rec.status === 'recording'
  const gpsOk = rec.gps && rec.gps.acc <= 30

  const finish = async () => {
    if (!confirm('Selesai dan simpan aktivitas?')) return
    setFinishing(true)
    const id = await rec.finish()
    setFinishing(false)
    if (id != null) setView('workout', id)
    else {
      showToast('Aktivitas terlalu pendek, tidak disimpan')
      setView('home')
    }
  }

  const banner = useMemo(() => {
    if (rec.gpsError) return { cls: 'bg-red-600', text: rec.gpsError }
    if (rec.status === 'paused') return { cls: 'bg-slate-950 dark:bg-white dark:text-slate-950', text: 'Dijeda' }
    if (rec.status === 'recording' && rec.autoPaused) return { cls: 'bg-slate-950 dark:bg-white dark:text-slate-950', text: 'Auto-pause — mulai bergerak untuk melanjutkan' }
    if (offRoute) return { cls: 'bg-red-600', text: `Keluar rute ±${Math.round(progress!.dist)} m` }
    return null
  }, [rec.gpsError, rec.status, rec.autoPaused, offRoute, progress])

  return (
    <>
      {/* Top bar */}
      <div className="fixed inset-x-0 top-0 z-30 flex items-center gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button className="glass flex h-11 w-11 items-center justify-center rounded-2xl" onClick={() => setView('home')} aria-label="Kembali">
          <ArrowLeft size={20} />
        </button>
        <div className="glass flex h-11 items-center gap-2 rounded-2xl px-3 text-xs font-semibold">
          <span className={`h-2.5 w-2.5 rounded-full ${gpsOk ? 'bg-emerald-500' : rec.gps ? 'bg-amber-500' : 'animate-pulse bg-slate-400'}`} />
          {rec.gps ? `GPS ±${Math.round(rec.gps.acc)} m` : 'Mencari GPS…'}
        </div>
        <div className="flex-1" />
        <button className={`glass flex h-11 w-11 items-center justify-center rounded-2xl ${follow ? 'text-brand-600' : ''}`} onClick={() => setFollow(true)} aria-label="Ikuti posisi">
          <Crosshair size={20} />
        </button>
      </div>

      {/* Bottom panel */}
      <div className="glass fixed inset-x-0 bottom-0 z-30 rounded-t-3xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:inset-x-auto md:bottom-3 md:left-3 md:w-[400px] md:rounded-3xl">
        {banner && <div className={`-mt-1 mb-3 rounded-xl px-3 py-2 text-center text-sm font-semibold text-white ${banner.cls}`}>{banner.text}</div>}

        {rec.status === 'idle' ? (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 p-0.5 dark:border-slate-800">
              {(['run', 'trail'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => rec.setType(t)}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold ${rec.type === t ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950' : 'text-slate-500'}`}
                >
                  {t === 'run' ? <Footprints size={18} /> : <Mountain size={18} />}
                  {t === 'run' ? 'Lari' : 'Trail / Hiking'}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between text-sm">
              Auto-pause saat berhenti
              <input type="checkbox" checked={rec.autoPause} onChange={(e) => rec.setAutoPause(e.target.checked)} className="h-5 w-5 accent-teal-600" />
            </label>
            {hasRoute && <p className="text-xs text-slate-500">Rute rencana ({km(stats.distance)} km) akan ditampilkan sebagai panduan.</p>}
            {!isNative && (
              <p className="border-l-2 border-slate-300 pl-2 text-[11px] leading-snug text-slate-500 dark:border-slate-700">
                Versi web: rekaman berhenti jika layar mati. Pakai aplikasi Android (APK) untuk merekam di saku.
              </p>
            )}
            <button
              className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand-600 text-base font-bold tracking-wider text-white shadow-lg transition active:scale-95 disabled:opacity-50"
              onClick={rec.start}
              disabled={!rec.gps}
            >
              MULAI
            </button>
            {!rec.gps && <p className="-mt-1 text-center text-xs text-slate-500">Menunggu sinyal GPS…</p>}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="text-center">
              <div className="num text-[84px] font-semibold leading-[0.9]">{km(rec.distance)}</div>
              <div className="label mt-1">kilometer</div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Metric label="Waktu" value={clock(elapsed)} />
              <Metric label="Pace sekarang" value={formatPace(rec.currentPace ?? NaN)} />
              <Metric label="Pace rata-rata" value={formatPace(avgPace ?? NaN)} />
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <span>{lastSplit ? `Km ${lastSplit.km}: ${formatPace(lastSplit.time / (lastSplit.distance / 1000))}/km` : 'Split km pertama…'}</span>
              {remaining != null && <span>Sisa {km(remaining)} km</span>}
            </div>
            {hasRoute && <ElevationChart stats={stats} height={44} compact progress={progress?.d ?? null} />}
            <div className="flex items-center justify-center gap-5 pt-1">
              {rec.status === 'recording' ? (
                <button className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-950 text-white shadow-lg active:scale-95 dark:bg-white dark:text-slate-950" onClick={rec.pause} aria-label="Jeda">
                  <Pause size={34} fill="currentColor" />
                </button>
              ) : (
                <>
                  <button className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg active:scale-95" onClick={rec.resume} aria-label="Lanjutkan">
                    <Play size={34} fill="currentColor" className="ml-1" />
                  </button>
                  <button
                    className="flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-slate-950 text-xs font-bold text-slate-950 dark:border-white dark:text-white active:scale-95 disabled:opacity-60"
                    onClick={finish}
                    disabled={finishing}
                    aria-label="Selesai"
                  >
                    <Flag size={26} />
                    {finishing ? '…' : 'Selesai'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-t border-slate-200 pt-1.5 dark:border-slate-800">
      <div className="label">{label}</div>
      <div className="num text-[34px] font-semibold leading-tight">{value}</div>
    </div>
  )
}
