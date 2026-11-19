import { useEffect, useRef, useState } from 'react';

import { messageFor } from './notify';
import styles from './Toaster.module.css';

/** Message de confirmation affiché après une action réussie. */
type Toast = { id: number; message: string };

const DELAY_MS = 3500;

/**
 * Notifications « c'est enregistré » : une seule à la fois (la dernière l'emporte), lue par
 * les lecteurs d'écran, refermée seule après quelques secondes ou par le bouton.
 */
export function Toaster() {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const counter = useRef(0);

  useEffect(() => {
    const show = (message: string | null) => {
      if (!message) return;
      window.clearTimeout(timer.current);
      counter.current += 1;
      setToast({ id: counter.current, message });
      timer.current = window.setTimeout(() => setToast(null), DELAY_MS);
    };
    const onSaved = (event: Event) => {
      const { method, path } = (event as CustomEvent<{ method: string; path: string }>).detail;
      show(messageFor(method, path));
    };
    const onNotify = (event: Event) => {
      show((event as CustomEvent<{ message: string }>).detail.message);
    };
    window.addEventListener('visend:saved', onSaved);
    window.addEventListener('visend:notify', onNotify);
    return () => {
      window.removeEventListener('visend:saved', onSaved);
      window.removeEventListener('visend:notify', onNotify);
      window.clearTimeout(timer.current);
    };
  }, []);

  return (
    <div className={styles.region} role="status" aria-live="polite">
      {toast && (
        <div key={toast.id} className={styles.toast}>
          <span className={styles.icon} aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M5 12.5 10 17l9-10"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className={styles.message}>{toast.message}</span>
          <button
            type="button"
            className={styles.close}
            aria-label="Fermer la notification"
            onClick={() => setToast(null)}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
