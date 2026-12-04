/**
 * blockOrdering.ts — ordre unifié entre les blocs générés par la carte et les
 * blocs libres (markdown, codes, annexes…).
 *
 * Les étapes issues de l'itinéraire restent la référence : un bloc libre porte
 * un `anchorSegmentIdx` qui indique après quel tronçon il doit apparaître.
 * Ainsi, quand la carte est recalculée, les blocs libres ne sont jamais écrasés
 * et retrouvent automatiquement leur place autour des nouvelles étapes.
 */

export interface GeneratedBlockAnchor {
    id: string;
    /** Tronçons couverts par l'étape générée (ordre croissant). */
    segmentIndices?: number[];
}

export type AnchoredBlockLike = {
    id: string;
    anchorSegmentIdx?: number | null;
};

export type OrderedBlockEntry<TBlock extends AnchoredBlockLike, TGenerated extends GeneratedBlockAnchor> =
    | { kind: 'free'; block: TBlock; index: number }
    | { kind: 'generated'; generated: TGenerated; index: number };

/**
 * - `undefined` / `null` : à la fin, après toutes les étapes carte (comportement
 *   historique des documents existants).
 * - `-1` : avant la première étape carte.
 * - `n >= 0` : juste après l'étape carte qui couvre le tronçon `n`.
 */
export function resolveAnchorSlot(
    anchorSegmentIdx: number | null | undefined,
    generated: GeneratedBlockAnchor[],
): number {
    // 0 = avant tout, n + 1 = après l'étape n, tableau.length + 1 = fin.
    if (anchorSegmentIdx === -1) return 0;
    if (anchorSegmentIdx === null || anchorSegmentIdx === undefined) return generated.length + 1;

    const exact = generated.findIndex((item) =>
        (item.segmentIndices ?? []).includes(anchorSegmentIdx),
    );
    if (exact >= 0) return exact + 1;

    // Le découpage / fusion des étapes a pu déplacer les indices : on rattache
    // le bloc à la dernière étape située avant le tronçon mémorisé.
    let fallback = -1;
    for (let i = 0; i < generated.length; i += 1) {
        const segments = generated[i].segmentIndices ?? [];
        if (segments.some((segment) => segment <= anchorSegmentIdx)) {
            fallback = i;
        }
    }
    if (fallback >= 0) return fallback + 1;

    // Aucune étape avant ce tronçon : le bloc passe avant la première étape.
    return 0;
}

/** Dernier tronçon couvert par une étape générée. */
export function lastSegmentOf(generated: GeneratedBlockAnchor): number | null {
    const segments = generated.segmentIndices ?? [];
    if (segments.length === 0) return null;
    return segments[segments.length - 1];
}

/** Ancre pour insérer juste avant une étape générée. */
export function anchorBeforeGenerated(
    generated: GeneratedBlockAnchor[],
    generatedIndex: number,
): number {
    if (generatedIndex <= 0) return -1;
    return lastSegmentOf(generated[generatedIndex - 1]) ?? -1;
}

/** Ancre pour insérer juste après une étape générée. */
export function anchorAfterGenerated(generated: GeneratedBlockAnchor): number | null {
    return lastSegmentOf(generated);
}

/**
 * Produit l'ordre d'affichage complet : blocs libres et étapes générées
 * intercalés selon les ancres. L'ordre relatif des blocs libres d'un même
 * groupe est conservé.
 */
export function orderBlocksByAnchor<
    TBlock extends AnchoredBlockLike,
    TGenerated extends GeneratedBlockAnchor,
>(
    blocks: TBlock[],
    generated: TGenerated[],
): OrderedBlockEntry<TBlock, TGenerated>[] {
    const groups: TBlock[][] = Array.from(
        { length: generated.length + 2 },
        () => [] as TBlock[],
    );

    blocks.forEach((block, index) => {
        const slot = resolveAnchorSlot(block.anchorSegmentIdx, generated);
        groups[slot].push(block);
    });

    const ordered: OrderedBlockEntry<TBlock, TGenerated>[] = [];
    let displayIndex = 0;

    const pushFree = (group: TBlock[]) => {
        for (const block of group) {
            ordered.push({ kind: 'free', block, index: displayIndex++ });
        }
    };

    pushFree(groups[0]);
    generated.forEach((item, generatedIndex) => {
        ordered.push({ kind: 'generated', generated: item, index: displayIndex++ });
        pushFree(groups[generatedIndex + 1]);
    });
    pushFree(groups[generated.length + 1]);

    return ordered;
}

/**
 * Construit l'index d'affichage (clé → position) pour les tests / helpers.
 */
export function buildDisplayIndex<TBlock extends AnchoredBlockLike, TGenerated extends GeneratedBlockAnchor>(
    entries: OrderedBlockEntry<TBlock, TGenerated>[],
): Map<string, number> {
    const map = new Map<string, number>();
    for (const entry of entries) {
        if (entry.kind === 'free') {
            map.set(`free:${entry.block.id}`, entry.index);
        } else {
            map.set(`generated:${entry.generated.id}`, entry.index);
        }
    }
    return map;
}
