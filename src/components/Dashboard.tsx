import { useMemo, useState, type ReactNode } from 'react'
import { ChevronRight, Footprints, Map as MapIcon, Mountain, Pencil, Play } from 'lucide-react'
import { useUi } from '../state/uiStore'
import { useWorkouts } from '../state/useWorkouts'
import { personalRecords, startOfWeek, totals } from '../record/records'
import { BEST_DISTANCES } from '../record/analysis'
import { clock, km } from '../record/format'
import { formatPace } from '../lib/pace'
import type { Workout } from '../types'
import StravaCard from './StravaCard'

const DAY = 24 * 3600 * 1000
const WEEK = 7 * DAY
const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const GOAL_KEY = 'jejak:goal'

const shortDate = (ms: number) => new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
const avgPace = (time: number, dist: number) => formatPace(dist > 0 ? (time / dist) * 1000 : NaN)

function greeting() {
  const h = new Date().getHours()
  if (h < 11) return 'Selamat pagi'
  if (h < 15) return 'Selamat siang'
  if (h < 18) return 'Selamat sore'
  return 'Selamat malam'
}

function loadGoal() {
  try {
    return Number(localStorage.getItem(GOAL_KEY)) || 20
  } catch {
    return 20
  }
}

/** km per day, from `from` for `days` days */
function dailyKm(ws: Workout[], from: number, days: number) {
  const out = new Array<number>(days).fill(0)
  for (const w of ws) {
    const i = Math.floor((w.startedAt - from) / DAY)
    if (i >= 0 && i < days) out[i] += w.distance / 1000
  }
  return out
}

export default function Dashboard() {
  const list = useWorkouts()
  const setView = useUi((s) => s.setView)

  const data = useMemo(() => {
    if (!list) return null
    const now = Date.now()
    const week = startOfWeek(now)
    const today = new Date(now).setHours(0, 0, 0, 0)
    return {
      week,
      today,
      thisWeek: totals(list, week),
      lastWeek: totals(list.filter((w) => w.startedAt < week), week - WEEK),
      days: dailyKm(list, week, 7),
      weeks: Array.from({ length: 12 }, (_, i) => {
        const start = week - (11 - i) * WEEK
        return { start, km: dailyKm(list, start, 7).reduce((a, b) => a + b, 0) }
      }),
      pr: personalRecords(list),
    }
  }, [list])

  if (!list || !data) return <Page><p className="py-20 text-center text-sm text-slate-500">Memuat…</p></Page>

  return (
    <Page>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{greeting()}</h1>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost bg-white dark:bg-slate-950" onClick={() => setView('plan')}>
            <MapIcon size={16} /> Rencanakan rute
          </button>
          <button className="btn-primary" onClick={() => setView('record')}>
            <Play size={16} className="fill-current" /> Mulai lari
          </button>
        </div>
      </header>

      {list.length === 0 ? (
        <Empty />
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          <WeekCard className="lg:col-span-2" {...data} />
          <GoalCard km={data.thisWeek.distance / 1000} />
          <TrendCard className="lg:col-span-2" weeks={data.weeks} />
          <PrCard pr={data.pr} />
          <RecentCard className="lg:col-span-2" list={list.slice(0, 5)} />
          <div className="flex flex-col gap-3">
            <CalendarCard list={list} today={data.today} />
            <Card>
              <StravaCard />
            </Card>
          </div>
        </div>
      )}
    </Page>
  )
}

function Page({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-10 overflow-y-auto bg-slate-100 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 pb-24 pt-[calc(env(safe-area-inset-top)+5rem)] md:px-6">{children}</div>
    </div>
  )
}

function Card({ title, right, className = '', children }: { title?: string; right?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 ${className}`}>
      {title && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">{title}</h2>
          {right && <div className="text-xs text-slate-500">{right}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="num text-xl font-semibold">{value}</div>
    </div>
  )
}

function Empty() {
  return (
    <Card className="py-10 text-center">
      <Footprints size={32} className="mx-auto mb-3 text-brand-600" />
      <h2 className="text-lg font-semibold">Belum ada lari</h2>
      <p className="mx-auto mb-5 mt-1 max-w-sm text-sm text-slate-500">Rekam lari pertamamu, atau tarik riwayat dari Huawei Health lewat Strava.</p>
      <div className="mx-auto max-w-sm">
        <StravaCard />
      </div>
    </Card>
  )
}

type WeekProps = { className?: string; week: number; today: number; days: number[]; thisWeek: ReturnType<typeof totals>; lastWeek: ReturnType<typeof totals> }

function WeekCard({ className, week, today, days, thisWeek, lastWeek }: WeekProps) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...days)
  const diff = thisWeek.distance - lastWeek.distance
  const readout = hover != null ? `${DAYS[hover]}, ${shortDate(week + hover * DAY)} · ${days[hover].toFixed(2)} km` : `Minggu lalu ${km(lastWeek.distance, 1)} km`

  return (
    <Card title="Minggu ini" right={readout} className={className}>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <div>
          <div className="num text-6xl font-semibold leading-none">
            {km(thisWeek.distance, 1)}
            <span className="ml-1 text-2xl text-slate-500">km</span>
          </div>
          {lastWeek.distance > 0 && (
            <div className={`mt-1 text-xs font-medium ${diff >= 0 ? 'text-brand-600' : 'text-slate-500'}`}>
              {diff >= 0 ? '+' : '−'}
              {km(Math.abs(diff), 1)} km dari minggu lalu
            </div>
          )}
        </div>
        <div className="grid w-full grid-cols-4 gap-3 sm:w-auto sm:flex-1">
          <Stat label="Lari" value={String(thisWeek.count)} />
          <Stat label="Waktu" value={clock(thisWeek.time)} />
          <Stat label="Pace" value={avgPace(thisWeek.time, thisWeek.distance)} />
          <Stat label="Naik" value={`${Math.round(thisWeek.ascent)} m`} />
        </div>
      </div>

      <div className="mt-5 grid h-28 grid-cols-7 gap-2" onMouseLeave={() => setHover(null)}>
        {days.map((d, i) => {
          const isToday = week + i * DAY === today
          return (
            <button key={i} className="flex flex-col items-center gap-1" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onClick={() => setHover(i)} aria-label={`${DAYS[i]}: ${d.toFixed(2)} km`}>
              <div className="relative w-full flex-1">
                <div className="absolute inset-x-0 bottom-0 h-full rounded-t bg-slate-50 dark:bg-slate-800/50" />
                <div
                  className={`absolute inset-x-0 bottom-0 rounded-t transition-[height] ${hover === i ? 'bg-brand-700' : 'bg-brand-600'}`}
                  style={{ height: d > 0 ? `${Math.max(4, (d / max) * 100)}%` : 0 }}
                />
              </div>
              <span className={`text-[11px] ${isToday ? 'font-bold' : 'text-slate-500'}`}>{DAYS[i]}</span>
            </button>
          )
        })}
      </div>
    </Card>
  )
}

function GoalCard({ km: done }: { km: number }) {
  const [goal, setGoal] = useState(loadGoal)
  const [editing, setEditing] = useState(false)
  const pct = Math.min(1, done / goal)
  const R = 52
  const C = 2 * Math.PI * R

  const save = (v: number) => {
    if (v > 0) {
      setGoal(v)
      try {
        localStorage.setItem(GOAL_KEY, String(v))
      } catch {
        /* ignore */
      }
    }
    setEditing(false)
  }

  return (
    <Card
      title="Target mingguan"
      right={
        <button className="flex items-center gap-1 hover:text-slate-900 dark:hover:text-white" onClick={() => setEditing(true)}>
          <Pencil size={12} /> Ubah
        </button>
      }
    >
      <div className="flex items-center gap-5">
        <svg viewBox="0 0 120 120" className="h-32 w-32 shrink-0 -rotate-90">
          <circle cx="60" cy="60" r={R} fill="none" strokeWidth="10" className="stroke-slate-100 dark:stroke-slate-800" />
          <circle cx="60" cy="60" r={R} fill="none" strokeWidth="10" strokeLinecap="round" className="stroke-brand-600 transition-[stroke-dashoffset]" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
          <text x="60" y="60" transform="rotate(90 60 60)" textAnchor="middle" dominantBaseline="central" className="num fill-current text-[26px] font-semibold">
            {Math.round(pct * 100)}%
          </text>
        </svg>
        <div className="min-w-0">
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                save(Number(new FormData(e.currentTarget).get('goal')))
              }}
              className="flex items-center gap-1"
            >
              <input name="goal" type="number" min="1" defaultValue={goal} autoFocus onBlur={(e) => save(Number(e.target.value))} className="w-20 rounded-lg border border-slate-200 bg-transparent px-2 py-1 dark:border-slate-700" />
              <span className="text-sm">km</span>
            </form>
          ) : (
            <div className="num text-3xl font-semibold">
              {done.toFixed(1)} <span className="text-lg text-slate-500">/ {goal} km</span>
            </div>
          )}
          <p className="mt-1 text-sm text-slate-500">{done >= goal ? 'Target tercapai!' : `Sisa ${(goal - done).toFixed(1)} km lagi`}</p>
        </div>
      </div>
    </Card>
  )
}

function TrendCard({ className, weeks }: { className?: string; weeks: { start: number; km: number }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...weeks.map((w) => w.km))
  const avg = weeks.reduce((a, w) => a + w.km, 0) / weeks.length
  const h = hover != null ? weeks[hover] : null

  return (
    <Card title="12 minggu terakhir" right={h ? `${shortDate(h.start)} – ${shortDate(h.start + 6 * DAY)} · ${h.km.toFixed(1)} km` : `Rata-rata ${avg.toFixed(1)} km/minggu`} className={className}>
      <div className="relative h-40" onMouseLeave={() => setHover(null)}>
        <div className="absolute inset-x-0 border-t border-dashed border-slate-300 dark:border-slate-700" style={{ bottom: `${(avg / max) * 100}%` }} />
        <div className="absolute inset-0 grid grid-cols-12 items-end gap-1.5">
          {weeks.map((w, i) => (
            <button key={w.start} className="flex h-full items-end" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onClick={() => setHover(i)} aria-label={`Minggu ${shortDate(w.start)}: ${w.km.toFixed(1)} km`}>
              <div className={`w-full rounded-t ${i === weeks.length - 1 || hover === i ? 'bg-brand-600' : 'bg-brand-100 dark:bg-brand-900'}`} style={{ height: w.km > 0 ? `${Math.max(3, (w.km / max) * 100)}%` : 2 }} />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-slate-500">
        <span>{shortDate(weeks[0].start)}</span>
        <span>Minggu ini</span>
      </div>
    </Card>
  )
}

function PrCard({ pr }: { pr: ReturnType<typeof personalRecords> }) {
  const setView = useUi((s) => s.setView)
  const rows = BEST_DISTANCES.filter((b) => b.m >= 1000 && pr.best[b.m])
  return (
    <Card title="Rekor pribadi">
      {rows.length === 0 && !pr.longest && <p className="text-sm text-slate-500">Belum ada rekor.</p>}
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {rows.map((b) => {
          const r = pr.best[b.m]
          return (
            <button key={b.m} onClick={() => setView('workout', r.workoutId)} className="flex w-full items-center justify-between py-2 text-left">
              <span className="text-sm font-medium">{b.label}</span>
              <span className="flex items-baseline gap-2">
                <span className="text-[11px] text-slate-500">{shortDate(r.date)}</span>
                <span className="num text-lg font-semibold">{clock(r.value)}</span>
              </span>
            </button>
          )
        })}
        {pr.longest && (
          <button onClick={() => setView('workout', pr.longest!.workoutId)} className="flex w-full items-center justify-between py-2 text-left">
            <span className="text-sm font-medium">Terjauh</span>
            <span className="num text-lg font-semibold">{km(pr.longest.value)} km</span>
          </button>
        )}
      </div>
    </Card>
  )
}

function RouteThumb({ w }: { w: Workout }) {
  const pts = w.points
  if (pts.length < 2) return <div className="h-14 w-14 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800" />
  const step = Math.max(1, Math.floor(pts.length / 80))
  const k = Math.cos((pts[0].lat * Math.PI) / 180)
  const xs = pts.map((p) => p.lng * k)
  const ys = pts.map((p) => -p.lat)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const s = 44 / Math.max(x1 - x0, y1 - y0, 1e-9)
  const ox = (56 - (x1 - x0) * s) / 2
  const oy = (56 - (y1 - y0) * s) / 2
  const d = pts
    .filter((_, i) => i % step === 0 || i === pts.length - 1)
    .map((p, i) => `${i ? 'L' : 'M'}${(ox + (p.lng * k - x0) * s).toFixed(1)},${(oy + (-p.lat - y0) * s).toFixed(1)}`)
    .join('')
  return (
    <svg viewBox="0 0 56 56" className="h-14 w-14 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800">
      <path d={d} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="stroke-brand-600" />
    </svg>
  )
}

function RecentCard({ className, list }: { className?: string; list: Workout[] }) {
  const setView = useUi((s) => s.setView)
  return (
    <Card
      title="Lari terakhir"
      right={
        <button className="flex items-center hover:text-slate-900 dark:hover:text-white" onClick={() => setView('history')}>
          Lihat semua <ChevronRight size={14} />
        </button>
      }
      className={className}
    >
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {list.map((w) => (
          <button key={w.id} onClick={() => setView('workout', w.id)} className="flex w-full items-center gap-3 py-2.5 text-left">
            <RouteThumb w={w} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{w.name}</div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                {w.type === 'trail' ? <Mountain size={12} /> : <Footprints size={12} />}
                {new Date(w.startedAt).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}
                {w.source === 'strava' && <span className="rounded px-1 text-[9px] font-bold uppercase text-white" style={{ background: '#FC4C02' }}>Strava</span>}
              </div>
            </div>
            <div className="grid shrink-0 grid-cols-[3.25rem_2.75rem] gap-3 text-right sm:grid-cols-[3.5rem_3rem_4rem]">
              <Stat label="km" value={km(w.distance)} />
              <Stat label="pace" value={avgPace(w.movingTime, w.distance)} />
              <div className="hidden sm:block">
                <Stat label="waktu" value={clock(w.movingTime)} />
              </div>
            </div>
          </button>
        ))}
      </div>
    </Card>
  )
}

const HEAT = ['bg-slate-100 dark:bg-slate-800', 'bg-brand-100 dark:bg-brand-900', 'bg-brand-500/60', 'bg-brand-600', 'bg-brand-900 dark:bg-brand-500']

function CalendarCard({ list, today }: { list: Workout[]; today: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const WEEKS = 16
  const from = startOfWeek(today) - (WEEKS - 1) * WEEK
  const days = dailyKm(list, from, WEEKS * 7)
  const activeDays = days.filter((d) => d > 0).length
  const level = (d: number) => (d <= 0 ? 0 : d < 3 ? 1 : d < 6 ? 2 : d < 10 ? 3 : 4)

  return (
    <Card title="Kalender lari" right={hover != null ? `${shortDate(from + hover * DAY)} · ${days[hover].toFixed(1)} km` : `${activeDays} hari aktif`}>
      <div className="grid grid-flow-col grid-rows-7 gap-[3px]" onMouseLeave={() => setHover(null)}>
        {days.map((d, i) => {
          const future = from + i * DAY > today
          return (
            <div
              key={i}
              onMouseEnter={() => setHover(i)}
              className={`aspect-square rounded-[3px] ${future ? 'opacity-0' : HEAT[level(d)]} ${hover === i ? 'ring-2 ring-slate-950 dark:ring-white' : ''}`}
            />
          )
        })}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-slate-500">
        0 km
        {HEAT.map((c) => (
          <span key={c} className={`h-2.5 w-2.5 rounded-[2px] ${c}`} />
        ))}
        10+ km
      </div>
    </Card>
  )
}
