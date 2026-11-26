import { Browser } from '@capacitor/browser'
import { isNative } from '../record/location'

// Strava API. Huawei Health syncs runs to Strava, we pull them from there.
// No backend, so the user brings their own Strava app (client id + secret)
// and everything lives in localStorage.

const KEY = 'jejak:strava'
const API = 'https://www.strava.com/api/v3'
const APP_REDIRECT = 'jejak://localhost/strava'

export interface StravaAuth {
  clientId: string
  clientSecret: string
  accessToken?: string
  refreshToken?: string
  expiresAt?: number // unix s
  athlete?: string
  lastSync?: number // unix s, start time of the newest imported activity
  lastCheck?: number // ms
}

export class RateLimitError extends Error {
  constructor() {
    super('Batas permintaan Strava tercapai, dilanjutkan nanti')
  }
}

export function loadAuth(): StravaAuth | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

export function saveAuth(a: StravaAuth | null) {
  try {
    if (a) localStorage.setItem(KEY, JSON.stringify(a))
    else localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

export function patchAuth(p: Partial<StravaAuth>) {
  const a = loadAuth()
  if (a) saveAuth({ ...a, ...p })
}

export const isConnected = () => !!loadAuth()?.refreshToken

const redirectUri = () => (isNative ? APP_REDIRECT : `${location.origin}${location.pathname}?strava=1`)

export async function startAuth(clientId: string, clientSecret: string) {
  clientId = clientId.trim()
  saveAuth({ ...loadAuth(), clientId, clientSecret: clientSecret.trim() })
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri(),
    response_type: 'code',
    approval_prompt: 'auto',
    scope: 'read,activity:read_all',
  })
  const url = `https://www.strava.com/oauth/${isNative ? 'mobile/' : ''}authorize?${q}`
  if (isNative) await Browser.open({ url })
  else location.href = url
}

/** Returns null if the url isn't our OAuth callback. */
export function parseCallback(url: string) {
  const u = new URL(url)
  if (!url.startsWith(APP_REDIRECT) && u.searchParams.get('strava') !== '1') return null
  return { code: u.searchParams.get('code'), error: u.searchParams.get('error') }
}

interface TokenRes {
  access_token: string
  refresh_token: string
  expires_at: number
  athlete?: { firstname?: string; lastname?: string }
}

async function requestToken(params: Record<string, string>): Promise<TokenRes> {
  const a = loadAuth()
  if (!a) throw new Error('Kredensial Strava belum diisi')
  const res = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: a.clientId, client_secret: a.clientSecret, ...params }),
  })
  if (!res.ok) throw new Error(`Login Strava gagal (${res.status})`)
  return res.json()
}

export async function exchangeCode(code: string) {
  const t = await requestToken({ code, grant_type: 'authorization_code' })
  const name = [t.athlete?.firstname, t.athlete?.lastname].filter(Boolean).join(' ')
  patchAuth({ accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: t.expires_at, athlete: name || undefined })
}

async function getToken() {
  const a = loadAuth()
  if (!a?.refreshToken) throw new Error('Strava belum terhubung')
  if (a.accessToken && a.expiresAt! - 60 > Date.now() / 1000) return a.accessToken
  const t = await requestToken({ refresh_token: a.refreshToken, grant_type: 'refresh_token' })
  patchAuth({ accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: t.expires_at })
  return t.access_token
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(API + path, { headers: { Authorization: `Bearer ${await getToken()}` } })
  if (res.status === 429) throw new RateLimitError()
  if (res.status === 401) throw new Error('Izin Strava ditolak, hubungkan ulang')
  if (!res.ok) throw new Error(`Strava error ${res.status}`)
  return res.json()
}

export async function disconnect() {
  try {
    const token = await getToken()
    await fetch('https://www.strava.com/oauth/deauthorize', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
  } catch {
    /* drop local tokens anyway */
  }
  // keep the app credentials so reconnecting is one tap
  const a = loadAuth()
  saveAuth(a && { clientId: a.clientId, clientSecret: a.clientSecret })
}

export interface StravaActivity {
  id: number
  name: string
  sport_type: string
  start_date: string
  map?: { summary_polyline?: string | null }
}

export interface StravaStreams {
  latlng?: { data: [number, number][] }
  time?: { data: number[] }
  distance?: { data: number[] }
  altitude?: { data: number[] }
  moving?: { data: boolean[] }
}

export const listActivities = (after: number, page = 1) =>
  get<StravaActivity[]>(`/athlete/activities?after=${after}&per_page=100&page=${page}`)

export const getStreams = (id: number) =>
  get<StravaStreams>(`/activities/${id}/streams?keys=latlng,time,altitude,distance,moving&key_by_type=true`)
