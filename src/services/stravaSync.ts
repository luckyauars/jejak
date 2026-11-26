import { db } from '../db'
import { summarize } from '../record/analysis'
import type { RecPoint, Workout } from '../types'
import { getStreams, listActivities, loadAuth, patchAuth, type StravaActivity, type StravaStreams } from './strava'

const RUNS = new Set(['Run', 'TrailRun', 'VirtualRun'])
const FIRST_SYNC_DAYS = 30

export interface SyncResult {
  added: number
  skipped: number
}

export function streamsToPoints(start: number, s: StravaStreams): RecPoint[] {
  const ll = s.latlng?.data ?? []
  const time = s.time?.data ?? []
  const dist = s.distance?.data ?? []
  const alt = s.altitude?.data
  const moving = s.moving?.data
  const n = Math.min(ll.length, time.length, dist.length)
  const points: RecPoint[] = []
  let mt = 0
  for (let i = 0; i < n; i++) {
    const dt = i ? time[i] - time[i - 1] : 0
    // no moving stream: treat gaps over 30 s as a stop
    if (moving ? moving[i] : dt < 30) mt += dt
    points.push({ lat: ll[i][0], lng: ll[i][1], ele: alt?.[i] ?? null, t: start + time[i] * 1000, mt, d: dist[i] })
  }
  return points
}

async function importActivity(a: StravaActivity) {
  const externalId = `strava:${a.id}`
  if (await db.workouts.where('externalId').equals(externalId).count()) return 'exists'

  const start = Date.parse(a.start_date)
  const points = streamsToPoints(start, await getStreams(a.id))
  if (points.length < 2) return 'skipped'

  const s = summarize(points)
  const w: Workout = {
    name: a.name,
    type: a.sport_type === 'TrailRun' ? 'trail' : 'run',
    startedAt: start,
    endedAt: points[points.length - 1].t,
    points,
    distance: s.distance,
    movingTime: s.movingTime,
    elapsed: s.elapsed,
    ascent: s.ascent,
    descent: s.descent,
    splits: s.splits,
    best: s.best,
    source: 'strava',
    externalId,
  }
  await db.workouts.add(w)
  return 'added'
}

// Imports oldest first and bumps lastSync after each one,
// so a rate limit or lost connection just resumes next time.
export async function syncStrava(): Promise<SyncResult> {
  const after = loadAuth()?.lastSync ?? Math.floor(Date.now() / 1000) - FIRST_SYNC_DAYS * 86400
  patchAuth({ lastCheck: Date.now() })

  const list: StravaActivity[] = []
  for (let page = 1; page <= 5; page++) {
    const batch = await listActivities(after, page)
    list.push(...batch)
    if (batch.length < 100) break
  }
  list.sort((a, b) => Date.parse(a.start_date) - Date.parse(b.start_date))

  const res: SyncResult = { added: 0, skipped: 0 }
  for (const a of list) {
    if (!RUNS.has(a.sport_type)) continue
    // treadmill runs have no map
    const r = a.map?.summary_polyline ? await importActivity(a) : 'skipped'
    if (r === 'added') res.added++
    if (r === 'skipped') res.skipped++
    patchAuth({ lastSync: Math.floor(Date.parse(a.start_date) / 1000) })
  }
  return res
}
