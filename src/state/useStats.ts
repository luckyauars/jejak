import { useMemo } from 'react'
import { useRoute } from './routeStore'
import { computeStats, joinSegments } from '../lib/profile'

export function useStats() {
  const segments = useRoute((s) => s.segments)
  const activity = useRoute((s) => s.activity)
  const pace = useRoute((s) => s.pace[s.activity])
  const coords = useMemo(() => joinSegments(segments), [segments])
  const stats = useMemo(() => computeStats(coords, activity, pace), [coords, activity, pace])
  return { coords, stats }
}
