import { useEffect } from 'react';

/**
 * useVisualViewport — maintient des variables CSS à jour avec la partie réellement
 * visible de la page sur mobile.
 *
 * Les barres de navigation (URL en haut ou en bas), la barre d'outils du
 * navigateur et le clavier virtuel réduisent la zone visible sans forcément
 * redimensionner le viewport de mise en page. Les éléments `fixed` (boutons
 * flottants, feuilles remontantes…) peuvent alors se retrouver masqués sous
 * l'interface du navigateur.
 *
 * Variables exposées sur <html> :
 * - `--sr-vvh`      : hauteur réellement visible (px)
 * - `--sr-vv-top`   : décalage du haut de la zone visible (px)
 * - `--sr-vv-bottom`: espace masqué en bas (barre navigateur / clavier) (px)
 * - `--sr-vv-left`  : décalage horizontal (zoom / vue visuelle) (px)
 */
export function useVisualViewport() {
    useEffect(() => {
        if (typeof window === 'undefined') return;

        const root = document.documentElement;
        let frame = 0;

        const apply = () => {
            frame = 0;
            const vv = window.visualViewport;
            const height = vv && vv.height > 0 ? vv.height : window.innerHeight;
            const offsetTop = vv ? Math.max(0, vv.offsetTop) : 0;
            const offsetLeft = vv ? Math.max(0, vv.offsetLeft) : 0;
            // Espace entre le bas de la zone visible et le bas du viewport de
            // mise en page : barre d'URL basse, clavier virtuel, zoom…
            const bottomInset = Math.max(0, window.innerHeight - height - offsetTop);

            root.style.setProperty('--sr-vvh', `${Math.round(height)}px`);
            root.style.setProperty('--sr-vv-top', `${Math.round(offsetTop)}px`);
            root.style.setProperty('--sr-vv-bottom', `${Math.round(bottomInset)}px`);
            root.style.setProperty('--sr-vv-left', `${Math.round(offsetLeft)}px`);
        };

        const schedule = () => {
            if (frame) return;
            frame = window.requestAnimationFrame(apply);
        };

        apply();
        window.addEventListener('resize', schedule, { passive: true });
        window.addEventListener('orientationchange', schedule, { passive: true });

        const vv = window.visualViewport;
        vv?.addEventListener('resize', schedule, { passive: true });
        vv?.addEventListener('scroll', schedule, { passive: true });

        return () => {
            if (frame) window.cancelAnimationFrame(frame);
            window.removeEventListener('resize', schedule);
            window.removeEventListener('orientationchange', schedule);
            vv?.removeEventListener('resize', schedule);
            vv?.removeEventListener('scroll', schedule);
        };
    }, []);
}
