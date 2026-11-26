import { create } from 'zustand'
import { exchangeCode, isConnected, loadAuth, parseCallback, RateLimitError } from '../services/strava'
import { syncStrava, type SyncResult } from '../services/stravaSync'
import { useRoute } from './routeStore'

const AUTO_EVERY = 15 * 60 * 1000

interface SyncState {
  connected: boolean
  status: 'idle' | 'syncing' | 'error'
  message: string | null
  lastResult: SyncResult | null
  /** bumped when workouts change so the history list reloads */
  version: number
  refresh: () => void
  sync: (auto?: boolean) => Promise<void>
  handleCallback: (url: string) => Promise<void>
}

const toast = (msg: string) => useRoute.getState().showToast(msg)
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e))

export const useSync = create<SyncState>((set, get) => ({
  connected: isConnected(),
  status: 'idle',
  message: null,
  lastResult: null,
  version: 0,

  refresh: () => set({ connected: isConnected(), version: get().version + 1 }),

  sync: async (auto = false) => {
    if (!isConnected() || get().status === 'syncing') return
    if (auto && Date.now() - (loadAuth()?.lastCheck ?? 0) < AUTO_EVERY) return
    set({ status: 'syncing', message: null })
    try {
      const r = await syncStrava()
      set({ status: 'idle', lastResult: r, version: get().version + 1 })
      if (r.added) toast(`${r.added} new runs from Strava`)
    } catch (e) {
      // a rate limit isn't a failure, whatever got imported is already saved
      set({ status: e instanceof RateLimitError ? 'idle' : 'error', message: errMsg(e), version: get().version + 1 })
      if (!auto) toast(errMsg(e))
    }
  },

  handleCallback: async (url) => {
    const cb = parseCallback(url)
    if (!cb) return
    if (!cb.code) {
      set({ status: 'error', message: 'Strava access was cancelled' })
      return
    }
    try {
      await exchangeCode(cb.code)
      set({ connected: true, status: 'idle', message: null })
      toast('Strava connected')
      await get().sync()
    } catch (e) {
      set({ status: 'error', message: errMsg(e) })
    }
  },
}))
