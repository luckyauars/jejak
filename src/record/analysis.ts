import type { ActivitySplit, RecPoint } from '../types'

export const BEST_DISTANCES = [
  { m: 400, label: '400 m' },
  { m: 1000, label: '1K' },
  { m: 1609, label: '1 mil' },
  { m: 5000, label: '5K' },
  { m: 10000, label: '10K' },
  { m: 21097, label: 'Half' },
  { m: 42195, label: 'Full' },
]

/** Smoothed elevation over ±W m. Gaps are interpolated. */
export function smoothElevation(points: RecPoint[], W = 30): number[] {
  const n = points.length
  const raw = points.map((p) => p.ele)
  const known = raw.map((e, i) => (e == null ? -1 : i)).filter((i) => i >= 0)
  if (!known.length) return new Array(n).fill(0)
  const ele = new Array<number>(n)
  let k = 0
  for (let i = 0; i < n; i++) {
    while (k < known.length - 1 && known[k + 1] <= i) k++
    const a = known[k]
    const b = known[Math.min(k + 1, known.length - 1)]
    if (i <= a || a === b) ele[i] = raw[a]!
    else if (i >= b) ele[i] = raw[b]!
    else ele[i] = raw[a]! + ((raw[b]! - raw[a]!) * (points[i].d - points[a].d)) / (points[b].d - points[a].d || 1)
  }
  const out = new Array<number>(n)
  let lo = 0
  let hi = 0
  let sum = 0
  for (let i = 0; i < n; i++) {
    while (hi < n && points[hi].d <= points[i].d + W) sum += ele[hi++]
    while (points[lo].d < points[i].d - W) sum -= ele[lo++]
    out[i] = sum / (hi - lo)
  }
  return out
}

export function climb(ele: number[], threshold = 2) {
  let ascent = 0
  let descent = 0
  if (!ele.length) return { ascent, descent }
  let ref = ele[0]
  for (const e of ele) {
    if (e - ref > threshold) {
      ascent += e - ref
      ref = e
    } else if (ref - e > threshold) {
      descent += ref - e
      ref = e
    }
  }
  return { ascent, descent }
}

/** Interpolate a cumulative value (mt or t) at distance d. */
function atDistance(points: RecPoint[], d: number, key: 'mt' | 't', from = 0): { v: number; i: number } {
  let i = Math.max(1, from)
  while (i < points.length && points[i].d < d) i++
  if (i >= points.length) return { v: points[points.length - 1][key], i: points.length - 1 }
  const a = points[i - 1]
  const b = points[i]
  const f = (d - a.d) / (b.d - a.d || 1)
  return { v: a[key] + (b[key] - a[key]) * f, i }
}

export function computeSplits(points: RecPoint[], ele?: number[]): ActivitySplit[] {
  if (points.length < 2) return []
  const total = points[points.length - 1].d
  const splits: ActivitySplit[] = []
  let prevT = 0
  let idx = 1
  for (let km = 1; (km - 1) * 1000 < total; km++) {
    const end = Math.min(km * 1000, total)
    if (end - (km - 1) * 1000 < 20) break
    const r = atDistance(points, end, 'mt', idx)
    let up = 0
    let down = 0
    if (ele) {
      for (let i = idx; i <= r.i && i < points.length; i++) {
        if (points[i].d > end) break
        const de = ele[i] - ele[i - 1]
        if (de > 0) up += de
        else down -= de
      }
    }
    splits.push({ km, distance: end - (km - 1) * 1000, time: r.v - prevT, ascent: up, descent: down })
    prevT = r.v
    idx = r.i
  }
  return splits
}

/** Fastest moving time (s) for each target distance within one workout. */
export function bestEfforts(points: RecPoint[]): Record<string, number> {
  const out: Record<string, number> = {}
  if (points.length < 2) return out
  const total = points[points.length - 1].d
  for (const { m } of BEST_DISTANCES) {
    if (total < m) continue
    let best = Infinity
    let j = 0
    for (let i = 0; i < points.length; i++) {
      // first j where d[j] - d[i] >= m
      if (j < i) j = i
      while (j < points.length && points[j].d - points[i].d < m) j++
      if (j >= points.length) break
      const a = points[j - 1]
      const b = points[j]
      const target = points[i].d + m
      const f = (target - a.d) / (b.d - a.d || 1)
      const tEnd = a.mt + (b.mt - a.mt) * f
      best = Math.min(best, tEnd - points[i].mt)
    }
    if (isFinite(best)) out[m] = best
  }
  return out
}

/** Smoothed pace (s/km) sampled every `step` m, for the chart. */
export function paceSeries(points: RecPoint[], step = 25, window = 200): { d: number; pace: number }[] {
  if (points.length < 2) return []
  const total = points[points.length - 1].d
  const out: { d: number; pace: number }[] = []
  for (let d = Math.min(window, total); d <= total; d += step) {
    const a = atDistance(points, Math.max(0, d - window), 'mt')
    const b = atDistance(points, d, 'mt')
    const dist = Math.min(window, d)
    const pace = ((b.v - a.v) / dist) * 1000
    if (isFinite(pace) && pace > 0) out.push({ d, pace })
  }
  return out
}

export function summarize(points: RecPoint[]) {
  const ele = smoothElevation(points)
  const { ascent, descent } = climb(ele)
  const last = points[points.length - 1]
  return {
    distance: last?.d ?? 0,
    movingTime: last?.mt ?? 0,
    elapsed: points.length > 1 ? (last.t - points[0].t) / 1000 : 0,
    ascent,
    descent,
    splits: computeSplits(points, ele),
    best: bestEfforts(points),
    ele,
  }
}
