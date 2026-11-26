import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useRoute } from '../state/routeStore'
import { gradeColor, pointAtDistance, type RouteStats } from '../lib/profile'
import { formatDistance, formatDuration } from '../lib/pace'

interface Props {
  stats: RouteStats
  height?: number
  /** progress (m) in live mode */
  progress?: number | null
  compact?: boolean
}

const PAD = { l: 34, r: 8, t: 10, b: 18 }

function niceStep(range: number, target: number) {
  const raw = range / target
  const mag = 10 ** Math.floor(Math.log10(raw))
  const n = raw / mag
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag
}

export default function ElevationChart({ stats, height = 140, progress = null, compact = false }: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(300)
  const hover = useRoute((s) => s.hover)
  const setHover = useRoute((s) => s.setHover)
  const gid = useId().replace(/:/g, '')

  useEffect(() => {
    const el = wrap.current!
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(120, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const pad = compact ? { l: 4, r: 4, t: 6, b: 4 } : PAD
  const w = width - pad.l - pad.r
  const h = height - pad.t - pad.b

  const geo = useMemo(() => {
    const { points, distance } = stats
    if (points.length < 2 || distance <= 0) return null
    let lo = stats.minEle
    let hi = stats.maxEle
    if (hi - lo < 30) {
      const mid = (hi + lo) / 2
      lo = mid - 15
      hi = mid + 15
    }
    const span = hi - lo
    lo -= span * 0.08
    hi += span * 0.08
    const x = (d: number) => pad.l + (d / distance) * w
    const y = (e: number) => pad.t + (1 - (e - lo) / (hi - lo)) * h

    // one sample per ~2px
    const n = Math.min(points.length, Math.max(2, Math.floor(w / 2)))
    const samples = Array.from({ length: n }, (_, i) => pointAtDistance(points, (i / (n - 1)) * distance)!)
    const line = samples.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)},${y(p.ele).toFixed(1)}`).join('')
    const area = `${line}L${x(distance).toFixed(1)},${pad.t + h}L${pad.l},${pad.t + h}Z`

    const stops: { o: number; c: string }[] = []
    for (const p of samples) {
      const c = gradeColor(p.grade)
      if (!stops.length || stops[stops.length - 1].c !== c) {
        if (stops.length) stops.push({ o: p.d / distance, c: stops[stops.length - 1].c })
        stops.push({ o: p.d / distance, c })
      }
    }

    const yStep = niceStep(hi - lo, compact ? 2 : 3)
    const yTicks: number[] = []
    for (let v = Math.ceil(lo / yStep) * yStep; v <= hi; v += yStep) yTicks.push(v)
    const xStep = niceStep(distance, Math.max(2, Math.floor(w / 70)))
    const xTicks: number[] = []
    for (let v = xStep; v < distance; v += xStep) xTicks.push(v)

    return { x, y, line, area, stops, yTicks, xTicks }
  }, [stats, w, h, pad.l, pad.t, compact])

  const hp = hover != null ? pointAtDistance(stats.points, hover) : null

  const onMove = (clientX: number) => {
    if (!geo) return
    const rect = wrap.current!.getBoundingClientRect()
    const f = (clientX - rect.left - pad.l) / w
    setHover(Math.max(0, Math.min(1, f)) * stats.distance)
  }

  if (!stats.hasElevation || !geo) {
    return (
      <div ref={wrap} style={{ height }} className="flex items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-400 dark:border-slate-700">
        {stats.points.length < 2 ? 'Tap peta untuk mulai membuat rute' : 'Memuat elevasi…'}
      </div>
    )
  }

  return (
    <div ref={wrap} className="relative select-none" style={{ height, touchAction: 'pan-y' }}>
      <svg
        width={width}
        height={height}
        className="block"
        onPointerMove={(e) => onMove(e.clientX)}
        onPointerDown={(e) => onMove(e.clientX)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
      >
        <defs>
          <linearGradient id={`g${gid}`} x1="0" x2="1" y1="0" y2="0">
            {geo.stops.map((s, i) => (
              <stop key={i} offset={s.o} stopColor={s.c} />
            ))}
          </linearGradient>
        </defs>
        {!compact &&
          geo.yTicks.map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={pad.l + w} y1={geo.y(v)} y2={geo.y(v)} className="stroke-slate-200 dark:stroke-slate-700" strokeDasharray="2 3" />
              <text x={pad.l - 4} y={geo.y(v) + 3} textAnchor="end" className="fill-slate-400 text-[9px]">
                {Math.round(v)}
              </text>
            </g>
          ))}
        {!compact &&
          geo.xTicks.map((v) => (
            <text key={v} x={geo.x(v)} y={height - 4} textAnchor="middle" className="fill-slate-400 text-[9px]">
              {(v / 1000).toFixed(v % 1000 ? 1 : 0)}
            </text>
          ))}
        <path d={geo.area} fill={`url(#g${gid})`} opacity={0.85} />
        <path d={geo.line} fill="none" className="stroke-slate-800 dark:stroke-white" strokeWidth={1.25} strokeOpacity={0.6} />
        {progress != null && (
          <rect x={pad.l} y={pad.t} width={Math.max(0, geo.x(progress) - pad.l)} height={h} className="fill-slate-900/35 dark:fill-black/45" />
        )}
        {progress != null && <line x1={geo.x(progress)} x2={geo.x(progress)} y1={pad.t} y2={pad.t + h} stroke="#2451ff" strokeWidth={2.5} />}
        {hp && (
          <g>
            <line x1={geo.x(hp.d)} x2={geo.x(hp.d)} y1={pad.t} y2={pad.t + h} className="stroke-slate-500" strokeWidth={1} />
            <circle cx={geo.x(hp.d)} cy={geo.y(hp.ele)} r={4.5} fill="#0a0a0a" stroke="#fff" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hp && !compact && (
        <div
          className="pointer-events-none absolute top-0 rounded-md bg-slate-950 px-2 py-1 text-[11px] leading-tight text-white shadow"
          style={{ left: Math.min(Math.max(geo.x(hp.d) - 55, 0), width - 115), width: 110 }}
        >
          <div className="font-semibold">{formatDistance(hp.d)} · {Math.round(hp.ele)} m</div>
          <div className="text-white/75">
            {(hp.grade * 100).toFixed(1)}% · {formatDuration(hp.t)}
          </div>
        </div>
      )}
    </div>
  )
}
