import { Capacitor, registerPlugin } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation'

export interface Fix {
  lng: number
  lat: number
  /** horizontal accuracy (m) */
  acc: number
  ele: number | null
  /** m/s, if the GPS reports it */
  speed: number | null
  heading: number | null
  t: number
}

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation')

export const isNative = Capacitor.isNativePlatform()

/**
 * Start GPS updates. The APK uses a foreground service so it keeps going with the screen off.
 * The browser falls back to navigator.geolocation, which stops when the page is hidden.
 */
export async function watchLocation(onFix: (f: Fix) => void, onError: (msg: string) => void): Promise<() => void> {
  if (isNative) {
    // Android 13+ needs this or the "recording" notification won't show.
    try {
      const perm = await LocalNotifications.checkPermissions()
      if (perm.display !== 'granted') await LocalNotifications.requestPermissions()
    } catch {
      /* ignore */
    }
    const id = await BackgroundGeolocation.addWatcher(
      {
        backgroundTitle: 'Jejak is recording',
        backgroundMessage: 'Recording keeps going with the screen off. Tap to open.',
        requestPermissions: true,
        stale: false,
        distanceFilter: 0,
      },
      (loc, err) => {
        if (err) {
          if (err.code === 'NOT_AUTHORIZED') {
            onError('Location permission denied. Allow location for Jejak in settings.')
            if (confirm('Jejak needs location access to record. Open settings?')) void BackgroundGeolocation.openSettings()
          } else onError(err.message)
          return
        }
        if (!loc) return
        onFix({
          lng: loc.longitude,
          lat: loc.latitude,
          acc: loc.accuracy,
          ele: loc.altitude,
          speed: loc.speed,
          heading: loc.bearing,
          t: loc.time ?? Date.now(),
        })
      },
    )
    return () => void BackgroundGeolocation.removeWatcher({ id })
  }

  if (!navigator.geolocation) {
    onError('This device has no GPS')
    return () => {}
  }
  const id = navigator.geolocation.watchPosition(
    (pos) => {
      const c = pos.coords
      onFix({ lng: c.longitude, lat: c.latitude, acc: c.accuracy, ele: c.altitude, speed: c.speed, heading: c.heading, t: pos.timestamp })
    },
    (err) => onError(err.code === 1 ? 'Location permission denied' : 'No GPS signal'),
    { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 },
  )
  return () => navigator.geolocation.clearWatch(id)
}
