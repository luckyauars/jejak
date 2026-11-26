# Jejak

Plan running routes, record your runs, and see how your training is going. All in one small app that works offline-first and keeps your data on your own device.

I built this because I wanted one place to plan a route before a run and look back at it afterwards. I run with a Huawei watch, so it also pulls my runs from Huawei Health (through Strava).

![Dashboard](docs/dashboard.png)

<p align="center">
  <img src="docs/dashboard-mobile.png" width="300" alt="Dashboard on mobile">
</p>

## Download

**[Download the latest APK](https://github.com/luckyauars/jejak/releases/latest/download/jejak.apk)** (Android 7+)

Open the file on your phone and allow installing from your browser when asked. Older versions are on the [releases page](https://github.com/luckyauars/jejak/releases).

Only download Jejak from this repo or my own store listing. Any other copy isn't mine.

## What it does

**Dashboard**
- Weekly distance compared to last week, with runs, time, pace and climb
- Weekly goal with a progress ring
- Distance per week over the last 12 weeks
- Personal records (1K, 1 mile, 5K, 10K, half, full, longest run)
- Recent runs with a small route preview
- Calendar of the days you ran

**Route planner**
- Click on the map to add points. The route follows roads and trails (BRouter)
- Switch any segment to a straight line for off-trail bits
- Elevation profile, grade colors on the map, and estimated time from your target pace
- Undo / redo, save routes, export GPX
- Import GPX, KML or GeoJSON
- Share a route as a link, no account needed

**Recording**
- GPS recording that keeps going with the screen off (Android foreground service)
- Auto-pause, live pace, km splits
- Follow a planned route with an off-route warning
- Survives the app being killed mid-run

**After the run**
- Splits, pace and elevation chart, best efforts
- Turn any run into a route you can run again
- Export to GPX

**Huawei Health sync (via Strava)**
- Huawei Health already syncs to Strava, so Jejak pulls runs from Strava
- Syncs automatically when you open the app
- No duplicates, treadmill runs are skipped

## Getting started

You need Node 20+ and pnpm.

```sh
pnpm install
pnpm dev
```

Open http://localhost:5173.

To open it from your phone on the same wifi:

```sh
pnpm dev --host
```

## Building the Android app

Needs the Android SDK and JDK 17+.

```sh
pnpm apk
```

The APK ends up at `./jejak.apk`. Install it on your phone and allow location access ("Allow all the time" if you want recording with the screen off).

This is a debug build for your own device. It's signed with a different key than the official release, so it can't update or replace the official app.

## Connecting Huawei Health

Jejak can't talk to Huawei Health directly. Huawei's Health Kit needs developer approval and a server. Strava doesn't, and Huawei Health can already sync to it.

1. In Huawei Health, link your Strava account (it's in the data sharing settings under **Me**).
2. Go to [strava.com/settings/api](https://www.strava.com/settings/api) and create an app. Set **Authorization Callback Domain** to `localhost`. Upload any icon, otherwise Strava won't show the keys.
3. In Jejak, open the dashboard, tap **Import runs from Huawei Health (via Strava)**, and paste your Client ID and Client Secret.
4. Log in to Strava and allow access. Your runs from the last 30 days come in right away.

Your keys and tokens are only stored on your device.

## Tech

- React 19, TypeScript, Vite, Tailwind CSS 4
- Zustand for state, Dexie (IndexedDB) for storage
- MapLibre GL for the map
- Capacitor for the Android build, vite-plugin-pwa for the web version

There's no backend. Everything runs on the device.

```
src/
  components/   UI panels (dashboard, planner, history, workout)
  record/       GPS recording and run analysis
  services/     routing, geocoding, elevation, Strava
  state/        stores
  lib/          geo math, GPX, pace, sharing
  map/          map setup and layers
  db/           IndexedDB schema
```

## Privacy

Routes and runs are stored in your browser or on your phone, nowhere else. Nothing is uploaded unless you share a route link yourself. The web version and the phone app keep separate data.

## License

Jejak is **source-available, not open source**. You can read the code, learn from it, and build it for your own personal use. You can't publish it (or a modified copy) on Play Store or any other store, redistribute it, or use the Jejak name and icon without my permission. See [LICENSE](LICENSE) for the full terms.

Found a bug or have an idea? Issues and pull requests are welcome.

## Credits

Jejak runs on free, open services. Thanks to:

- [BRouter](https://brouter.de) for routing
- [OpenFreeMap](https://openfreemap.org), [OpenTopoMap](https://opentopomap.org) and Esri for map tiles
- [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors for the map data
- [Photon](https://photon.komoot.io) by Komoot for place search
- [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) for elevation
- [Strava API](https://developers.strava.com) for activity sync
