# BIKE SOS — Frontend & Capacitor Android App

React 19 + TypeScript + Tailwind CSS v4 + Three.js + Socket.IO Client + Capacitor 8 Android mobile application (`com.bikesos.app`).

## Setup & Local Development

1. Copy `.env.example` to `.env` and set `VITE_API_BASE_URL` to your running `bikesos-backend` URL (e.g. `http://localhost:3000`):
   ```bash
   cp .env.example .env
   npm install
   npm run dev
   ```
2. Type-check and build production bundle:
   ```bash
   npm run lint
   npm run build
   ```

## Capacitor Android APK Build

See `docs/ANDROID_APK_BUILD_GUIDE.md` for full Android SDK, FCM `google-services.json`, release keystore signing, and `./gradlew assembleDebug` / `assembleRelease` instructions.
