/**
 * Construit le lien canonique d'un document.
 *
 * Le même identifiant (UUID du projet) est utilisé partout : ouverture du
 * fichier, lien de partage et lien copié depuis la modale de partage.
 */
export function getDocumentUrl(identifier: string): string {
    if (!identifier) return '';

    const fallback = 'https://scoutraider.silverhorse.fr/';
    if (
        typeof window === 'undefined' ||
        !window.location.origin ||
        window.location.origin.startsWith('file:')
    ) {
        return `${fallback}#/d/${encodeURIComponent(identifier)}`;
    }

    const path = window.location.pathname || '/';
    return `${window.location.origin}${path}#/d/${encodeURIComponent(identifier)}`;
}
