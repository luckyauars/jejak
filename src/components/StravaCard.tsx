import { useState } from 'react'
import { Link2, RefreshCw, Unlink } from 'lucide-react'
import { useSync } from '../state/syncStore'
import { disconnect, loadAuth, startAuth } from '../services/strava'
import type { SyncResult } from '../services/stravaSync'

const STRAVA = '#FC4C02'

function ago(ms?: number) {
  if (!ms) return 'never'
  const m = Math.round((Date.now() - ms) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  if (m < 1440) return `${Math.round(m / 60)} h ago`
  return new Date(ms).toLocaleDateString('en-US')
}

function statusText(status: string, message: string | null, lastCheck?: number, r?: SyncResult | null) {
  if (status === 'syncing') return 'Syncing…'
  if (message) return message
  let text = `Synced ${ago(lastCheck)}`
  if (r) text += ` · ${r.added} new`
  if (r?.skipped) text += `, ${r.skipped} without GPS skipped`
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
          <button className="icon-btn !h-9 !w-9" disabled={status === 'syncing'} onClick={() => void sync()} aria-label="Sync now">
            <RefreshCw size={16} className={status === 'syncing' ? 'animate-spin' : ''} />
          </button>
          <button
            className="icon-btn !h-9 !w-9 text-slate-500"
            onClick={async () => {
              if (!confirm('Disconnect Strava? Imported runs stay.')) return
              await disconnect()
              refresh()
            }}
            aria-label="Disconnect Strava"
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
        <Link2 size={16} style={{ color: STRAVA }} /> Import runs from Huawei Health (via Strava)
      </button>
    )
  }

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
      <div className="font-semibold">Connect Strava</div>
      <ol className="list-decimal space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-400">
        <li>Make sure Huawei Health is linked to Strava (in its data sharing settings).</li>
        <li>
          Go to{' '}
          <a href="https://www.strava.com/settings/api" target="_blank" rel="noreferrer" className="font-medium underline">
            strava.com/settings/api
          </a>{' '}
          and create an app. Set <b>Authorization Callback Domain</b> to <code>localhost</code>.
        </li>
        <li>Paste the Client ID and Client Secret here. They're only stored on this device.</li>
      </ol>
      <input value={id} onChange={(e) => setId(e.target.value)} inputMode="numeric" placeholder="Client ID" className="rounded-lg border border-slate-200 bg-transparent px-3 py-2 outline-none dark:border-slate-800" />
      <input value={secret} onChange={(e) => setSecret(e.target.value)} type="password" placeholder="Client Secret" className="rounded-lg border border-slate-200 bg-transparent px-3 py-2 outline-none dark:border-slate-800" />
      {message && status === 'error' && <p className="text-xs text-red-600 dark:text-red-400">{message}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-ghost" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <button className="btn text-white" style={{ background: STRAVA }} disabled={!id.trim() || !secret.trim()} onClick={() => void startAuth(id, secret)}>
          Connect
        </button>
      </div>
    </section>
  )
}
