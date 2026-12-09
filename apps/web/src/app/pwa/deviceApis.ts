// Real browser/device APIs for Quantify Core PWA (Push, Camera, Geolocation, Vibration, Share, Wake Lock, Badge).
import { savePwaSetting } from "./offlineDb";

export type GeoPositionSnapshot = {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  capturedAt: string;
  label: string;
};

export type PushSubscriptionStatus = {
  supported: boolean;
  permission: NotificationPermission | "unsupported";
  subscribed: boolean;
  endpoint?: string;
  mode: "push-manager" | "sw-local-notification" | "unsupported";
};

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function getPushStatus(): Promise<PushSubscriptionStatus> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return {
      supported: false,
      permission: "unsupported",
      subscribed: false,
      mode: "unsupported",
    };
  }
  const permission = Notification.permission;
  if (!("serviceWorker" in navigator)) {
    return {
      supported: true,
      permission,
      subscribed: permission === "granted",
      mode: "sw-local-notification",
    };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg && "pushManager" in reg) {
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        return {
          supported: true,
          permission,
          subscribed: true,
          endpoint: sub.endpoint,
          mode: "push-manager",
        };
      }
    }
  } catch {
    // ignore pushManager read errors in non-SW mode
  }
  return {
    supported: true,
    permission,
    subscribed: permission === "granted",
    mode: "sw-local-notification",
  };
}

export async function activatePushNotifications(): Promise<PushSubscriptionStatus> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    throw new Error("Este navegador no soporta la API de Notificaciones.");
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      "Permiso de notificaciones denegado o bloqueado en el navegador.",
    );
  }

  const vapidPublicKey = (
    import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
  )?.trim();

  if ("serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      if ("pushManager" in reg && vapidPublicKey) {
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          const appKey = urlBase64ToUint8Array(vapidPublicKey);
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: appKey.buffer as ArrayBuffer,
          });
        }
        await savePwaSetting("push_subscription", sub.toJSON());
        return {
          supported: true,
          permission,
          subscribed: true,
          endpoint: sub.endpoint,
          mode: "push-manager",
        };
      }
    } catch {
      // Fallback gracefully to ServiceWorkerRegistration.showNotification
    }
  }

  await savePwaSetting("push_enabled", {
    grantedAt: new Date().toISOString(),
  });
  return {
    supported: true,
    permission,
    subscribed: true,
    mode: "sw-local-notification",
  };
}

export async function showPwaNotification(payload: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (Notification.permission !== "granted") {
    const granted = await Notification.requestPermission();
    if (granted !== "granted") return false;
  }

  const options: NotificationOptions = {
    body: payload.body,
    icon: "/pwa-192.png",
    badge: "/pwa-192.png",
    tag: payload.tag || "quantify-habit-reminder",
    data: { url: payload.url || "/hoy" },
  };

  if ("serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(payload.title, options);
        return true;
      }
    } catch {
      // fallback to window Notification
    }
  }

  new Notification(payload.title, options);
  return true;
}

function readPosition(options: PositionOptions): Promise<GeoPositionSnapshot> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latitude = Number(pos.coords.latitude.toFixed(5));
        const longitude = Number(pos.coords.longitude.toFixed(5));
        const accuracyMeters = Math.round(pos.coords.accuracy);
        resolve({
          latitude,
          longitude,
          accuracyMeters,
          capturedAt: new Date().toISOString(),
          label: `${latitude}, ${longitude} (±${accuracyMeters} m)`,
        });
      },
      (err) => reject(err),
      options,
    );
  });
}

export async function captureCurrentLocation(): Promise<GeoPositionSnapshot> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    throw new Error("Geolocalización no disponible en este navegador.");
  }

  try {
    return await readPosition({
      enableHighAccuracy: true,
      timeout: 4500,
      maximumAge: 60000,
    });
  } catch (err) {
    const geoErr = err as GeolocationPositionError;
    if (geoErr?.code === 1) {
      throw new Error("Permiso de ubicación denegado en el navegador.");
    }
    // Retry with coarse/Wi-Fi geolocation for Windows desktop browsers without GPS chip
    try {
      return await readPosition({
        enableHighAccuracy: false,
        timeout: 5500,
        maximumAge: 300000,
      });
    } catch (retryErr) {
      const retryGeoErr = retryErr as GeolocationPositionError;
      if (retryGeoErr?.code === 1) {
        throw new Error("Permiso de ubicación denegado en el navegador.");
      }
      // Desktop fallback after permission was granted: public IP coarse coordinates
      try {
        const res = await fetch(
          "https://ipwho.is/?fields=success,latitude,longitude,city,region",
          { signal: AbortSignal.timeout(4000) },
        );
        if (res.ok) {
          const data = (await res.json()) as {
            success?: boolean;
            latitude?: number;
            longitude?: number;
            city?: string;
            region?: string;
          };
          if (
            data.success &&
            typeof data.latitude === "number" &&
            typeof data.longitude === "number"
          ) {
            const lat = Number(data.latitude.toFixed(4));
            const lon = Number(data.longitude.toFixed(4));
            const place = [data.city, data.region].filter(Boolean).join(", ");
            return {
              latitude: lat,
              longitude: lon,
              accuracyMeters: 2500,
              capturedAt: new Date().toISOString(),
              label: place
                ? `${place} (${lat}, ${lon} · aprox. red)`
                : `${lat}, ${lon} (aprox. red)`,
            };
          }
        }
      } catch {
        // Offline or blocked; fall through to explicit message
      }
      if (retryGeoErr?.code === 3) {
        throw new Error("Tiempo de espera agotado al obtener tu ubicación.");
      }
      throw new Error(
        "El navegador concedió el permiso, pero Windows reportó ubicación no disponible y no hay red para estimar coordenadas.",
      );
    }
  }
}

export async function startLiveCameraStream(): Promise<MediaStream> {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== "function"
  ) {
    throw new Error("La cámara en vivo no está disponible en este navegador.");
  }
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: "environment" }, width: { ideal: 720 } },
    audio: false,
  });
}

export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => track.stop());
}

export function capturePhotoFromVideo(
  videoEl: HTMLVideoElement,
  maxSize = 480,
): string {
  const w = videoEl.videoWidth || 640;
  const h = videoEl.videoHeight || 480;
  const scale = Math.min(1, maxSize / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo capturar la imagen de la cámara.");
  ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function triggerHapticFeedback(pattern: number | number[] = [18, 35, 22]): boolean {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function"
  ) {
    return navigator.vibrate(pattern);
  }
  return false;
}

export async function shareHabitProgress(payload: {
  title: string;
  text: string;
  url?: string;
}): Promise<"shared" | "copied" | "unsupported"> {
  const shareUrl = payload.url || (typeof window !== "undefined" ? window.location.origin : "");
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: shareUrl,
      });
      return "shared";
    } catch {
      // fall through to clipboard if cancelled or unsupported
    }
  }
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    await navigator.clipboard.writeText(`${payload.title} — ${payload.text} (${shareUrl})`);
    return "copied";
  }
  return "unsupported";
}

export async function updateAppBadge(pendingCount: number): Promise<void> {
  if (typeof navigator === "undefined") return;
  const nav = navigator as Navigator & {
    setAppBadge?: (count?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (pendingCount > 0 && typeof nav.setAppBadge === "function") {
      await nav.setAppBadge(pendingCount);
    } else if (pendingCount <= 0 && typeof nav.clearAppBadge === "function") {
      await nav.clearAppBadge();
    }
  } catch {
    // ignore unsupported badge contexts
  }
}

export type WakeLockHandle = {
  release: () => Promise<void>;
};

export async function requestScreenWakeLock(): Promise<WakeLockHandle | null> {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as Navigator & {
    wakeLock?: {
      request: (type: "screen") => Promise<WakeLockHandle>;
    };
  };
  if (!nav.wakeLock || typeof nav.wakeLock.request !== "function") {
    return null;
  }
  try {
    return await nav.wakeLock.request("screen");
  } catch {
    return null;
  }
}
