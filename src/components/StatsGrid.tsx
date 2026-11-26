import { Ruler, Timer, TrendingDown, TrendingUp } from 'lucide-react'
import type { RouteStats } from '../lib/profile'
import { formatDistance, formatPace } from '../lib/pace'
import { clock } from '../record/format'

export default function StatsGrid({ stats, compact = false }: { stats: RouteStats; compact?: boolean }) {
  const items = [
    { icon: Ruler, label: 'Distance', value: formatDistance(stats.distance) },
    { icon: TrendingUp, label: 'Climb', value: `${Math.round(stats.ascent)} m` },
    { icon: TrendingDown, label: 'Descent', value: `${Math.round(stats.descent)} m` },
    { icon: Timer, label: 'Est. time', value: stats.distance ? clock(stats.time) : '–' },
  ]
  return (
    <div className={`grid grid-cols-4 ${compact ? 'gap-1' : 'gap-y-2'}`}>
      {items.map(({ icon: Icon, label, value }, i) => (
        <div key={label} className={`min-w-0 px-2 ${i ? 'border-l border-slate-200 dark:border-slate-800' : 'pl-0'}`}>
          <div className="label flex items-center gap-1">
            <Icon size={11} />
            {label}
          </div>
          <div className="num truncate text-[26px] font-semibold leading-tight">{value}</div>
        </div>
      ))}
      {!compact && stats.distance > 0 && (
        <div className="col-span-4 flex justify-between border-t border-slate-200 pt-2 text-[11px] text-slate-500 dark:border-slate-800">
          <span>Avg pace {formatPace(stats.time / (stats.distance / 1000))}/km</span>
          {stats.hasElevation && (
            <span>
              Elevasi {Math.round(stats.minEle)}–{Math.round(stats.maxEle)} m
            </span>
          )}
        </div>
      )}
    </div>
  )
}
