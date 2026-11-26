import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import type { Activity, LngLat, RouteData } from '../types'

const r = (n: number) => Math.round(n * 1e5)

/**
 * Compact share format. Snapped segments store only a flag and get re-routed on open.
 * Manual segments store delta-encoded coords.
 */
interface Packed {
  v: 1
  n: string
  a: Activity
  w: number[]
  s: (0 | 1 | number[])[]
}

export function encodeRoute(route: RouteData): string {
  const packed: Packed = {
    v: 1,
    n: route.name,
    a: route.activity,
    w: route.waypoints.flatMap(([x, y]) => [r(x), r(y)]),
    s: route.segments.map((s) => {
      if (s.snap) return 1
      if (s.coords.length <= 2) return 0
      const out: number[] = []
      let px = 0
      let py = 0
      for (const c of s.coords) {
        const x = r(c[0])
        const y = r(c[1])
        out.push(x - px, y - py)
        px = x
        py = y
      }
      return out
    }),
  }
  return compressToEncodedURIComponent(JSON.stringify(packed))
}

export function decodeRoute(code: string): RouteData | null {
  try {
    const p = JSON.parse(decompressFromEncodedURIComponent(code) ?? '') as Packed
    if (p.v !== 1) return null
    const waypoints: LngLat[] = []
    for (let i = 0; i < p.w.length; i += 2) waypoints.push([p.w[i] / 1e5, p.w[i + 1] / 1e5])
    return {
      name: p.n,
      activity: p.a,
      waypoints,
      segments: p.s.map((s) => {
        if (s === 1) return { snap: true, coords: [] }
        if (s === 0) return { snap: false, coords: [] }
        const coords: [number, number, null][] = []
        let x = 0
        let y = 0
        for (let k = 0; k < s.length; k += 2) {
          x += s[k]
          y += s[k + 1]
          coords.push([x / 1e5, y / 1e5, null])
        }
        return { snap: false, coords }
      }),
    }
  } catch {
    return null
  }
}

export function shareUrl(route: RouteData): string {
  return `${location.origin}${location.pathname}#r=${encodeRoute(route)}`
}

export function routeFromHash(): RouteData | null {
  const m = location.hash.match(/#r=([^&]+)/)
  return m ? decodeRoute(m[1]) : null
}
