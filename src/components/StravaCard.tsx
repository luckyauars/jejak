import { useState } from 'react'
import { Link2, RefreshCw, Unlink } from 'lucide-react'
import { useSync } from '../state/syncStore'
import { disconnect, loadAuth, startAuth } from '../services/strava'
import type { SyncResult } from '../services/stravaSync'

const STRAVA = '#FC4C02'

function ago(ms?: number) {
  if (!ms) return 'belum pernah'
  const m = Math.round((Date.now() - ms) / 60000)
  if (m < 1) return 'baru saja'
  if (m < 60) return `${m} menit lalu`
  if (m < 1440) return `${Math.round(m / 60)} jam lalu`
  return new Date(ms).toLocaleDateString('id-ID')
}

function statusText(status: string, message: string | null, lastCheck?: number, r?: SyncResult | null) {
  if (status === 'syncing') return 'Menyinkronkan…'
  if (message) return message
  let text = `Sinkron ${ago(lastCheck)}`
  if (r) text += ` · ${r.added} lari baru`
  if (r?.skipped) text += `, ${r.skipped} tanpa GPS dilewati`
  return text
}

export default function StravaCard() {
  const { connected, status, message, lastResult, sync, refresh } = useSync()
  const auth = loadAuth()
  const [open, setOpen] = useState(false)
  const [id, setId] = useState(auth?.clientId ?? '')
  const [secret, setSecret] = useState(auth?.clientSecret ?? '')

  if (connected) {
    return (
      <section className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: STRAVA }} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">Strava{auth?.athlete ? ` · ${auth.athlete}` : ''}</div>
            <div className="truncate text-xs text-slate-500">{statusText(status, message, auth?.lastCheck, lastResult)}</div>
          </div>
          <button className="icon-btn !h-9 !w-9" disabled={status === 'syncing'} onClick={() => void sync()} aria-label="Sinkron sekarang">
            <RefreshCw size={16} className={status === 'syncing' ? 'animate-spin' : ''} />
          </button>
          <button
            className="icon-btn !h-9 !w-9 text-slate-500"
            onClick={async () => {
              if (!confirm('Putuskan Strava? Lari yang sudah diimpor tetap tersimpan.')) return
              await disconnect()
              refresh()
            }}
            aria-label="Putuskan Strava"
          >
            <Unlink size={16} />
          </button>
        </div>
      </section>
    )
  }

  if (!open) {
    return (
      <button className="btn-ghost w-full" onClick={() => setOpen(true)}>
        <Link2 size={16} style={{ color: STRAVA }} /> Ambil lari dari Huawei Health (via Strava)
      </button>
    )
  }

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
      <div className="font-semibold">Hubungkan Strava</div>
      <ol className="list-decimal space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-400">
        <li>Pastikan Huawei Health sudah tersambung ke Strava (Huawei Health → Saya → Bagikan data).</li>
        <li>
          Buka{' '}
          <a href="https://www.strava.com/settings/api" target="_blank" rel="noreferrer" className="font-medium underline">
            strava.com/settings/api
          </a>{' '}
          dan buat aplikasi. Isi <b>Authorization Callback Domain</b> dengan <code>localhost</code>.
        </li>
        <li>Salin Client ID dan Client Secret ke sini. Keduanya hanya disimpan di perangkat ini.</li>
      </ol>
      <input value={id} onChange={(e) => setId(e.target.value)} inputMode="numeric" placeholder="Client ID" className="rounded-lg border border-slate-200 bg-transparent px-3 py-2 outline-none dark:border-slate-800" />
      <input value={secret} onChange={(e) => setSecret(e.target.value)} type="password" placeholder="Client Secret" className="rounded-lg border border-slate-200 bg-transparent px-3 py-2 outline-none dark:border-slate-800" />
      {message && status === 'error' && <p className="text-xs text-red-600 dark:text-red-400">{message}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-ghost" onClick={() => setOpen(false)}>
          Batal
        </button>
        <button className="btn text-white" style={{ background: STRAVA }} disabled={!id.trim() || !secret.trim()} onClick={() => void startAuth(id, secret)}>
          Hubungkan
        </button>
      </div>
    </section>
  )
}
