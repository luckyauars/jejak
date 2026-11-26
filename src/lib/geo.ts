import type { Coord, LngLat } from '../types'

const R = 6371008.8
const toRad = (d: number) => (d * Math.PI) / 180

export function haversine(a: LngLat | Coord, b: LngLat | Coord): number {
  const dLat = toRad(b[1] - a[1])
  const dLng = toRad(b[0] - a[0])
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

/** Straight line a->b with a point every ~step meters. */
export function densify(a: LngLat, b: LngLat, step = 30): Coord[] {
  const d = haversine(a, b)
  const n = Math.max(1, Math.ceil(d / step))
  const out: Coord[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, null])
  }
  return out
}

/** Local equirectangular projection in meters. Fine for short distances. */
function project(p: LngLat | Coord, lat0: number): [number, number] {
  return [toRad(p[0]) * R * Math.cos(toRad(lat0)), toRad(p[1]) * R]
}

/** Closest point on a polyline: segment index, t along it, distance (m) and the point. */
export function nearestOnLine(p: LngLat, line: (LngLat | Coord)[]) {
  let best = { index: 0, t: 0, dist: Infinity, point: [line[0][0], line[0][1]] as LngLat }
  const lat0 = p[1]
  const pp = project(p, lat0)
  for (let i = 0; i < line.length - 1; i++) {
    const a = project(line[i], lat0)
    const b = project(line[i + 1], lat0)
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const len2 = dx * dx + dy * dy
    let t = len2 ? ((pp[0] - a[0]) * dx + (pp[1] - a[1]) * dy) / len2 : 0
    t = Math.max(0, Math.min(1, t))
    const x = a[0] + dx * t
    const y = a[1] + dy * t
    const dist = Math.hypot(pp[0] - x, pp[1] - y)
    if (dist < best.dist) {
      best = {
        index: i,
        t,
        dist,
        point: [line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t],
      }
    }
  }
  return best
}

/** Ramer-Douglas-Peucker. Returns indices of the points to keep. */
export function simplifyIndices(line: (LngLat | Coord)[], tolerance: number): number[] {
  if (line.length < 3) return line.map((_, i) => i)
  const lat0 = line[0][1]
  const pts = line.map((p) => project(p, lat0))
  const keep = new Uint8Array(line.length)
  keep[0] = keep[line.length - 1] = 1
  const stack: [number, number][] = [[0, line.length - 1]]
  while (stack.length) {
    const [s, e] = stack.pop()!
    let maxD = 0
    let idx = -1
    const [ax, ay] = pts[s]
    const [bx, by] = pts[e]
    const dx = bx - ax
    const dy = by - ay
    const len = Math.hypot(dx, dy)
    for (let i = s + 1; i < e; i++) {
      const [px, py] = pts[i]
      const d = len ? Math.abs(dy * px - dx * py + bx * ay - by * ax) / len : Math.hypot(px - ax, py - ay)
      if (d > maxD) {
        maxD = d
        idx = i
      }
    }
    if (idx >= 0 && maxD > tolerance) {
      keep[idx] = 1
      stack.push([s, idx], [idx, e])
    }
  }
  const out: number[] = []
  keep.forEach((k, i) => k && out.push(i))
  return out
}
