#!/usr/bin/env bash
# Build a signed release APK and publish it on GitHub Releases.
# Usage: pnpm release            (uses the version in package.json)
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f android/keystore.properties ]; then
  echo "android/keystore.properties is missing, can't sign the release." >&2
  exit 1
fi

version=$(node -p "require('./package.json').version")
IFS=. read -r major minor patch <<< "$version"
code=$((major * 10000 + minor * 100 + patch))
tag="v$version"

if gh release view "$tag" >/dev/null 2>&1; then
  echo "$tag already exists. Bump the version in package.json first." >&2
  exit 1
fi

pnpm build
npx cap sync android
(cd android && ./gradlew assembleRelease -PversionName="$version" -PversionCode="$code")
cp android/app/build/outputs/apk/release/app-release.apk jejak.apk

gh release create "$tag" jejak.apk --title "Jejak $version" --generate-notes
echo "Published: https://github.com/luckyauars/jejak/releases/latest/download/jejak.apk"
