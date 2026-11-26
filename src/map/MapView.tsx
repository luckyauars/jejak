import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { useRoute } from '../state/routeStore'
import { useUi } from '../state/uiStore'
import { useStats } from '../state/useStats'
import { basemapStyle } from './styles'
import { installOverlays } from './overlays'
import { EMPTY_FC, mapRef, setOverlay } from './mapInstance'
import { gradeColor, pointAtDistance, type RouteStats } from '../lib/profile'
import type { LngLat } from '../types'

maplibregl.setWorkerUrl(workerUrl)

const VIEW_KEY = 'jejak:view'
function initialView(): { center: LngLat; zoom: number } {
  try {
    const v = JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null')
    if (v?.center && typeof v.zoom === 'number') return v
  } catch {
    /* ignore */
  }
  return { center: [106.8272, -6.1754], zoom: 12 }
}

/** Split the route into pieces colored by grade. */
function routeFeatures(stats: RouteStats, gradeColors: boolean): GeoJSON.FeatureCollection {
  const pts = stats.points
  if (pts.length < 2) return EMPTY_FC
  const features: GeoJSON.Feature[] = []
  const solid = '#2451ff'
  let color = gradeColors ? gradeColor(pts[0].grade) : solid
  let line: number[][] = [[pts[0].lng, pts[0].lat]]
  for (let i = 1; i < pts.length; i++) {
    line.push([pts[i].lng, pts[i].lat])
    const c = gradeColors && i < pts.length - 1 ? gradeColor(pts[i].grade) : color
    if (c !== color || i === pts.length - 1) {
      features.push({ type: 'Feature', properties: { color }, geometry: { type: 'LineString', coordinates: line } })
      line = [[pts[i].lng, pts[i].lat]]
      color = c
    }
  }
  return { type: 'FeatureCollection', features }
}

function kmFeatures(stats: RouteStats): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = []
  for (let km = 1; km * 1000 < stats.distance; km++) {
    const p = pointAtDistance(stats.points, km * 1000)!
    features.push({ type: 'Feature', properties: { km: String(km) }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })
  }
  return { type: 'FeatureCollection', features }
}

function markerEl(kind: 'start' | 'end' | 'mid'): HTMLElement {
  const el = document.createElement('div')
  el.className = `wp wp-${kind}`
  if (kind === 'start') el.textContent = 'S'
  if (kind === 'end') el.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M5 21V4h9l1 2h5v9h-7l-1-2H7v8z"/></svg>'
  return el
}

export default function MapView() {
  const container = useRef<HTMLDivElement>(null)
  const markers = useRef<maplibregl.Marker[]>([])
  const suppressClick = useRef(0)
  const statsRef = useRef<RouteStats | null>(null)

  const waypoints = useRoute((s) => s.waypoints)
  const segments = useRoute((s) => s.segments)
  const selected = useRoute((s) => s.selected)
  const hover = useRoute((s) => s.hover)
  const { stats } = useStats()
  statsRef.current = stats

  const basemap = useUi((s) => s.basemap)
  const terrain3d = useUi((s) => s.terrain3d)
  const hillshade = useUi((s) => s.hillshade)
  const gradeColors = useUi((s) => s.gradeColors)
  const view = useUi((s) => s.view)
  const showRoute = view === 'plan' || view === 'record'

  // Create the map once.
  useEffect(() => {
    const ui = useUi.getState()
    const map = new maplibregl.Map({
      container: container.current!,
      style: basemapStyle(ui.basemap),
      ...initialView(),
      attributionControl: { compact: true },
      maxPitch: 75,
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ showZoom: false, visualizePitch: true }), 'top-right')
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')

    map.on('style.load', () => {
      const { hillshade, terrain3d } = useUi.getState()
      installOverlays(map, { hillshade, terrain3d })
    })

    map.on('moveend', () => {
      try {
        const c = map.getCenter()
        localStorage.setItem(VIEW_KEY, JSON.stringify({ center: [c.lng, c.lat], zoom: map.getZoom() }))
      } catch {
        /* ignore */
      }
    })

    map.on('click', (e) => {
      if (Date.now() - suppressClick.current < 400) return
      if (useUi.getState().view !== 'plan') return
      const route = useRoute.getState()
      if (route.selected != null) {
        route.select(null)
        return
      }
      const p: LngLat = [e.lngLat.lng, e.lngLat.lat]
      const hit = map.getLayer('route-hit') ? map.queryRenderedFeatures(e.point, { layers: ['route-hit'] }) : []
      if (hit.length) route.insertWaypoint(Number(hit[0].properties.seg), p)
      else route.addWaypoint(p)
    })

    map.on('mousemove', 'route-hit', (e) => {
      map.getCanvas().style.cursor = 'copy'
      const pts = statsRef.current?.points
      if (!pts?.length) return
      const { lng, lat } = e.lngLat
      let best = 0
      let bestD = Infinity
      for (let i = 0; i < pts.length; i++) {
        const d = (pts[i].lng - lng) ** 2 + (pts[i].lat - lat) ** 2
        if (d < bestD) {
          bestD = d
          best = i
        }
      }
      useRoute.getState().setHover(pts[best].d)
    })
    map.on('mouseleave', 'route-hit', () => {
      map.getCanvas().style.cursor = ''
      useRoute.getState().setHover(null)
    })

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Basemap
  const firstStyle = useRef(true)
  useEffect(() => {
    if (firstStyle.current) {
      firstStyle.current = false
      return
    }
    mapRef.current?.setStyle(basemapStyle(basemap))
  }, [basemap])

  // 3D terrain
  useEffect(() => {
    const map = mapRef.current
    if (!map || !map.getSource('dem')) return
    map.setTerrain(terrain3d ? { source: 'dem', exaggeration: 1.4 } : null)
    map.easeTo({ pitch: terrain3d ? 60 : 0, duration: 800 })
  }, [terrain3d])

  useEffect(() => {
    const map = mapRef.current
    if (map?.getLayer('hillshade')) map.setLayoutProperty('hillshade', 'visibility', hillshade ? 'visible' : 'none')
  }, [hillshade])

  // Route -> map
  useEffect(() => {
    setOverlay('route', routeFeatures(stats, gradeColors))
    setOverlay('km', kmFeatures(stats))
  }, [stats, gradeColors])

  useEffect(() => {
    const hit: GeoJSON.Feature[] = []
    const pending: GeoJSON.Feature[] = []
    segments.forEach((s, i) => {
      if (s.loading || !s.coords.length) {
        const a = waypoints[i]
        const b = waypoints[i + 1]
        if (a && b) pending.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [a, b] } })
      } else {
        hit.push({
          type: 'Feature',
          properties: { seg: i },
          geometry: { type: 'LineString', coordinates: s.coords.map((c) => [c[0], c[1]]) },
        })
      }
    })
    setOverlay('route-hit', { type: 'FeatureCollection', features: hit })
    setOverlay('route-pending', { type: 'FeatureCollection', features: pending })
  }, [segments, waypoints])

  useEffect(() => {
    const p = hover != null ? pointAtDistance(stats.points, hover) : null
    setOverlay(
      'hover',
      p ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } }] } : EMPTY_FC,
    )
  }, [hover, stats])

  // Hide the planned route on history/workout screens.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const apply = () => {
      for (const id of ['route-casing', 'route-line', 'route-pending', 'route-arrows', 'route-hit', 'km-dot', 'km-label'])
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', showRoute ? 'visible' : 'none')
    }
    apply()
    map.on('style.load', apply)
    return () => void map.off('style.load', apply)
  }, [showRoute])

  // Waypoint markers
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markers.current.forEach((m) => m.remove())
    if (!showRoute) {
      markers.current = []
      return
    }
    const n = waypoints.length
    markers.current = waypoints.map((p, i) => {
      const kind = i === 0 ? 'start' : i === n - 1 ? 'end' : 'mid'
      const el = markerEl(kind)
      if (i === selected) el.classList.add('wp-selected')
      el.addEventListener('click', (ev) => {
        ev.stopPropagation()
        suppressClick.current = Date.now()
        const st = useRoute.getState()
        st.select(st.selected === i ? null : i)
      })
      const m = new maplibregl.Marker({ element: el, draggable: useUi.getState().view === 'plan' }).setLngLat(p).addTo(map)
      m.on('dragstart', () => (suppressClick.current = Date.now()))
      m.on('dragend', () => {
        suppressClick.current = Date.now()
        const ll = m.getLngLat()
        useRoute.getState().moveWaypoint(i, [ll.lng, ll.lat])
      })
      return m
    })
  }, [waypoints, selected, showRoute, view])

  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" />
    </div>
  )
}
