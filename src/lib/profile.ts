import type { Activity, Coord, Segment } from '../types'
import { haversine } from './geo'
import { gradeFactor } from './pace'

export interface ProfilePoint {
  lng: number
  lat: number
  /** cumulative distance (m) */
  d: number
  /** smoothed elevation (m) */
  ele: number
  /** grade to the next point (0.1 = 10%) */
  grade: number
  /** cumulative time (s) */
  t: number
}

export interface Split {
  km: number
  distance: number
  time: number
  ascent: number
  descent: number
}

export interface RouteStats {
  points: ProfilePoint[]
  distance: number
  ascent: number
  descent: number
  minEle: number
  maxEle: number
  time: number
  splits: Split[]
  hasElevation: boolean
}

export const EMPTY_STATS: RouteStats = {
  points: [],
  distance: 0,
  ascent: 0,
  descent: 0,
  minEle: 0,
  maxEle: 0,
  time: 0,
  splits: [],
  hasElevation: false,
}

export function joinSegments(segments: Segment[]): Coord[] {
  const out: Coord[] = []
  for (const s of segments) {
    if (!s.coords.length) continue
    const start = out.length && s.coords[0][0] === out[out.length - 1][0] && s.coords[0][1] === out[out.length - 1][1] ? 1 : 0
    for (let i = start; i < s.coords.length; i++) out.push(s.coords[i])
  }
  return out
}

export function computeStats(coords: Coord[], activity: Activity, flatPace: number): RouteStats {
  if (coords.length < 2) return EMPTY_STATS
  const n = coords.length
  const dist = new Float64Array(n)
  for (let i = 1; i < n; i++) dist[i] = dist[i - 1] + haversine(coords[i - 1], coords[i])

  // Fill missing elevation by linear interpolation.
  const raw = coords.map((c) => c[2])
  const known = raw.map((e, i) => (e == null ? -1 : i)).filter((i) => i >= 0)
  const hasElevation = known.length > 0
  const ele = new Float64Array(n)
  if (hasElevation) {
    let k = 0
    for (let i = 0; i < n; i++) {
      while (k < known.length - 1 && known[k + 1] <= i) k++
      const a = known[k]
      const b = known[Math.min(k + 1, known.length - 1)]
      if (i <= a || a === b) ele[i] = raw[a]!
      else if (i >= b) ele[i] = raw[b]!
      else ele[i] = raw[a]! + ((raw[b]! - raw[a]!) * (dist[i] - dist[a])) / (dist[b] - dist[a] || 1)
    }
  }

  // Smooth over ±40 m to hide DEM noise.
  const smooth = new Float64Array(n)
  const W = 40
  let lo = 0
  let hi = 0
  let sum = 0
  for (let i = 0; i < n; i++) {
    while (hi < n && dist[hi] <= dist[i] + W) sum += ele[hi++]
    while (dist[lo] < dist[i] - W) sum -= ele[lo++]
    smooth[i] = sum / (hi - lo)
  }

  // Ascent/descent with 2 m hysteresis.
  let ascent = 0
  let descent = 0
  let ref = smooth[0]
  for (let i = 1; i < n; i++) {
    const diff = smooth[i] - ref
    if (diff > 2) {
      ascent += diff
      ref = smooth[i]
    } else if (diff < -2) {
      descent -= diff
      ref = smooth[i]
    }
  }

  const points: ProfilePoint[] = new Array(n)
  let t = 0
  let minEle = Infinity
  let maxEle = -Infinity
  for (let i = 0; i < n; i++) {
    // grade over the next ~50 m, otherwise it's too jumpy
    let j = i + 1
    while (j < n - 1 && dist[j] - dist[i] < 50) j++
    const dd = j < n ? dist[j] - dist[i] : 0
    const grade = dd > 1 && hasElevation ? (smooth[j] - smooth[i]) / dd : 0
    points[i] = { lng: coords[i][0], lat: coords[i][1], d: dist[i], ele: smooth[i], grade, t }
    if (i < n - 1) {
      const seg = dist[i + 1] - dist[i]
      t += (seg / 1000) * flatPace * gradeFactor(grade, activity)
    }
    minEle = Math.min(minEle, smooth[i])
    maxEle = Math.max(maxEle, smooth[i])
  }

  const splits: Split[] = []
  let kmStart = 0
  let tStart = 0
  let up = 0
  let down = 0
  for (let i = 1; i < n; i++) {
    const de = smooth[i] - smooth[i - 1]
    if (de > 0) up += de
    else down -= de
    const boundary = (splits.length + 1) * 1000
    if (dist[i] >= boundary || i === n - 1) {
      splits.push({
        km: splits.length + 1,
        distance: dist[i] - kmStart,
        time: points[i].t - tStart,
        ascent: up,
        descent: down,
      })
      kmStart = dist[i]
      tStart = points[i].t
      up = down = 0
    }
  }

  return {
    points,
    distance: dist[n - 1],
    ascent,
    descent,
    minEle: hasElevation ? minEle : 0,
    maxEle: hasElevation ? maxEle : 0,
    time: t,
    splits,
    hasElevation,
  }
}

/** Grade color for map and charts. */
export function gradeColor(g: number): string {
  const p = g * 100
  if (p <= -12) return '#1d4ed8'
  if (p <= -6) return '#0ea5e9'
  if (p < 3) return '#10b981'
  if (p < 6) return '#eab308'
  if (p < 10) return '#f97316'
  if (p < 15) return '#ef4444'
  return '#7f1d1d'
}

export const GRADE_LEGEND = [
  { c: '#1d4ed8', l: '≤ -12%' },
  { c: '#0ea5e9', l: '-6%' },
  { c: '#10b981', l: 'datar' },
  { c: '#eab308', l: '3%' },
  { c: '#f97316', l: '6%' },
  { c: '#ef4444', l: '10%' },
  { c: '#7f1d1d', l: '≥ 15%' },
]

/** Interpolated profile point at distance d. */
export function pointAtDistance(points: ProfilePoint[], d: number): ProfilePoint | null {
  if (!points.length) return null
  let lo = 0
  let hi = points.length - 1
  if (d <= 0) return points[0]
  if (d >= points[hi].d) return points[hi]
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (points[mid].d <= d) lo = mid
    else hi = mid
  }
  const a = points[lo]
  const b = points[hi]
  const f = (d - a.d) / (b.d - a.d || 1)
  return {
    lng: a.lng + (b.lng - a.lng) * f,
    lat: a.lat + (b.lat - a.lat) * f,
    d,
    ele: a.ele + (b.ele - a.ele) * f,
    grade: a.grade,
    t: a.t + (b.t - a.t) * f,
  }
}
