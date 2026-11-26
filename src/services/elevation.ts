import type { Coord } from '../types'

// Elevation from Terrarium DEM tiles (AWS Open Data), used for straight segments.
const Z = 13
const TILE = 256
const tiles = new Map<string, Promise<ImageData | null>>()

function loadTile(x: number, y: number): Promise<ImageData | null> {
  const key = `${x}/${y}`
  let p = tiles.get(key)
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        const c = document.createElement('canvas')
        c.width = c.height = TILE
        const ctx = c.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(img, 0, 0)
        resolve(ctx.getImageData(0, 0, TILE, TILE))
      }
      img.onerror = () => resolve(null)
      img.src = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`
    })
    tiles.set(key, p)
  }
  return p
}

async function elevationAt(lng: number, lat: number): Promise<number | null> {
  const n = 2 ** Z
  const xf = ((lng + 180) / 360) * n
  const rad = (lat * Math.PI) / 180
  const yf = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n
  const x = Math.floor(xf)
  const y = Math.floor(yf)
  const data = await loadTile(x, y)
  if (!data) return null
  const px = Math.min(TILE - 1, Math.floor((xf - x) * TILE))
  const py = Math.min(TILE - 1, Math.floor((yf - y) * TILE))
  const i = (py * TILE + px) * 4
  const d = data.data
  return Math.round(d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768)
}

export async function addElevation(coords: Coord[]): Promise<Coord[]> {
  return Promise.all(coords.map(async (c) => [c[0], c[1], await elevationAt(c[0], c[1])] as Coord))
}
