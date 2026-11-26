import type { Activity, Coord, LngLat } from '../types'

// run: shortest walkable path (ignores one-way, allows main roads, no motorways)
// trail: prefers footpaths and mountain trails
const PROFILE: Record<Activity, string> = {
  run: 'shortest',
  trail: 'hiking-mountain',
}

const cache = new Map<string, Coord[]>()

export async function fetchSegment(a: LngLat, b: LngLat, activity: Activity, signal?: AbortSignal): Promise<Coord[]> {
  const key = `${activity}|${a.map((n) => n.toFixed(6))}|${b.map((n) => n.toFixed(6))}`
  const hit = cache.get(key)
  if (hit) return hit

  const url =
    `https://brouter.de/brouter?lonlats=${a[0]},${a[1]}|${b[0]},${b[1]}` +
    `&profile=${PROFILE[activity]}&alternativeidx=0&format=geojson`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`BRouter ${res.status}`)
  const json = await res.json()
  const geom = json?.features?.[0]?.geometry
  if (!geom || geom.type !== 'LineString') throw new Error('Rute tidak ditemukan')
  const coords: Coord[] = (geom.coordinates as number[][]).map((c) => [c[0], c[1], c.length > 2 ? c[2] : null])
  cache.set(key, coords)
  return coords
}
