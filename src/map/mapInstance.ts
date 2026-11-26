import type { GeoJSONSource, Map as MlMap } from 'maplibre-gl'

/** Shared map instance. Overlay data is kept here so it survives basemap switches. */
export const mapRef: { current: MlMap | null } = { current: null }

const overlayData = new Map<string, GeoJSON.GeoJSON>()
export const EMPTY_FC: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

export function setOverlay(id: string, data: GeoJSON.GeoJSON) {
  overlayData.set(id, data)
  const src = mapRef.current?.getSource(id) as GeoJSONSource | undefined
  src?.setData(data)
}

export function getOverlay(id: string): GeoJSON.GeoJSON {
  return overlayData.get(id) ?? EMPTY_FC
}

export function fitTo(coords: [number, number][], maxZoom = 16) {
  const map = mapRef.current
  if (!map || !coords.length) return
  if (!map.loaded()) {
    map.once('load', () => fitTo(coords, maxZoom))
    return
  }
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y] of coords) {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  const mobile = window.innerWidth < 768
  map.fitBounds(
    [
      [minX, minY],
      [maxX, maxY],
    ],
    {
      padding: mobile ? { top: 90, bottom: 260, left: 40, right: 70 } : { top: 80, bottom: 80, left: 440, right: 90 },
      maxZoom,
      duration: 800,
    },
  )
}
