'use client';

/**
 * A single toast host for the whole app. Toasts announce a limit being hit or
 * a quiet failure; they never carry a decision, so they are polite live
 * regions and they time themselves out.
 */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

type Toast = { id: number; text: string; tone: 'plain' | 'warn' };

const ToastContext = createContext<(text: string, tone?: 'plain' | 'warn') => void>(
  () => {},
);

export function ToastHost({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);

  const show = useCallback((text: string, tone: 'plain' | 'warn' = 'plain') => {
    const id = next.current++;
    setToasts((all) => [...all.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((all) => all.filter((one) => one.id !== id));
    }, 3600);
  }, []);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext value={value}>
      {children}
      <div className="toast-host" role="status" aria-live="polite">
        {toasts.map((one) => (
          <div
            key={one.id}
            className={one.tone === 'warn' ? 'toast toast-warn' : 'toast'}
          >
            {one.text}
          </div>
        ))}
      </div>
    </ToastContext>
  );
}

/** `const toast = useToast(); toast('Six options is the limit', 'warn')`. */
export function useToast() {
  return useContext(ToastContext);
}
