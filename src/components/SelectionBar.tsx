import { Route, Spline, Trash2, X } from 'lucide-react'
import { useRoute } from '../state/routeStore'

export default function SelectionBar() {
  const selected = useRoute((s) => s.selected)
  const count = useRoute((s) => s.waypoints.length)
  const segments = useRoute((s) => s.segments)
  const { removeWaypoint, toggleSegmentSnap, select } = useRoute.getState()
  if (selected == null || selected >= count) return null
  const next = segments[selected]

  return (
    <div className="absolute inset-x-0 top-[4.5rem] z-20 flex justify-center px-3 md:left-[400px]">
      <div className="glass flex items-center gap-1 rounded-2xl p-1 text-sm">
        <span className="px-2 font-semibold">Point {selected + 1}</span>
        {next && (
          <button className="btn-ghost" onClick={() => toggleSegmentSnap(selected)} title="Change the next segment type">
            {next.snap ? <Spline size={16} /> : <Route size={16} />}
            {next.snap ? 'Make straight' : 'Follow roads'}
          </button>
        )}
        <button className="btn-ghost text-red-600 dark:text-red-400" onClick={() => removeWaypoint(selected)}>
          <Trash2 size={16} /> Remove
        </button>
        <button className="icon-btn !h-9 !w-9" onClick={() => select(null)} aria-label="Close">
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
