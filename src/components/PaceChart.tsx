import { useEffect, useMemo, useRef, useState } from 'react'
import { formatPace } from '../lib/pace'

interface Props {
  pace: { d: number; pace: number }[]
  ele: { d: number; ele: number }[]
  avgPace: number
  height?: number
}

/** Pace line (higher = faster) over an elevation area. */
export default function PaceChart({ pace, ele, avgPace, height = 150 }: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)
  const [hx, setHx] = useState<number | null>(null)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(150, e.contentRect.width)))
    ro.observe(wrap.current!)
    return () => ro.disconnect()
  }, [])

  const pad = { l: 38, r: 30, t: 8, b: 18 }
  const w = width - pad.l - pad.r
  const h = height - pad.t - pad.b

  const g = useMemo(() => {
    if (pace.length < 2) return null
    const total = Math.max(pace[pace.length - 1].d, ele[ele.length - 1]?.d ?? 0)
    const sorted = pace.map((p) => p.pace).sort((a, b) => a - b)
    // drop outliers (stops, GPS noise) so the scale stays readable
    const lo = sorted[Math.floor(sorted.length * 0.03)] * 0.95
    const hi = sorted[Math.floor(sorted.length * 0.97)] * 1.05
    const x = (d: number) => pad.l + (d / total) * w
    const yP = (p: number) => pad.t + ((Math.min(Math.max(p, lo), hi) - lo) / (hi - lo || 1)) * h
    const eMin = Math.min(...ele.map((e) => e.ele))
    const eMax = Math.max(...ele.map((e) => e.ele), eMin + 20)
    const yE = (e: number) => pad.t + h - ((e - eMin) / (eMax - eMin)) * h * 0.8
    const line = pace.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)},${yP(p.pace).toFixed(1)}`).join('')
    const area = ele.length > 1 ? ele.map((e, i) => `${i ? 'L' : 'M'}${x(e.d).toFixed(1)},${yE(e.ele).toFixed(1)}`).join('') + `L${x(ele[ele.length - 1].d)},${pad.t + h}L${x(ele[0].d)},${pad.t + h}Z` : ''
    const ticks = [lo, (lo + hi) / 2, hi]
    return { total, x, yP, line, area, ticks, eMin, eMax }
  }, [pace, ele, w, h, pad.l, pad.t])

  if (!g) return <div ref={wrap} className="text-center text-xs text-slate-500">Not enough pace data yet</div>

  const hp = hx != null ? pace.reduce((a, b) => (Math.abs(g.x(b.d) - hx) < Math.abs(g.x(a.d) - hx) ? b : a)) : null

  return (
    <div ref={wrap} className="relative select-none" style={{ height, touchAction: 'pan-y' }}>
      <svg
        width={width}
        height={height}
        onPointerMove={(e) => setHx(e.clientX - wrap.current!.getBoundingClientRect().left)}
        onPointerDown={(e) => setHx(e.clientX - wrap.current!.getBoundingClientRect().left)}
        onPointerLeave={() => setHx(null)}
      >
        <path d={g.area} className="fill-slate-200 dark:fill-slate-800" />
        {g.ticks.map((t) => (
          <text key={t} x={pad.l - 4} y={g.yP(t) + 3} textAnchor="end" className="fill-slate-400 text-[9px]">
            {formatPace(t)}
          </text>
        ))}
        <text x={width - 2} y={pad.t + h} textAnchor="end" className="fill-slate-400 text-[9px]">
          {Math.round(g.eMin)}m
        </text>
        <line x1={pad.l} x2={pad.l + w} y1={g.yP(avgPace)} y2={g.yP(avgPace)} className="stroke-slate-400" strokeDasharray="4 3" strokeWidth={1} />
        <path d={g.line} fill="none" stroke="#2451ff" strokeWidth={2} strokeLinejoin="round" />
        {[...Array(Math.floor(g.total / 1000))].map((_, i) => (
          <text key={i} x={g.x((i + 1) * 1000)} y={height - 4} textAnchor="middle" className="fill-slate-400 text-[9px]">
            {i + 1}
          </text>
        ))}
        {hp && (
          <g>
            <line x1={g.x(hp.d)} x2={g.x(hp.d)} y1={pad.t} y2={pad.t + h} className="stroke-slate-500" />
            <circle cx={g.x(hp.d)} cy={g.yP(hp.pace)} r={4} fill="#2451ff" stroke="#fff" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hp && (
        <div className="pointer-events-none absolute top-0 rounded-md bg-slate-900/90 px-2 py-0.5 text-[11px] text-white" style={{ left: Math.min(Math.max(g.x(hp.d) - 45, 0), width - 95) }}>
          {(hp.d / 1000).toFixed(2)} km · {formatPace(hp.pace)}/km
        </div>
      )}
    </div>
  )
}
