# BIKE SOS — Production Backend & Android APK Build Guide (Capacitor v8)

This workspace includes the modular Node.js + Express + TypeScript backend (`/backend/`), PostgreSQL + PostGIS Prisma schema (`backend/prisma/schema.prisma`), Redis/BullMQ 30s SOS timeout worker, Socket.IO gateway, and Capacitor v8 Android configuration (`com.bikesos.app`).

Because container sandboxes do not include PostgreSQL, Redis, Java JDK 17+, or the Android SDK/Gradle toolchain, run the steps below on your local workstation or CI runner to provision services and build an installable `.apk` / `.aab`.

## 1. Backend Environment & PostgreSQL + PostGIS Setup
1. Copy `.env.example` to `.env` and populate all production credentials:
   - `DATABASE_URL` & `DIRECT_URL` (PostgreSQL 16+ with `postgis` & `pgcrypto` extensions)
   - `REDIS_URL` (Redis 7+ for BullMQ 30s SOS dispatch timeouts)
   - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OTP_HASH_SECRET` (unique 32+ byte random secrets)
   - `FAST2SMS_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `R2_ACCESS_KEY`, `R2_SECRET_KEY`, `R2_ENDPOINT`, `R2_BUCKET_NAME`
   - `GEMINI_API_KEY`, `OPENAI_API_KEY`, `FIREBASE_*`, `GOOGLE_MAPS_API_KEY`, `SMTP_*`
   - Set `NODE_ENV=production` and `OTP_DEV_FALLBACK_ENABLED=false`
2. Run database generation, migrations, and seed data:
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   npm run prisma:seed
   ```
3. Start the production API + Socket.IO + BullMQ server:
   ```bash
   npm run build
   npm run start
   ```
   Verify readiness at `GET /api/v1/health/ready` and interactive OpenAPI docs at `GET /api/v1/docs`.

## 2. Capacitor v8 Android Project Initialization & FCM Setup
1. Build the frontend pointing to your HTTPS production API domain:
   ```bash
   VITE_API_BASE_URL=https://api.bikesos.in npm run build
   ```
2. Generate or initialize the Android project (if `android/` is not yet generated):
   ```bash
   npx cap add android
   npx cap sync android
   ```
3. Place your Firebase `google-services.json` inside `android/app/google-services.json` so `@capacitor/push-notifications` receives real FCM registration tokens (automatically registered via `POST /api/v1/cx/device-tokens`).
4. Ensure required permissions exist in `android/app/src/main/AndroidManifest.xml`:
   ```xml
   <uses-permission android:name="android.permission.INTERNET" />
   <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
   <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
   <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
   <uses-permission android:name="android.permission.CAMERA" />
   <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
   <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
   <uses-permission android:name="android.permission.VIBRATE" />
   ```

## 3. Building Debug & Signed Release APKs
1. **Debug APK** (for direct sideload testing via ADB):
   ```bash
   cd android
   ./gradlew assembleDebug
   # Output: android/app/build/outputs/apk/debug/app-debug.apk
   ```
2. **Release Keystore & Signed APK / Play Store AAB**:
   ```bash
   keytool -genkey -v -keystore bikesos-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias bikesos
   ```
   Configure `signingConfigs.release` in `android/app/build.gradle` (reading passwords from environment variables, never committed to Git), then run:
   ```bash
   cd android
   ./gradlew assembleRelease   # Output: android/app/build/outputs/apk/release/app-release.apk
   ./gradlew bundleRelease     # Output: android/app/build/outputs/bundle/release/app-release.aab
   ```

## 4. Configured Capacitor v8 Plugins
- `@capacitor/preferences` — Persistent refresh token storage on native Android
- `@capacitor/push-notifications` — Real FCM device token registration & high-priority `bikesos_alerts` notifications
- `@capacitor/geolocation` — Rider GPS coordinates & accuracy for SOS & 0–50 km workshop discovery
- `@capacitor/camera` — Vehicle & complaint evidence capture
- `@capacitor/app` — Hardware Android back-button stack handling
- `@capacitor/status-bar` & `@capacitor/splash-screen` — Light/Dark status bar & `#F7F5F0` splash handoff
- `@capacitor/network` & `@capacitor/haptics` — Offline detection & tactile SOS feedback
