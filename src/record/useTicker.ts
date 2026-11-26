import { useEffect, useState } from 'react'

export function useTicker(active: boolean, ms = 1000) {
  const [, setN] = useState(0)
  useEffect(() => {
    if (!active) return
    const iv = setInterval(() => setN((n) => n + 1), ms)
    return () => clearInterval(iv)
  }, [active, ms])
}
