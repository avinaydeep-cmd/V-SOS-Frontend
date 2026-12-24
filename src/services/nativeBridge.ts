import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Network } from '@capacitor/network';
import { Geolocation } from '@capacitor/geolocation';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Preferences } from '@capacitor/preferences';
import { PushNotifications } from '@capacitor/push-notifications';

export type PermissionStatusLabel = 'granted' | 'denied' | 'prompt' | 'web-fallback';

const REFRESH_TOKEN_PREF_KEY = 'bikesos_refresh_token';
const LEGACY_WEB_REFRESH_TOKEN_STORAGE_KEY = 'bikesos_refresh_token';
let memoryRefreshToken: string | null = null;

export const nativeBridge = {
  isNative(): boolean {
    return Capacitor.isNativePlatform();
  },

  platformName(): string {
    return Capacitor.getPlatform();
  },

  async setRefreshToken(token: string | null): Promise<void> {
    memoryRefreshToken = token;
    if (Capacitor.isNativePlatform()) {
      try {
        if (token) {
          await Preferences.set({ key: REFRESH_TOKEN_PREF_KEY, value: token });
        } else {
          await Preferences.remove({ key: REFRESH_TOKEN_PREF_KEY });
        }
      } catch {
        // Fallback to memory only if Preferences fails
      }
      return;
    }

    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(LEGACY_WEB_REFRESH_TOKEN_STORAGE_KEY);
    }
  },

  async getRefreshToken(): Promise<string | null> {
    if (memoryRefreshToken) return memoryRefreshToken;
    if (Capacitor.isNativePlatform()) {
      try {
        const { value } = await Preferences.get({ key: REFRESH_TOKEN_PREF_KEY });
        memoryRefreshToken = value;
        return value;
      } catch {
        return null;
      }
    }
    if (typeof window === 'undefined') return null;
    memoryRefreshToken = window.localStorage.getItem(LEGACY_WEB_REFRESH_TOKEN_STORAGE_KEY);
    return memoryRefreshToken;
  },

  async clearRefreshToken(): Promise<void> {
    memoryRefreshToken = null;
    if (Capacitor.isNativePlatform()) {
      try {
        await Preferences.remove({ key: REFRESH_TOKEN_PREF_KEY });
      } catch {
        // ignore
      }
      return;
    }

    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(LEGACY_WEB_REFRESH_TOKEN_STORAGE_KEY);
    }
  },

  async syncThemeToStatusBar(isDark: boolean): Promise<void> {
    if (typeof document !== 'undefined') {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', isDark ? '#11151B' : '#F7F5F0');
      }
    }
    if (!Capacitor.isNativePlatform()) return;
    try {
      await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
      await StatusBar.setBackgroundColor({ color: isDark ? '#11151B' : '#F7F5F0' });
    } catch {
      // Ignore on unsupported webviews
    }
  },

  async hideSplashScreen(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    try {
      await SplashScreen.hide({ fadeOutDuration: 300 });
    } catch {
      // Ignore
    }
  },

  async triggerHaptic(kind: 'sos' | 'success' | 'tap'): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        if (kind === 'sos') {
          await Haptics.notification({ type: NotificationType.Warning });
        } else if (kind === 'success') {
          await Haptics.notification({ type: NotificationType.Success });
        } else {
          await Haptics.impact({ style: ImpactStyle.Light });
        }
        return;
      } catch {
        // fallback below
      }
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(kind === 'sos' ? [45, 30, 60] : kind === 'success' ? [30] : [12]);
      } catch {
        // Ignore browser vibration restrictions
      }
    }
  },

  registerBackButton(handler: () => boolean): () => void {
    if (!Capacitor.isNativePlatform()) return () => {};
    const handlePromise = CapApp.addListener('backButton', ({ canGoBack }) => {
      const handled = handler();
      if (!handled && !canGoBack) {
        CapApp.minimizeApp();
      }
    });
    return () => {
      handlePromise.then((h) => h.remove()).catch(() => {});
    };
  },

  subscribeNetwork(onChange: (connected: boolean) => void): () => void {
    let active = true;
    const checkInitial = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          const status = await Network.getStatus();
          if (active) onChange(status.connected);
        } catch {
          if (active) onChange(navigator.onLine);
        }
      } else {
        onChange(navigator.onLine);
      }
    };
    checkInitial();

    const listenerPromise = Capacitor.isNativePlatform()
      ? Network.addListener('networkStatusChange', (s) => onChange(s.connected))
      : null;

    const onOnline = () => onChange(true);
    const onOffline = () => onChange(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      active = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (listenerPromise) {
        listenerPromise.then((l) => l.remove()).catch(() => {});
      }
    };
  },

  async requestLocation(): Promise<{
    ok: boolean;
    lat?: number;
    lng?: number;
    accuracy?: number;
    permission: PermissionStatusLabel;
    error?: string;
  }> {
    if (Capacitor.isNativePlatform()) {
      try {
        const perm = await Geolocation.requestPermissions();
        if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
          return {
            ok: false,
            permission: 'denied',
            error: 'Location permission denied. Select your Hyderabad locality manually.',
          };
        }
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 8000 });
        return {
          ok: true,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 15),
          permission: 'granted',
        };
      } catch (err) {
        return {
          ok: false,
          permission: 'prompt',
          error: err instanceof Error ? err.message : 'Unable to fetch device GPS. Select area manually.',
        };
      }
    }

    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            resolve({
              ok: true,
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: Math.round(pos.coords.accuracy || 18),
              permission: 'granted',
            });
          },
          (err) => {
            resolve({
              ok: false,
              permission: err.code === 1 ? 'denied' : 'web-fallback',
              error:
                err.code === 1
                  ? 'Browser location permission denied. Please choose your Hyderabad area manually.'
                  : 'GPS signal unavailable. Please select your Hyderabad locality manually.',
            });
          },
          { enableHighAccuracy: true, timeout: 5000 }
        );
      });
    }

    return {
      ok: false,
      permission: 'web-fallback',
      error: 'Geolocation unavailable in this browser. Choose your Hyderabad area manually.',
    };
  },

  async capturePhoto(): Promise<{ ok: boolean; dataUrl?: string; mimeType?: string; fileName?: string; error?: string }> {
    if (Capacitor.isNativePlatform()) {
      try {
        const perm = await Camera.requestPermissions({ permissions: ['camera', 'photos'] });
        if (perm.camera === 'denied') {
          return { ok: false, error: 'Camera permission denied. Enable camera access in Android Settings.' };
        }
        const photo = await Camera.getPhoto({
          quality: 75,
          allowEditing: false,
          resultType: CameraResultType.DataUrl,
          source: CameraSource.Prompt,
        });
        const fmt = photo.format || 'jpeg';
        return {
          ok: true,
          dataUrl: photo.dataUrl,
          mimeType: fmt === 'png' ? 'image/png' : fmt === 'webp' ? 'image/webp' : 'image/jpeg',
          fileName: `bikesos_photo_${Date.now()}.${fmt}`,
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Camera capture cancelled.',
        };
      }
    }
    return {
      ok: false,
      error: 'Use file picker fallback in web preview.',
    };
  },

  async registerPushNotifications(
    onFcmToken?: (token: string) => void | Promise<void>
  ): Promise<{ status: PermissionStatusLabel; cleanup?: () => void }> {
    if (!Capacitor.isNativePlatform()) {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        return { status: 'granted' };
      }
      return { status: 'web-fallback' };
    }
    try {
      const perm = await PushNotifications.requestPermissions();
      if (perm.receive !== 'granted') {
        return { status: 'denied' };
      }

      const regHandle = await PushNotifications.addListener('registration', (token) => {
        if (token?.value && onFcmToken) {
          void onFcmToken(token.value);
        }
      });

      const errHandle = await PushNotifications.addListener('registrationError', (err) => {
        console.warn('[FCM_REGISTRATION_ERROR]', err.error);
      });

      await PushNotifications.register();
      return {
        status: 'granted',
        cleanup: () => {
          void regHandle.remove();
          void errHandle.remove();
        },
      };
    } catch {
      return { status: 'prompt' };
    }
  },
};
