import type { Workout } from '../types'
import { BEST_DISTANCES } from './analysis'

export interface PR {
  label: string
  value: number
  workoutId: number
  date: number
}

/** Personal records across all workouts. */
export function personalRecords(ws: Workout[]) {
  const best: Record<string, PR> = {}
  let longest: PR | null = null
  let climb: PR | null = null
  for (const w of ws) {
    if (w.inProgress || w.id == null) continue
    for (const { m, label } of BEST_DISTANCES) {
      const t = w.best[m]
      if (t != null && (!best[m] || t < best[m].value)) best[m] = { label, value: t, workoutId: w.id, date: w.startedAt }
    }
    if (!longest || w.distance > longest.value) longest = { label: 'Terjauh', value: w.distance, workoutId: w.id, date: w.startedAt }
    if (!climb || w.ascent > climb.value) climb = { label: 'Tanjakan terbanyak', value: w.ascent, workoutId: w.id, date: w.startedAt }
  }
  return { best, longest, climb }
}

/** Distances where this workout set (or tied) the record. */
export function prsIn(w: Workout, all: Workout[]): Set<string> {
  const { best } = personalRecords(all)
  const out = new Set<string>()
  for (const k of Object.keys(w.best)) if (best[k] && best[k].workoutId === w.id) out.add(k)
  return out
}

export function startOfWeek(ms: number) {
  const d = new Date(ms)
  const day = (d.getDay() + 6) % 7 // Monday = 0
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - day)
  return d.getTime()
}

export function totals(ws: Workout[], from: number) {
  const list = ws.filter((w) => !w.inProgress && w.startedAt >= from)
  return {
    count: list.length,
    distance: list.reduce((a, w) => a + w.distance, 0),
    time: list.reduce((a, w) => a + w.movingTime, 0),
    ascent: list.reduce((a, w) => a + w.ascent, 0),
  }
}
