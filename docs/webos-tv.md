# MotionPlay for LG webOS TV 26

The developer package installs a MotionPlay launcher for 2026 LG TVs running webOS TV 26.
The launcher opens the hosted game on the existing LAN server. The TV renders the game,
and the phone handles the camera and pose model. LG lists Chromium 132 in its
[web engine table](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine).

## Install the developer build

1. Keep the MotionPlay server running on the PC. The package built for this house opens
   `http://192.168.1.3:9080`. The server's phone pairing endpoint should advertise an HTTPS
   address that the phone can reach. See [Phone camera](phone-camera.md).
2. Install LG's Developer Mode app on the TV, sign in, and connect the PC to the TV with the
   [official Developer Mode setup](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app).
3. With the TV saved as `lg-tv` in LG's CLI, install and open MotionPlay.

   ```powershell
   ares-install --device lg-tv reports/webos/com.astratechno.motionplay_0.1.0_all.ipk
   ares-launch --device lg-tv com.astratechno.motionplay
   ```

4. Use the arrows and OK to open Skybound, select **Use my phone as camera**, and scan the
   QR code. Test the remote, pairing, repeat play, reconnecting and frame pacing on the TV.
   Auto graphics starts a recognized TV on Lite. Select **TV (smooth)** to keep that preset fixed.

This package is for Developer Mode testing. For store distribution, plan a stable server
address and complete LG's [app checklist](https://webostv.developer.lge.com/distribute/app-self-checklist).

## Build for a different server

Build and serve the web game separately. Use an origin without a path, query or fragment.
Keep the phone and TV on the same build to simplify pairing and testing.

```powershell
npm run build
node scripts/webos-stage.mjs http://192.168.1.3:9080
New-Item -ItemType Directory -Force reports/webos | Out-Null
ares-package reports/webos-stage -o reports/webos
```

For a hosted VPS use its HTTPS origin when staging the launcher. The package contains only
the launcher, its app metadata and icons. It does not contain server certificates or credentials.
The two icons reproduce the original MotionPlay Android launcher mark.
