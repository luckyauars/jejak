import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.jejak.route',
  appName: 'Jejak',
  webDir: 'dist',
  android: {
    // Mencegah update lokasi berhenti setelah 5 menit di background (lihat README plugin).
    useLegacyBridge: true,
  },
  plugins: {
    // fetch() lewat native HTTP: panggilan ke Strava API tidak terhambat CORS.
    CapacitorHttp: { enabled: true },
  },
}

export default config
