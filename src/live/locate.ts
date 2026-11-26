import * as maplibregl from 'maplibre-gl'
import { mapRef } from '../map/mapInstance'
import { useRoute } from '../state/routeStore'

let marker: maplibregl.Marker | null = null

export function locateOnce() {
  if (!navigator.geolocation) {
    useRoute.getState().showToast('Perangkat tidak mendukung GPS')
    return
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const map = mapRef.current
      if (!map) return
      const ll: [number, number] = [pos.coords.longitude, pos.coords.latitude]
      if (!marker) {
        const el = document.createElement('div')
        el.className = 'me'
        marker = new maplibregl.Marker({ element: el })
      }
      marker.setLngLat(ll).addTo(map)
      map.flyTo({ center: ll, zoom: Math.max(map.getZoom(), 15) })
    },
    (err) => useRoute.getState().showToast(err.code === 1 ? 'Izin lokasi ditolak' : 'Lokasi tidak tersedia'),
    { enableHighAccuracy: true, timeout: 15000 },
  )
}

export function hideLocateMarker() {
  marker?.remove()
}
