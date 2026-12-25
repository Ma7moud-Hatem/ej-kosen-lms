#!/usr/bin/env bash
set -euo pipefail

# Build web bundle first
npm run build

# Stage lightweight mobile web bundle WITHOUT public/materials/ (keeps APK tiny!)
# Remote compressed materials stream directly from GitHub Pages CDN and cache in IndexedDB.
rm -rf dist-mobile
mkdir -p dist-mobile
rsync -a --exclude='materials/' dist/ dist-mobile/

echo "Staged dist-mobile size:"
du -sh dist-mobile

npx cap sync android
