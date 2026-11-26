export interface Place {
  name: string
  detail: string
  lng: number
  lat: number
  bbox?: [number, number, number, number]
}

export async function searchPlaces(q: string, near?: [number, number], signal?: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({ q, limit: '6' })
  if (near) {
    params.set('lon', String(near[0]))
    params.set('lat', String(near[1]))
  }
  const res = await fetch(`https://photon.komoot.io/api/?${params}`, { signal })
  if (!res.ok) return []
  const json = await res.json()
  return (json.features ?? []).map((f: any) => {
    const p = f.properties
    const detail = [p.street, p.city ?? p.county, p.state, p.country].filter(Boolean).join(', ')
    const ext = p.extent as number[] | undefined
    return {
      name: p.name ?? p.street ?? q,
      detail,
      lng: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
      bbox: ext ? [ext[0], ext[3], ext[2], ext[1]] : undefined,
    } satisfies Place
  })
}
