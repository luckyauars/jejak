import { create } from 'zustand'
import type { Activity, Coord, LngLat, RouteData, Segment } from '../types'
import { fetchSegment } from '../services/brouter'
import { addElevation } from '../services/elevation'
import { densify } from '../lib/geo'

type Snapshot = Pick<RouteData, 'name' | 'activity' | 'waypoints' | 'segments'>

interface RouteState extends RouteData {
  savedId?: number
  snap: boolean
  pace: Record<Activity, number>
  past: Snapshot[]
  future: Snapshot[]
  hover: number | null
  selected: number | null
  toast: string | null

  addWaypoint: (p: LngLat) => void
  moveWaypoint: (i: number, p: LngLat) => void
  insertWaypoint: (segIndex: number, p: LngLat) => void
  removeWaypoint: (i: number) => void
  toggleSegmentSnap: (i: number) => void
  setActivity: (a: Activity) => void
  setName: (name: string) => void
  setSnap: (snap: boolean) => void
  setPace: (a: Activity, secPerKm: number) => void
  reverse: () => void
  loopToStart: () => void
  outAndBack: () => void
  clear: () => void
  load: (route: RouteData, savedId?: number) => void
  setSavedId: (id?: number) => void
  undo: () => void
  redo: () => void
  setHover: (d: number | null) => void
  select: (i: number | null) => void
  showToast: (msg: string | null) => void
}

let nextId = 1
const seg = (snap: boolean, coords: Coord[] = []): Segment => ({ id: nextId++, snap, coords, loading: coords.length === 0 })

const PREFS_KEY = 'jejak:prefs'
function loadPrefs(): { snap: boolean; pace: Record<Activity, number> } {
  const def = { snap: true, pace: { run: 360, trail: 540 } }
  try {
    return { ...def, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') }
  } catch {
    return def
  }
}
function savePrefs(s: { snap: boolean; pace: Record<Activity, number> }) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ snap: s.snap, pace: s.pace }))
  } catch {
    /* ignore */
  }
}

const inflight = new Set<number>()
let toastTimer: ReturnType<typeof setTimeout> | undefined

export const useRoute = create<RouteState>((set, get) => {
  const snapshot = (): Snapshot => {
    const s = get()
    return { name: s.name, activity: s.activity, waypoints: s.waypoints, segments: s.segments }
  }

  /** Push undo history, apply the change, then route any new segments. */
  const commit = (next: Partial<Snapshot>) => {
    set((s) => ({ past: [...s.past.slice(-99), snapshot()], future: [], ...next, selected: null }))
    ensureRouted()
  }

  const patchSegment = (id: number, patch: Partial<Segment>) =>
    set((s) => ({ segments: s.segments.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))

  async function computeSegment(s: Segment, a: LngLat, b: LngLat, activity: Activity) {
    const id = s.id!
    inflight.add(id)
    try {
      if (s.loading) {
        if (s.snap) {
          try {
            let coords = await fetchSegment(a, b, activity)
            if (coords.every((c) => c[2] == null)) coords = await addElevation(coords)
            patchSegment(id, { coords, loading: false, failed: false })
          } catch {
            const coords = await addElevation(densify(a, b))
            patchSegment(id, { coords, loading: false, failed: true })
            get().showToast('Jalur tidak ditemukan — segmen memakai garis lurus')
          }
        } else {
          patchSegment(id, { coords: await addElevation(densify(a, b)), loading: false })
        }
      } else {
        patchSegment(id, { coords: await addElevation(s.coords) })
      }
    } finally {
      inflight.delete(id)
    }
  }

  function ensureRouted() {
    const { segments, waypoints, activity } = get()
    segments.forEach((s, i) => {
      if (s.id == null || inflight.has(s.id)) return
      const needsEle = !s.loading && s.coords.length > 0 && s.coords.every((c) => c[2] == null)
      if (s.loading || needsEle) void computeSegment(s, waypoints[i], waypoints[i + 1], activity)
    })
  }

  const normalize = (segments: Segment[]): Segment[] =>
    segments.map((s) => ({ ...s, id: nextId++, loading: s.coords.length === 0, failed: false }))

  const prefs = loadPrefs()

  return {
    name: '',
    activity: 'run',
    waypoints: [],
    segments: [],
    snap: prefs.snap,
    pace: prefs.pace,
    past: [],
    future: [],
    hover: null,
    selected: null,
    toast: null,

    addWaypoint: (p) => {
      const { waypoints, segments, snap } = get()
      commit({
        waypoints: [...waypoints, p],
        segments: waypoints.length ? [...segments, seg(snap)] : segments,
      })
    },

    moveWaypoint: (i, p) => {
      const { waypoints, segments } = get()
      const wps = waypoints.slice()
      wps[i] = p
      const segs = segments.slice()
      if (i > 0) segs[i - 1] = seg(segs[i - 1].snap)
      if (i < segs.length) segs[i] = seg(segs[i].snap)
      commit({ waypoints: wps, segments: segs })
    },

    insertWaypoint: (k, p) => {
      const { waypoints, segments } = get()
      const snap = segments[k].snap
      commit({
        waypoints: [...waypoints.slice(0, k + 1), p, ...waypoints.slice(k + 1)],
        segments: [...segments.slice(0, k), seg(snap), seg(snap), ...segments.slice(k + 1)],
      })
    },

    removeWaypoint: (i) => {
      const { waypoints, segments } = get()
      const wps = waypoints.filter((_, j) => j !== i)
      let segs: Segment[]
      if (i === 0) segs = segments.slice(1)
      else if (i === waypoints.length - 1) segs = segments.slice(0, -1)
      else segs = [...segments.slice(0, i - 1), seg(segments[i - 1].snap), ...segments.slice(i + 1)]
      commit({ waypoints: wps, segments: segs })
    },

    toggleSegmentSnap: (i) => {
      const segs = get().segments.slice()
      segs[i] = seg(!segs[i].snap)
      commit({ segments: segs })
    },

    setActivity: (activity) => {
      if (activity === get().activity) return
      commit({ activity, segments: get().segments.map((s) => (s.snap ? seg(true) : s)) })
    },

    setName: (name) => set({ name }),
    setSnap: (snap) => {
      set({ snap })
      savePrefs(get())
    },
    setPace: (a, sec) => {
      set((s) => ({ pace: { ...s.pace, [a]: sec } }))
      savePrefs(get())
    },

    reverse: () => {
      const { waypoints, segments } = get()
      commit({
        waypoints: waypoints.slice().reverse(),
        segments: segments
          .slice()
          .reverse()
          .map((s) => ({ ...s, id: nextId++, coords: s.coords.slice().reverse() })),
      })
    },

    loopToStart: () => {
      const { waypoints } = get()
      if (waypoints.length < 2) return
      get().addWaypoint(waypoints[0])
    },

    outAndBack: () => {
      const { waypoints, segments } = get()
      if (waypoints.length < 2) return
      const back = segments
        .slice()
        .reverse()
        .map((s) => ({ ...s, id: nextId++, coords: s.coords.slice().reverse() }))
      commit({
        waypoints: [...waypoints, ...waypoints.slice(0, -1).reverse()],
        segments: [...segments, ...back],
      })
    },

    clear: () => commit({ waypoints: [], segments: [], name: '' }),

    load: (route, savedId) => {
      set({ past: [], future: [], savedId, selected: null })
      set({ name: route.name, activity: route.activity, waypoints: route.waypoints, segments: normalize(route.segments) })
      ensureRouted()
    },

    setSavedId: (savedId) => set({ savedId }),

    undo: () => {
      const { past } = get()
      if (!past.length) return
      const prev = past[past.length - 1]
      set((s) => ({ past: s.past.slice(0, -1), future: [snapshot(), ...s.future], ...prev, selected: null }))
      ensureRouted()
    },

    redo: () => {
      const { future } = get()
      if (!future.length) return
      const next = future[0]
      set((s) => ({ future: s.future.slice(1), past: [...s.past, snapshot()], ...next, selected: null }))
      ensureRouted()
    },

    setHover: (hover) => set({ hover }),
    select: (selected) => set({ selected }),
    showToast: (toast) => {
      clearTimeout(toastTimer)
      set({ toast })
      if (toast) toastTimer = setTimeout(() => set({ toast: null }), 3500)
    },
  }
})

/** Autosave a draft so a reload doesn't lose the route. */
const DRAFT_KEY = 'jejak:draft'
export function persistDraft() {
  let t: ReturnType<typeof setTimeout> | undefined
  return useRoute.subscribe((s) => {
    clearTimeout(t)
    t = setTimeout(() => {
      try {
        const draft: RouteData & { savedId?: number } = {
          name: s.name,
          activity: s.activity,
          waypoints: s.waypoints,
          segments: s.segments.map((x) => ({ snap: x.snap, coords: x.loading ? [] : x.coords })),
          savedId: s.savedId,
        }
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
      } catch {
        /* ignore */
      }
    }, 500)
  })
}
export function loadDraft(): (RouteData & { savedId?: number }) | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null')
    return d?.waypoints ? d : null
  } catch {
    return null
  }
}
