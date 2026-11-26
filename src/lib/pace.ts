import type { Activity } from '../types'

/**
 * Time multiplier vs flat pace at grade g (0.1 = 10%).
 * run: Minetti (2002) energy cost, softened to roughly match GAP.
 * trail: Tobler's hiking function.
 */
export function gradeFactor(g: number, activity: Activity): number {
  const i = Math.max(-0.4, Math.min(0.4, g))
  if (activity === 'run') {
    const c = 155.4 * i ** 5 - 30.4 * i ** 4 - 43.3 * i ** 3 + 46.3 * i ** 2 + 19.5 * i + 3.6
    return Math.max(0.85, 1 + 0.7 * (c / 3.6 - 1))
  }
  const tobler = (s: number) => 6 * Math.exp(-3.5 * Math.abs(s + 0.05))
  return tobler(0) / tobler(i)
}

export function formatPace(secPerKm: number): string {
  if (!isFinite(secPerKm) || secPerKm <= 0) return '–'
  const m = Math.floor(secPerKm / 60)
  const s = Math.round(secPerKm % 60)
  return s === 60 ? `${m + 1}:00` : `${m}:${String(s).padStart(2, '0')}`
}

export function parsePace(text: string): number | null {
  const m = text.trim().match(/^(\d{1,2})(?:[:.](\d{1,2}))?$/)
  if (!m) return null
  const sec = Number(m[1]) * 60 + Number(m[2] ?? 0)
  return sec >= 120 && sec <= 3600 ? sec : null
}

export function formatDuration(sec: number): string {
  if (!isFinite(sec)) return '–'
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  return h ? `${h}j ${String(m).padStart(2, '0')}m` : `${m}m ${String(s).padStart(2, '0')}d`
}

export function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 2 : 1)} km`
}
