import type { ActivitySplit } from '../types'
import { formatPace } from '../lib/pace'

/** Km splits with speed bars. Longer bar = faster. */
export default function SplitBars({ splits }: { splits: ActivitySplit[] }) {
  if (!splits.length) return null
  const paces = splits.map((s) => s.time / (s.distance / 1000))
  const full = splits.filter((s) => s.distance >= 990)
  const fullPaces = full.map((s) => s.time / (s.distance / 1000))
  const fastest = fullPaces.length ? Math.min(...fullPaces) : Math.min(...paces)
  const slowest = Math.max(...paces)
  return (
    <div className="flex flex-col gap-1 text-xs tabular-nums">
      <div className="grid grid-cols-[2.5rem_3.2rem_1fr_3rem] gap-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        <span>Km</span>
        <span>Pace</span>
        <span />
        <span className="text-right">Elev</span>
      </div>
      {splits.map((s, i) => {
        const p = paces[i]
        const width = Math.min(100, Math.max(12, 35 + 65 * ((slowest - p) / (slowest - fastest || 1))))
        const isFast = p === fastest && s.distance >= 990
        return (
          <div key={s.km} className="grid grid-cols-[2.5rem_3.2rem_1fr_3rem] items-center gap-2">
            <span className="font-semibold">{s.distance < 990 ? (((s.km - 1) * 1000 + s.distance) / 1000).toFixed(2) : s.km}</span>
            <span className={isFast ? 'font-bold text-brand-600' : ''}>{formatPace(p)}</span>
            <span className="h-4 min-w-0 overflow-hidden rounded-r-md bg-slate-200 dark:bg-slate-800">
              <span className={`block h-full rounded-r-md ${isFast ? 'bg-brand-600' : 'bg-slate-400 dark:bg-slate-600'}`} style={{ width: `${width}%` }} />
            </span>
            <span className="text-right text-slate-500">{Math.round(s.ascent - s.descent) >= 0 ? '+' : ''}{Math.round(s.ascent - s.descent)}</span>
          </div>
        )
      })}
    </div>
  )
}
