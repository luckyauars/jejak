import type { Split } from '../lib/profile'
import { formatDuration, formatPace } from '../lib/pace'

export default function SplitsTable({ splits }: { splits: Split[] }) {
  if (!splits.length) return null
  return (
    <table className="w-full text-xs tabular-nums">
      <thead className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
        <tr>
          <th className="py-1 text-left font-medium">Km</th>
          <th className="text-right font-medium">Pace</th>
          <th className="text-right font-medium">Waktu</th>
          <th className="text-right font-medium">Naik</th>
          <th className="text-right font-medium">Turun</th>
        </tr>
      </thead>
      <tbody>
        {splits.map((s) => (
          <tr key={s.km} className="border-t border-slate-200/70 dark:border-slate-700/60">
            <td className="py-1 font-semibold">
              {s.distance < 990 ? (((s.km - 1) * 1000 + s.distance) / 1000).toFixed(2) : s.km}
            </td>
            <td className="text-right">{formatPace(s.time / (s.distance / 1000))}</td>
            <td className="text-right">{formatDuration(s.time)}</td>
            <td className="text-right text-slate-700 dark:text-slate-300">+{Math.round(s.ascent)}</td>
            <td className="text-right text-slate-500">-{Math.round(s.descent)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
