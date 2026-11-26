import { create } from 'zustand'

export type Basemap = 'streets' | 'topo' | 'satellite' | 'dark'
export type View = 'home' | 'plan' | 'record' | 'history' | 'workout'

interface UiState {
  basemap: Basemap
  terrain3d: boolean
  hillshade: boolean
  gradeColors: boolean
  view: View
  workoutId: number | null
  panel: null | 'saved' | 'layers'
  setBasemap: (b: Basemap) => void
  toggle: (k: 'terrain3d' | 'hillshade' | 'gradeColors') => void
  setView: (v: View, workoutId?: number) => void
  setPanel: (p: UiState['panel']) => void
}

const KEY = 'jejak:ui2'
const init = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
})()

export const useUi = create<UiState>((set, get) => {
  const save = () => {
    const { basemap, hillshade, gradeColors } = get()
    try {
      localStorage.setItem(KEY, JSON.stringify({ basemap, hillshade, gradeColors }))
    } catch {
      /* ignore */
    }
  }
  return {
    basemap: init.basemap ?? 'streets',
    terrain3d: false,
    hillshade: init.hillshade ?? true,
    gradeColors: init.gradeColors ?? false,
    view: 'home',
    workoutId: null,
    panel: null,
    setBasemap: (basemap) => {
      set({ basemap })
      save()
    },
    toggle: (k) => {
      set({ [k]: !get()[k] } as Partial<UiState>)
      save()
    },
    setPanel: (panel) => set({ panel }),
    setView: (view, workoutId) => set({ view, workoutId: workoutId ?? null, panel: null }),
  }
})
