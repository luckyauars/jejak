import { db } from '../db'
import { useRoute } from '../state/routeStore'
import { computeStats, joinSegments } from './profile'
import { downloadFile, importRouteFile, safeFilename, toGpx } from './gpx'
import { shareUrl } from './share'
import { fitTo } from '../map/mapInstance'
import type { RouteData } from '../types'

const current = (): RouteData => {
  const s = useRoute.getState()
  return { name: s.name, activity: s.activity, waypoints: s.waypoints, segments: s.segments }
}

const defaultName = () => {
  const s = useRoute.getState()
  return s.name.trim() || `${s.activity === 'run' ? 'Lari' : 'Trail'} ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`
}

export async function saveCurrent() {
  const s = useRoute.getState()
  if (s.waypoints.length < 2) return
  const name = defaultName()
  if (!s.name.trim()) s.setName(name)
  const stats = computeStats(joinSegments(s.segments), s.activity, s.pace[s.activity])
  const now = Date.now()
  const rec = {
    ...current(),
    name,
    segments: s.segments.map((x) => ({ snap: x.snap, coords: x.coords })),
    distance: stats.distance,
    ascent: stats.ascent,
    updatedAt: now,
  }
  if (s.savedId != null && (await db.routes.get(s.savedId))) {
    await db.routes.update(s.savedId, rec)
  } else {
    const id = await db.routes.add({ ...rec, createdAt: now })
    s.setSavedId(id as number)
  }
  s.showToast(`Tersimpan: ${name}`)
}

export function exportGpx() {
  const s = useRoute.getState()
  const coords = joinSegments(s.segments)
  if (coords.length < 2) return
  const name = defaultName()
  downloadFile(`${safeFilename(name)}.gpx`, toGpx(name, coords))
}

export async function importFile(file: File) {
  const s = useRoute.getState()
  try {
    const route = await importRouteFile(file)
    openRoute(route)
    s.showToast(`Diimpor: ${route.name}`)
  } catch (e) {
    s.showToast(e instanceof Error ? e.message : 'Gagal membaca file')
  }
}

export async function shareCurrent() {
  const s = useRoute.getState()
  if (s.waypoints.length < 2) return
  const url = shareUrl({ ...current(), name: defaultName() })
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title: defaultName(), url })
      return
    }
    await navigator.clipboard.writeText(url)
    s.showToast('Link rute disalin ke clipboard')
  } catch {
    window.prompt('Salin link rute:', url)
  }
}

/** Load a route and fit the map once every segment has been routed. */
export function openRoute(route: RouteData, savedId?: number) {
  useRoute.getState().load(route, savedId)
  fitTo(route.waypoints)
  const fitAll = () => fitTo(joinSegments(useRoute.getState().segments).map((c) => [c[0], c[1]]))
  if (!useRoute.getState().segments.some((s) => s.loading)) return fitAll()
  const unsub = useRoute.subscribe((s) => {
    if (s.segments.some((x) => x.loading)) return
    unsub()
    fitAll()
  })
}
