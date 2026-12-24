import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Marge d'avance : l'apparition démarre avant que l'élément n'atteigne l'écran. */
const AHEAD = '0px 0px 25% 0px';

/**
 * Vrai quand l'élément peut s'afficher. Le contenu est visible par défaut : seul un élément
 * encore sous le bas de l'écran au premier affichage est masqué, puis il apparaît un peu avant
 * d'entrer à l'écran (une seule fois). Une capture de la page entière, un téléphone lent, un
 * navigateur sans IntersectionObserver ou des animations réduites montrent donc toujours le
 * contenu, jamais un grand bloc vide.
 */
export function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(true);

  // Avant que la page ne s'affiche : on ne masque que ce qui est sous le bas de l'écran.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    if (reduced || el.getBoundingClientRect().top <= window.innerHeight) return;
    setVisible(false);
  }, []);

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
      { rootMargin: AHEAD },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return [ref, visible] as const;
}
