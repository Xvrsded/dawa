'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';

export type AppToastType = 'success' | 'error' | 'warning' | 'info';

type ToastEventDetail = {
  type: AppToastType;
  message: string;
  title?: string;
  durationMs?: number;
};

type ToastItem = Required<Omit<ToastEventDetail, 'durationMs'>> & {
  id: string;
  createdAt: number;
  durationMs: number;
};

declare global {
  interface WindowEventMap {
    'app-toast': CustomEvent<ToastEventDetail>;
  }
}

const defaultDurationByType: Record<AppToastType, number> = {
  success: 3500,
  info: 3500,
  warning: 5000,
  error: 6000,
};

const iconByType: Record<AppToastType, React.ReactNode> = {
  success: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
  info: <Info className="h-5 w-5 text-blue-600" />,
  warning: <AlertTriangle className="h-5 w-5 text-amber-600" />,
  error: <XCircle className="h-5 w-5 text-red-600" />,
};

const ringByType: Record<AppToastType, string> = {
  success: 'ring-emerald-100',
  info: 'ring-blue-100',
  warning: 'ring-amber-100',
  error: 'ring-red-100',
};

const borderByType: Record<AppToastType, string> = {
  success: 'border-emerald-200',
  info: 'border-blue-200',
  warning: 'border-amber-200',
  error: 'border-red-200',
};

const barByType: Record<AppToastType, string> = {
  success: 'bg-emerald-500',
  info: 'bg-blue-500',
  warning: 'bg-amber-500',
  error: 'bg-red-500',
};

export function emitToast(detail: ToastEventDetail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('app-toast', { detail }));
}

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Record<string, number>>({});
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timers = timersRef.current;
    if (timers[id]) {
      window.clearTimeout(timers[id]);
      delete timers[id];
    }
  }, []);

  const addToast = useCallback((detail: ToastEventDetail) => {
    const now = Date.now();
    const id = `${now}-${Math.random().toString(16).slice(2)}`;
    const durationMs =
      typeof detail.durationMs === 'number' ? detail.durationMs : defaultDurationByType[detail.type];

    const item: ToastItem = {
      id,
      createdAt: now,
      type: detail.type,
      title: detail.title || (detail.type === 'success' ? 'Berhasil' : detail.type === 'error' ? 'Error' : detail.type === 'warning' ? 'Peringatan' : 'Informasi'),
      message: detail.message,
      durationMs,
    };

    setToasts((prev) => {
      const next = [item, ...prev];
      return next.slice(0, 5);
    });

    timersRef.current[id] = window.setTimeout(() => removeToast(id), durationMs);
  }, [removeToast]);

  useEffect(() => {
    const handler = (evt: WindowEventMap['app-toast']) => {
      const detail = evt.detail;
      if (!detail || !detail.type || !detail.message) return;
      addToast(detail);
    };

    window.addEventListener('app-toast', handler);
    return () => {
      window.removeEventListener('app-toast', handler);
    };
  }, [addToast]);

  const rendered = useMemo(() => {
    return toasts.map((t) => (
      <div
        key={t.id}
        className={`pointer-events-auto relative w-[360px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border bg-white shadow-lg ring-1 ${ringByType[t.type]} ${borderByType[t.type]}`}
      >
        <div className={`absolute left-0 top-0 h-full w-1.5 ${barByType[t.type]}`} />
        <div className="flex gap-3 p-4">
          <div className="mt-0.5">{iconByType[t.type]}</div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-slate-900">{t.title}</div>
            <div className="mt-0.5 text-sm text-slate-600 whitespace-pre-line break-words">{t.message}</div>
          </div>
          <button
            type="button"
            onClick={() => removeToast(t.id)}
            className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    ));
  }, [removeToast, toasts]);

  return (
    <>
      {children}
      {isMounted && typeof document !== 'undefined'
        ? createPortal(
          <div
            className="fixed right-4 top-4 flex flex-col gap-3 pointer-events-none"
            style={{ zIndex: 2147483647 }}
          >
            {rendered}
          </div>,
          document.body
        )
        : null}
    </>
  );
}
