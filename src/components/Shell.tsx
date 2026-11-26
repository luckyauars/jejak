import { useEffect, useRef, useState, type ReactNode } from 'react'

function useIsMobile() {
  const q = '(max-width: 767px)'
  const [m, setM] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const mq = matchMedia(q)
    const fn = () => setM(mq.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [])
  return m
}

/** Sidebar on desktop, draggable bottom sheet on mobile. */
export default function Shell({ children }: { children: ReactNode }) {
  const mobile = useIsMobile()
  const snaps = () => [150, Math.round(window.innerHeight * 0.5), Math.round(window.innerHeight * 0.88)]
  const [h, setH] = useState(150)
  const drag = useRef<{ y: number; h: number } | null>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    document.documentElement.style.setProperty('--sheet-h', mobile ? `${h}px` : '0px')
  }, [h, mobile])

  if (!mobile) {
    return (
      <aside className="glass absolute bottom-3 left-3 top-[4.5rem] z-10 w-[380px] overflow-y-auto rounded-3xl p-4">{children}</aside>
    )
  }

  const onDown = (e: React.PointerEvent) => {
    drag.current = { y: e.clientY, h }
    setDragging(true)
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return
    const s = snaps()
    setH(Math.max(s[0] - 40, Math.min(s[2], drag.current.h + drag.current.y - e.clientY)))
  }
  const onUp = (e: React.PointerEvent) => {
    if (!drag.current) return
    const moved = Math.abs(e.clientY - drag.current.y)
    const s = snaps()
    if (moved < 6) {
      // tapping the handle cycles through heights
      const i = s.findIndex((v) => Math.abs(v - h) < 10)
      setH(s[(i + 1) % s.length])
    } else {
      setH(s.reduce((a, b) => (Math.abs(b - h) < Math.abs(a - h) ? b : a)))
    }
    drag.current = null
    setDragging(false)
  }

  return (
    <div
      className={`glass fixed inset-x-0 bottom-0 z-20 flex flex-col rounded-t-3xl pb-[env(safe-area-inset-bottom)] ${dragging ? '' : 'transition-[height] duration-300'}`}
      style={{ height: h }}
    >
      <div className="flex shrink-0 touch-none justify-center py-2.5" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}>
        <div className="h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-600" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{children}</div>
    </div>
  )
}
