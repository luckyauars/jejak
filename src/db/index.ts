import Dexie, { type EntityTable } from 'dexie'
import type { SavedRoute, Track, Workout } from '../types'
import { haversine } from '../lib/geo'
import { summarize } from '../record/analysis'

export const db = new Dexie('jejak') as Dexie & {
  routes: EntityTable<SavedRoute, 'id'>
  tracks: EntityTable<Track, 'id'>
  workouts: EntityTable<Workout, 'id'>
}

db.version(1).stores({
  routes: '++id, updatedAt',
  tracks: '++id, startedAt',
})

// v2: convert old tracks into full workouts.
db.version(2)
  .stores({ routes: '++id, updatedAt', tracks: '++id, startedAt', workouts: '++id, startedAt' })
  .upgrade(async (tx) => {
    const tracks = (await tx.table('tracks').toArray()) as Track[]
    for (const tr of tracks) {
      if (tr.points.length < 2) continue
      let d = 0
      const points = tr.points.map((p, i) => {
        if (i) d += haversine([tr.points[i - 1].lng, tr.points[i - 1].lat], [p.lng, p.lat])
        return { ...p, d, mt: (p.t - tr.points[0].t) / 1000 }
      })
      const s = summarize(points)
      const w: Workout = {
        name: tr.name,
        type: 'run',
        startedAt: tr.startedAt,
        endedAt: points[points.length - 1].t,
        points,
        distance: s.distance,
        movingTime: s.movingTime,
        elapsed: s.elapsed,
        ascent: s.ascent,
        descent: s.descent,
        splits: s.splits,
        best: s.best,
      }
      await tx.table('workouts').add(w)
    }
  })

// v3: index externalId for imported (Strava) workouts.
db.version(3).stores({ routes: '++id, updatedAt', tracks: '++id, startedAt', workouts: '++id, startedAt, externalId' })
