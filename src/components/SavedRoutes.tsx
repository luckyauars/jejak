import { useEffect, useState } from 'react'
import { Footprints, Mountain, Trash2, X } from 'lucide-react'
import { db } from '../db'
import { useUi } from '../state/uiStore'
import { useRoute } from '../state/routeStore'
import { openRoute } from '../lib/actions'
import { formatDistance } from '../lib/pace'
import type { SavedRoute } from '../types'

export default function SavedRoutes() {
  const panel = useUi((s) => s.panel)
  const setPanel = useUi((s) => s.setPanel)
  const savedId = useRoute((s) => s.savedId)
  const [routes, setRoutes] = useState<SavedRoute[]>([])

  const refresh = async () => {
    setRoutes(await db.routes.orderBy('updatedAt').reverse().toArray())
  }
  useEffect(() => {
    if (panel === 'saved') void refresh()
  }, [panel])

  if (panel !== 'saved') return null
  const close = () => setPanel(null)

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 md:items-center" onClick={close}>
      <div className="glass flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl md:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 p-4 pb-2">
          <h2 className="flex-1 text-lg font-bold">Rute saya ({routes.length})</h2>
          <button className="icon-btn" onClick={close} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>
        <div className="overflow-y-auto px-4 pb-6">
          {routes.length ? (
              routes.map((r) => (
                <div key={r.id} className={`flex items-center gap-3 border-b border-slate-200/70 py-3 dark:border-slate-700/60 ${r.id === savedId ? 'text-brand-700 dark:text-brand-500' : ''}`}>
                  <button
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    onClick={() => {
                      openRoute(r, r.id)
                      close()
                    }}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                      {r.activity === 'run' ? <Footprints size={18} /> : <Mountain size={18} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{r.name}</span>
                      <span className="block text-xs text-slate-500">
                        {formatDistance(r.distance)} · ↑{Math.round(r.ascent)} m · {new Date(r.updatedAt).toLocaleDateString('id-ID')}
                      </span>
                    </span>
                  </button>
                  <button
                    className="icon-btn !h-9 !w-9 text-red-500"
                    aria-label="Hapus rute"
                    onClick={async () => {
                      if (!confirm(`Hapus "${r.name}"?`)) return
                      await db.routes.delete(r.id!)
                      void refresh()
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada rute tersimpan.</p>
            )}
        </div>
      </div>
    </div>
  )
}
