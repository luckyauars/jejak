import { create } from 'zustand'
import type { Activity, ActivitySplit, RecPoint, Workout } from '../types'
import { haversine } from '../lib/geo'
import { addElevation } from '../services/elevation'
import { db } from '../db'
import { computeSplits, summarize } from './analysis'
import { watchLocation, type Fix } from './location'

export type RecStatus = 'idle' | 'recording' | 'paused'

interface RecState {
  status: RecStatus
  type: Activity
  autoPause: boolean
  autoPaused: boolean
  gps: Fix | null
  gpsError: string | null
  points: RecPoint[]
  distance: number
  movingTime: number
  /** wall time of the last movingTime update, so the timer can tick smoothly */
  mtWall: number
  startedAt: number
  currentPace: number | null
  splits: ActivitySplit[]
  workoutId?: number

  startGps: () => Promise<void>
  stopGps: () => void
  setType: (t: Activity) => void
  setAutoPause: (v: boolean) => void
  start: () => void
  pause: () => void
  resume: () => void
  finish: () => Promise<number | undefined>
  discard: () => Promise<void>
  recover: (w: Workout) => void
  save: () => Promise<void>
}

const MAX_ACC = 30 // m
const MAX_SPEED = 12 // m/s, anything faster is a GPS jump
const PAUSE_SPEED = 0.45 // m/s
const RESUME_SPEED = 0.9

let stopWatch: (() => void) | null = null
let lastT = 0
let gapNext = false
let recent: Fix[] = []
let saveTimer: ReturnType<typeof setInterval> | undefined

export const useRecorder = create<RecState>((set, get) => {
  function onFix(f: Fix) {
    set({ gps: f, gpsError: null })
    const s = get()
    if (s.status !== 'recording' || f.acc > MAX_ACC) return

    const pts = s.points
    const last = pts[pts.length - 1]
    const now = Date.now()
    if (!last) {
      lastT = f.t
      set({ points: [{ lng: f.lng, lat: f.lat, ele: f.ele, t: f.t, mt: 0, d: 0 }], mtWall: now })
      return
    }
    const dt = (f.t - lastT) / 1000
    if (dt <= 0) return
    const dist = haversine([last.lng, last.lat], [f.lng, f.lat])
    if (!gapNext && dist / Math.max(dt, (f.t - last.t) / 1000) > MAX_SPEED) return

    // Auto-pause on the average speed over the last ~10 s.
    recent.push(f)
    while (recent.length > 2 && f.t - recent[0].t > 12000) recent.shift()
    const span = (f.t - recent[0].t) / 1000
    const wSpeed = span > 0 ? haversine([recent[0].lng, recent[0].lat], [f.lng, f.lat]) / span : 0
    let autoPaused = s.autoPaused
    if (s.autoPause) {
      if (!autoPaused && span >= 8 && wSpeed < PAUSE_SPEED) autoPaused = true
      else if (autoPaused && (wSpeed > RESUME_SPEED || (f.speed ?? 0) > 1.2)) autoPaused = false
    } else autoPaused = false

    let movingTime = s.movingTime
    if (autoPaused && !s.autoPaused) {
      // we only notice a stop after ~8 s, so take that time back
      movingTime = Math.min(movingTime, pts[pts.length - 1].mt + 2)
    } else if (!autoPaused && !gapNext) movingTime += Math.min(dt, 10)
    lastT = f.t

    let points = pts
    let distance = s.distance
    if (gapNext) {
      // first point after a manual pause: don't add distance
      points = [...pts, { lng: f.lng, lat: f.lat, ele: f.ele, t: f.t, mt: movingTime, d: distance }]
      gapNext = false
    } else if (dist >= Math.max(3, f.acc * 0.3) && !autoPaused) {
      distance += dist
      points = [...pts, { lng: f.lng, lat: f.lat, ele: f.ele, t: f.t, mt: movingTime, d: distance }]
    }

    // Current pace over the last ~30 s of movement.
    let currentPace: number | null = null
    if (!autoPaused) {
      let i = points.length - 1
      while (i > 0 && movingTime - points[i].mt < 30) i--
      const dd = distance - points[i].d
      if (dd > 25) currentPace = ((movingTime - points[i].mt) / dd) * 1000
    }

    const kmChanged = Math.floor(distance / 1000) !== Math.floor(s.distance / 1000)
    set({
      points,
      distance,
      movingTime,
      mtWall: now,
      autoPaused,
      currentPace,
      splits: kmChanged || !s.splits.length ? computeSplits(points) : s.splits,
    })
    if (autoPaused !== s.autoPaused) navigator.vibrate?.(autoPaused ? [120, 80, 120] : 200)
  }

  const toWorkout = (inProgress: boolean): Workout => {
    const s = get()
    const sum = summarize(s.points)
    const d = new Date(s.startedAt)
    const part = d.getHours() < 11 ? 'Pagi' : d.getHours() < 15 ? 'Siang' : d.getHours() < 18 ? 'Sore' : 'Malam'
    return {
      id: s.workoutId,
      name: `${s.type === 'run' ? 'Lari' : 'Trail'} ${part}`,
      type: s.type,
      startedAt: s.startedAt,
      endedAt: s.points[s.points.length - 1]?.t ?? Date.now(),
      points: s.points,
      distance: sum.distance,
      movingTime: sum.movingTime,
      elapsed: sum.elapsed,
      ascent: sum.ascent,
      descent: sum.descent,
      splits: sum.splits,
      best: sum.best,
      inProgress,
    }
  }

  async function persist() {
    const s = get()
    if (s.points.length < 2) return
    const w = toWorkout(true)
    if (s.workoutId == null) set({ workoutId: (await db.workouts.add(w)) as number })
    else await db.workouts.put(w)
  }

  const reset = () => {
    clearInterval(saveTimer)
    recent = []
    gapNext = false
    set({ status: 'idle', points: [], distance: 0, movingTime: 0, splits: [], currentPace: null, autoPaused: false, workoutId: undefined })
  }

  return {
    status: 'idle',
    type: 'run',
    autoPause: true,
    autoPaused: false,
    gps: null,
    gpsError: null,
    points: [],
    distance: 0,
    movingTime: 0,
    mtWall: 0,
    startedAt: 0,
    currentPace: null,
    splits: [],

    startGps: async () => {
      if (stopWatch) return
      stopWatch = () => {}
      try {
        stopWatch = await watchLocation(onFix, (gpsError) => set({ gpsError }))
      } catch (e) {
        stopWatch = null
        set({ gpsError: e instanceof Error ? e.message : 'GPS gagal dimulai' })
      }
    },
    stopGps: () => {
      if (get().status !== 'idle') return
      stopWatch?.()
      stopWatch = null
      set({ gps: null })
    },
    setType: (type) => set({ type }),
    setAutoPause: (autoPause) => set({ autoPause, autoPaused: autoPause && get().autoPaused }),

    start: () => {
      reset()
      set({ status: 'recording', startedAt: Date.now(), mtWall: Date.now() })
      void get().startGps()
      saveTimer = setInterval(() => void persist(), 15000)
    },
    pause: () => {
      set({ status: 'paused', currentPace: null })
      void persist()
    },
    resume: () => {
      gapNext = true
      recent = []
      set({ status: 'recording', autoPaused: false, mtWall: Date.now() })
    },

    finish: async () => {
      clearInterval(saveTimer)
      const s = get()
      if (s.points.length < 2) {
        await get().discard()
        return undefined
      }
      // DEM elevation is steadier than GPS altitude. Keep GPS if the DEM fails.
      let points = s.points
      try {
        const withDem = await addElevation(points.map((p) => [p.lng, p.lat, null]))
        if (withDem.some((c) => c[2] != null)) points = points.map((p, i) => ({ ...p, ele: withDem[i][2] ?? p.ele }))
      } catch {
        /* offline */
      }
      set({ points })
      const w = toWorkout(false)
      delete w.inProgress
      const id = w.id != null ? (await db.workouts.put(w), w.id) : ((await db.workouts.add(w)) as number)
      reset()
      stopWatch?.()
      stopWatch = null
      return id
    },

    discard: async () => {
      const id = get().workoutId
      if (id != null) await db.workouts.delete(id)
      reset()
      stopWatch?.()
      stopWatch = null
    },

    save: persist,

    recover: (w) => {
      reset()
      const last = w.points[w.points.length - 1]
      lastT = last?.t ?? 0
      gapNext = true
      set({
        status: 'paused',
        type: w.type,
        points: w.points,
        distance: last?.d ?? 0,
        movingTime: last?.mt ?? 0,
        startedAt: w.startedAt,
        workoutId: w.id,
        splits: computeSplits(w.points),
      })
      saveTimer = setInterval(() => void persist(), 15000)
      void get().startGps()
    },
  }
})

// Save when going to background, the OS might kill us.
document.addEventListener('visibilitychange', () => {
  const s = useRecorder.getState()
  if (document.visibilityState === 'hidden' && s.status !== 'idle') void s.save()
})
