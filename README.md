# MotionPlay

MotionPlay is a home for motion gesture games.

## Setup on a fresh copy

Needs Node 22.

```sh
npm ci
npm run setup:assets   # installs the hand and body tracking files into apps/web/public
npm run build
```

`setup:assets` copies MediaPipe's wasm from `node_modules` and downloads the two tracking models, and keeps a file only if it matches `scripts/asset-manifest.json`. Run it again any time; files that already match are left alone. `--check` only checks, and `--update` accepts new upstream files and rewrites the manifest.

`npm run build` stops with an error if any of those files is missing or wrong, so a deploy cannot go out without hand tracking.
