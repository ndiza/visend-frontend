import { useEffect, useRef, useState } from 'react';

/**
 * Vrai dès que l'élément entre à l'écran (une seule fois). Sans IntersectionObserver
 * (anciens navigateurs, tests), l'élément est considéré visible tout de suite.
 */
export function useInView<T extends Element>(threshold = 0.2) {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, visible]);

  return [ref, visible] as const;
}
