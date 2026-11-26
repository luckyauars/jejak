import { useUi } from '../state/uiStore'
import { BASEMAPS } from '../map/styles'

export default function LayersMenu() {
  const ui = useUi()
  if (ui.panel !== 'layers') return null
  const Toggle = ({ k, label }: { k: 'terrain3d' | 'hillshade' | 'gradeColors'; label: string }) => (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1.5 text-sm">
      {label}
      <input type="checkbox" checked={ui[k]} onChange={() => ui.toggle(k)} className="h-5 w-5 accent-teal-600" />
    </label>
  )
  return (
    <div className="glass absolute right-[4.25rem] top-[7.5rem] z-20 w-60 rounded-2xl p-3">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Peta dasar</div>
      <div className="grid grid-cols-2 gap-1.5">
        {BASEMAPS.map((b) => (
          <button
            key={b.id}
            onClick={() => ui.setBasemap(b.id)}
            className={`rounded-xl px-2 py-2 text-sm font-medium ring-1 transition ${
              ui.basemap === b.id ? 'bg-slate-950 text-white ring-slate-950 dark:bg-white dark:text-slate-950 dark:ring-white' : 'ring-slate-200 hover:bg-slate-100 dark:ring-slate-700 dark:hover:bg-slate-800'
            }`}
          >
            {b.label}
          </button>
        ))}
      </div>
      <div className="mt-3 border-t border-slate-200 pt-2 dark:border-slate-700">
        <Toggle k="terrain3d" label="Terrain 3D" />
        <Toggle k="hillshade" label="Bayangan bukit" />
        <Toggle k="gradeColors" label="Warna tanjakan" />
      </div>
    </div>
  )
}
