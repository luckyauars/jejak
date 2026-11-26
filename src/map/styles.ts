import type { StyleSpecification } from 'maplibre-gl'
import type { Basemap } from '../state/uiStore'

const raster = (tiles: string[], attribution: string, maxzoom = 19): StyleSpecification => ({
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { base: { type: 'raster', tiles, tileSize: 256, attribution, maxzoom } },
  layers: [{ id: 'base', type: 'raster', source: 'base' }],
})

export function basemapStyle(b: Basemap): string | StyleSpecification {
  switch (b) {
    case 'streets':
      return 'https://tiles.openfreemap.org/styles/liberty'
    case 'dark':
      return 'https://tiles.openfreemap.org/styles/dark'
    case 'topo':
      return raster(
        ['a', 'b', 'c'].map((s) => `https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`),
        'Map data © <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>, SRTM | Style © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
        17,
      )
    case 'satellite':
      return raster(
        ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        'Imagery © Esri, Maxar, Earthstar Geographics',
      )
  }
}

export const BASEMAPS: { id: Basemap; label: string }[] = [
  { id: 'streets', label: 'Streets' },
  { id: 'topo', label: 'Topo' },
  { id: 'satellite', label: 'Satellite' },
  { id: 'dark', label: 'Dark' },
]

export const DEM_TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
