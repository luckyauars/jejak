import { useEffect, useState } from 'react'
import { db } from '../db'
import type { Workout } from '../types'
import { useSync } from './syncStore'

/** Finished workouts, newest first. Reloads after a Strava sync. */
export function useWorkouts() {
  const version = useSync((s) => s.version)
  const [list, setList] = useState<Workout[] | null>(null)
  useEffect(() => {
    let alive = true
    db.workouts
      .orderBy('startedAt')
      .reverse()
      .toArray()
      .then((ws) => alive && setList(ws.filter((w) => !w.inProgress)))
    return () => {
      alive = false
    }
  }, [version])
  return list
}
