import type { Map as MlMap } from 'maplibre-gl'
import { DEM_TILES } from './styles'
import { getOverlay } from './mapInstance'

export const OVERLAY_SOURCES = ['route', 'route-pending', 'route-hit', 'km', 'hover', 'track', 'me'] as const

function arrowImage(): ImageData {
  const s = 24
  const c = document.createElement('canvas')
  c.width = c.height = s
  const ctx = c.getContext('2d')!
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 3.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(8, 5)
  ctx.lineTo(16, 12)
  ctx.lineTo(8, 19)
  ctx.stroke()
  return ctx.getImageData(0, 0, s, s)
}

/** Add our sources and layers on top of the basemap. Runs on every style.load. */
export function installOverlays(map: MlMap, opts: { hillshade: boolean; terrain3d: boolean }) {
  if (!map.getSource('dem')) {
    map.addSource('dem', { type: 'raster-dem', tiles: [DEM_TILES], encoding: 'terrarium', tileSize: 256, maxzoom: 15 })
    map.addSource('dem-hs', { type: 'raster-dem', tiles: [DEM_TILES], encoding: 'terrarium', tileSize: 256, maxzoom: 15 })
  }
  if (!map.getLayer('hillshade')) {
    // keep hillshade under roads and labels
    const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id
    map.addLayer(
      {
        id: 'hillshade',
        type: 'hillshade',
        source: 'dem-hs',
        layout: { visibility: opts.hillshade ? 'visible' : 'none' },
        paint: { 'hillshade-exaggeration': 0.35, 'hillshade-shadow-color': '#3b3b3b' },
      },
      firstSymbol,
    )
  }
  map.setTerrain(opts.terrain3d ? { source: 'dem', exaggeration: 1.4 } : null)

  if (!map.hasImage('arrow')) map.addImage('arrow', arrowImage(), { pixelRatio: 2 })

  for (const id of OVERLAY_SOURCES) {
    if (!map.getSource(id)) map.addSource(id, { type: 'geojson', data: getOverlay(id) })
  }

  const add = (layer: Parameters<MlMap['addLayer']>[0]) => {
    if (!map.getLayer(layer.id)) map.addLayer(layer)
  }

  add({
    id: 'track-casing',
    type: 'line',
    source: 'track',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#ffffff', 'line-width': 7 },
  })
  add({
    id: 'track-line',
    type: 'line',
    source: 'track',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#0a0a0a', 'line-width': 4 },
  })
  add({
    id: 'route-casing',
    type: 'line',
    source: 'route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 6, 16, 11], 'line-opacity': 0.95 },
  })
  add({
    id: 'route-line',
    type: 'line',
    source: 'route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 16, 6.5] },
  })
  add({
    id: 'route-pending',
    type: 'line',
    source: 'route-pending',
    paint: { 'line-color': '#737373', 'line-width': 3, 'line-dasharray': [1.5, 1.5] },
  })
  add({
    id: 'route-arrows',
    type: 'symbol',
    source: 'route',
    minzoom: 13,
    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': 90,
      'icon-image': 'arrow',
      'icon-size': 0.75,
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  })
  add({
    id: 'route-hit',
    type: 'line',
    source: 'route-hit',
    paint: { 'line-color': '#000', 'line-width': 18, 'line-opacity': 0 },
  })
  add({
    id: 'km-dot',
    type: 'circle',
    source: 'km',
    minzoom: 11,
    paint: { 'circle-radius': 8, 'circle-color': '#ffffff', 'circle-stroke-color': '#0a0a0a', 'circle-stroke-width': 1.5 },
  })
  add({
    id: 'km-label',
    type: 'symbol',
    source: 'km',
    minzoom: 11,
    layout: {
      'text-field': ['get', 'km'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 10,
      'text-allow-overlap': true,
      'text-ignore-placement': true,
    },
    paint: { 'text-color': '#0a0a0a' },
  })
  add({
    id: 'hover-dot',
    type: 'circle',
    source: 'hover',
    paint: { 'circle-radius': 7, 'circle-color': '#0a0a0a', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 },
  })
  add({
    id: 'me-accuracy',
    type: 'circle',
    source: 'me',
    filter: ['==', ['get', 'kind'], 'acc'],
    paint: {
      'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 0, 0, 22, ['get', 'r']],
      'circle-color': '#2451ff',
      'circle-opacity': 0.12,
      'circle-pitch-alignment': 'map',
    },
  })
}
