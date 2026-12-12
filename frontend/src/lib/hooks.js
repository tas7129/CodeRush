import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { api } from './api'

// Loading / error / data state for a GET endpoint; changing `path` refetches.
export function useApi(path) {
  const [state, set] = useState({ loading: !!path, error: null, data: null })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!path) return
    let live = true
    set((s) => ({ ...s, loading: true, error: null }))
    api(path).then((data) => live && set({ loading: false, error: null, data }))
      .catch((error) => live && set({ loading: false, error, data: null }))
    return () => { live = false }
  }, [path, tick])
  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { ...state, reload }
}

export function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => { const m = matchMedia('(prefers-reduced-motion: reduce)'); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) },
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
}

// Sound is off until the user turns it on (DESIGN.md §4.3). Remembered per browser when storage is available.
const KEY = 'cl.sound'
export function useSoundPref() {
  const [on, setOn] = useState(() => { try { return localStorage.getItem(KEY) === '1' } catch { return false } })
  useEffect(() => { try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* storage unavailable */ } }, [on])
  return [on, setOn]
}

export function useMediaQuery(q) {
  return useSyncExternalStore(
    (cb) => { const m = matchMedia(q); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) },
    () => matchMedia(q).matches,
  )
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch { return false }
}
