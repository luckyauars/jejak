export type LngLat = [number, number]
/** [lng, lat, elevation(m) | null] */
export type Coord = [number, number, number | null]

export type Activity = 'run' | 'trail'

export interface Segment {
  id?: number
  /** true = follow roads/trails via BRouter, false = straight line */
  snap: boolean
  coords: Coord[]
  loading?: boolean
  failed?: boolean
}

export interface RouteData {
  name: string
  activity: Activity
  waypoints: LngLat[]
  /** segments[i] connects waypoints[i] -> waypoints[i+1] */
  segments: Segment[]
}

export interface SavedRoute extends RouteData {
  id?: number
  createdAt: number
  updatedAt: number
  distance: number
  ascent: number
}

export interface Track {
  id?: number
  name: string
  startedAt: number
  points: { lng: number; lat: number; ele: number | null; t: number }[]
}

/** t = wall clock (ms), mt = cumulative moving time (s), d = cumulative distance (m) */
export interface RecPoint {
  lng: number
  lat: number
  ele: number | null
  t: number
  mt: number
  d: number
}

export interface ActivitySplit {
  km: number
  distance: number
  /** moving time (s) */
  time: number
  ascent: number
  descent: number
}

export interface Workout {
  id?: number
  name: string
  type: Activity
  startedAt: number
  endedAt: number
  points: RecPoint[]
  distance: number
  movingTime: number
  elapsed: number
  ascent: number
  descent: number
  splits: ActivitySplit[]
  /** fastest time (s) per distance, keyed by meters */
  best: Record<string, number>
  /** set while recording, so we can recover after a crash */
  inProgress?: boolean
  source?: 'strava'
  /** e.g. "strava:123", used to skip duplicates */
  externalId?: string
}
