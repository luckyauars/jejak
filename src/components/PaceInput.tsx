import { useEffect, useState } from 'react'
import { useRoute } from '../state/routeStore'
import { formatPace, parsePace } from '../lib/pace'

export default function PaceInput() {
  const activity = useRoute((s) => s.activity)
  const pace = useRoute((s) => s.pace[s.activity])
  const setPace = useRoute((s) => s.setPace)
  const [text, setText] = useState(formatPace(pace))
  useEffect(() => setText(formatPace(pace)), [pace])

  const commit = () => {
    const v = parsePace(text)
    if (v) setPace(activity, v)
    else setText(formatPace(pace))
  }
  const step = (d: number) => setPace(activity, Math.max(120, Math.min(3600, pace + d)))

  return (
    <div className="flex items-center gap-2">
      <label className="text-xs text-slate-500 dark:text-slate-400">
        Flat pace
        <span className="block text-[10px] opacity-75">{activity === 'run' ? 'grade adjusted (GAP)' : 'Tobler model'}</span>
      </label>
      <div className="ml-auto flex items-center rounded-xl border border-slate-200 dark:border-slate-800">
        <button className="h-9 w-9 text-lg" onClick={() => step(-5)} aria-label="Faster pace">
          −
        </button>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          inputMode="decimal"
          className="num w-14 bg-transparent text-center text-lg font-semibold outline-none"
          aria-label="Pace in minutes per km"
        />
        <button className="h-9 w-9 text-lg" onClick={() => step(5)} aria-label="Slower pace">
          +
        </button>
      </div>
      <span className="text-xs text-slate-500">/km</span>
    </div>
  )
}
