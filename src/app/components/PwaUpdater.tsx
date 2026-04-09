"use client";

import { useEffect, useRef, useState } from "react";

export default function PwaUpdater() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const allowReloadRef = useRef(false);
  const listenersAttachedRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    // In local/dev, disable SW entirely to avoid stale PWA bundles.
    const isLocalHost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname === "::1";
    const isProd = process.env.NODE_ENV === "production";

    if (!isProd || isLocalHost) {
      void (async () => {
        try {
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(registrations.map((registration) => registration.unregister()));
        } catch {
          // ignore
        }

        try {
          const cacheNames = await caches.keys();
          await Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));
        } catch {
          // ignore
        }
      })();

      return;
    }

    const CHECK_INTERVAL_MS = 5 * 60 * 1000;

    const attachRegistrationListeners = (registration: ServiceWorkerRegistration) => {
      if (listenersAttachedRef.current) return;
      listenersAttachedRef.current = true;

      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        if (!installing) return;

        installing.addEventListener("statechange", () => {
          if (installing.state !== "installed") return;
          if (navigator.serviceWorker.controller) {
            setUpdateAvailable(true);
          }
        });
      });
    };

    const update = async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        registrationRef.current = registration;

        attachRegistrationListeners(registration);

        if (registration.waiting && navigator.serviceWorker.controller) {
          setUpdateAvailable(true);
        }

        await registration.update();
      } catch {
        // ignore
      }
    };

    const onControllerChange = () => {
      if (allowReloadRef.current || document.visibilityState !== "visible") {
        window.location.reload();
        return;
      }

      setUpdateAvailable(true);
    };

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void update();
      }
    };

    const onOnline = () => {
      void update();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);

    void update();
    const intervalId = window.setInterval(update, CHECK_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onOnline);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  const handleReload = async () => {
    if (isUpdating) return;
    setIsUpdating(true);
    allowReloadRef.current = true;

    try {
      const registration =
        registrationRef.current ?? ("serviceWorker" in navigator ? await navigator.serviceWorker.ready : null);

      if (registration?.waiting) {
        registration.waiting.postMessage({ type: "SKIP_WAITING" });
      }
    } catch {
      // ignore
    } finally {
      window.location.reload();
    }
  };

  if (!updateAvailable) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-[9999] w-[calc(100vw-2rem)] max-w-[560px] -translate-x-1/2 rounded-xl border border-slate-200 bg-white shadow-lg">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900">Update tersedia</div>
          <div className="mt-0.5 text-sm text-slate-600">
            Untuk memakai versi terbaru, muat ulang aplikasi.
          </div>
        </div>

        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setUpdateAvailable(false)}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            disabled={isUpdating}
          >
            Nanti
          </button>
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            disabled={isUpdating}
          >
            {isUpdating ? "Memuat..." : "Muat ulang"}
          </button>
        </div>
      </div>
    </div>
  );
}
