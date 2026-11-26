import { useEffect, useRef, useState } from 'react'
import { MapPin, Search, X } from 'lucide-react'
import { searchPlaces, type Place } from '../services/geocode'
import { mapRef } from '../map/mapInstance'

export default function SearchBox() {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [open, setOpen] = useState(false)
  const ctrl = useRef<AbortController | null>(null)

  useEffect(() => {
    if (q.trim().length < 3) {
      setResults([])
      return
    }
    const t = setTimeout(async () => {
      ctrl.current?.abort()
      ctrl.current = new AbortController()
      const c = mapRef.current?.getCenter()
      try {
        setResults(await searchPlaces(q, c ? [c.lng, c.lat] : undefined, ctrl.current.signal))
        setOpen(true)
      } catch {
        /* aborted */
      }
    }, 300)
    return () => clearTimeout(t)
  }, [q])

  const go = (p: Place) => {
    const map = mapRef.current
    if (!map) return
    if (p.bbox) map.fitBounds([[p.bbox[0], p.bbox[1]], [p.bbox[2], p.bbox[3]]], { maxZoom: 16, padding: 40 })
    else map.flyTo({ center: [p.lng, p.lat], zoom: 15 })
    setOpen(false)
    setQ(p.name)
    ;(document.activeElement as HTMLElement | null)?.blur()
  }

  return (
    <div className="relative min-w-0 flex-1 md:w-80 md:flex-none">
      <div className="glass flex h-12 items-center gap-2 rounded-2xl px-3">
        <Search size={18} className="shrink-0 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          onKeyDown={(e) => e.key === 'Enter' && results[0] && go(results[0])}
          placeholder="Search places, mountains, parks…"
          className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-slate-400"
        />
        {q && (
          <button onClick={() => (setQ(''), setResults([]))} aria-label="Clear search" className="text-slate-400">
            <X size={18} />
          </button>
        )}
      </div>
      {open && results.length > 0 && (
        <ul className="glass absolute inset-x-0 top-14 z-30 overflow-hidden rounded-2xl py-1">
          {results.map((p, i) => (
            <li key={i}>
              <button onClick={() => go(p)} className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800">
                <MapPin size={16} className="mt-0.5 shrink-0 text-brand-600" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{p.name}</span>
                  <span className="block truncate text-xs text-slate-500">{p.detail}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
