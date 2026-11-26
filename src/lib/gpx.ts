import { gpx as gpxToGeoJSON, kml as kmlToGeoJSON } from '@tmcw/togeojson'
import type { Coord, LngLat, RouteData, Segment } from '../types'
import { simplifyIndices } from './geo'

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`)

export function toGpx(name: string, coords: Coord[], times?: number[]): string {
  const pts = coords
    .map((c, i) => {
      const ele = c[2] != null ? `<ele>${c[2].toFixed(1)}</ele>` : ''
      const time = times?.[i] ? `<time>${new Date(times[i]).toISOString()}</time>` : ''
      return `      <trkpt lat="${c[1].toFixed(6)}" lon="${c[0].toFixed(6)}">${ele}${time}</trkpt>`
    })
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Jejak Route Planner" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${esc(name)}</name></metadata>
  <trk>
    <name>${esc(name)}</name>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>
`
}

export function downloadFile(filename: string, content: string, type = 'application/gpx+xml') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function safeFilename(name: string) {
  return (name.trim() || 'rute').replace(/[^\p{L}\p{N}\-_ ]/gu, '').replace(/\s+/g, '-').toLowerCase()
}

/** Parse GPX / KML / GeoJSON into an editable route. */
export async function importRouteFile(file: File): Promise<RouteData> {
  const text = await file.text()
  const ext = file.name.toLowerCase().split('.').pop()
  let fc: GeoJSON.FeatureCollection
  if (ext === 'gpx' || ext === 'kml') {
    const doc = new DOMParser().parseFromString(text, 'text/xml')
    fc = (ext === 'gpx' ? gpxToGeoJSON(doc) : kmlToGeoJSON(doc)) as GeoJSON.FeatureCollection
  } else {
    const json = JSON.parse(text)
    fc = json.type === 'FeatureCollection' ? json : { type: 'FeatureCollection', features: [json.type === 'Feature' ? json : { type: 'Feature', geometry: json, properties: {} }] }
  }

  const line: Coord[] = []
  let name = file.name.replace(/\.[^.]+$/, '')
  for (const f of fc.features) {
    const g = f.geometry
    if (!g) continue
    const parts = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []
    if (parts.length && f.properties?.name) name = String(f.properties.name)
    for (const part of parts) for (const c of part) line.push([c[0], c[1], c.length > 2 && c[2] != null ? c[2] : null])
  }
  if (line.length < 2) throw new Error('File tidak berisi jalur/track')
  return lineToRoute(line, name)
}

/** Turn a long line into ~40 waypoints, keeping the original geometry in the segments. */
export function lineToRoute(line: Coord[], name: string): RouteData {
  let tol = 15
  let idx = simplifyIndices(line, tol)
  while (idx.length > 40 && tol < 2000) {
    tol *= 1.6
    idx = simplifyIndices(line, tol)
  }
  const waypoints: LngLat[] = idx.map((i) => [line[i][0], line[i][1]])
  const segments: Segment[] = []
  for (let k = 0; k < idx.length - 1; k++) segments.push({ snap: false, coords: line.slice(idx[k], idx[k + 1] + 1) })
  return { name, activity: 'trail', waypoints, segments }
}
