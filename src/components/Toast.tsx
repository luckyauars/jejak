import { useRoute } from '../state/routeStore'

export default function Toast() {
  const toast = useRoute((s) => s.toast)
  if (!toast) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4">
      <div className="rounded-full bg-slate-900/90 px-4 py-2 text-sm text-white shadow-lg">{toast}</div>
    </div>
  )
}
