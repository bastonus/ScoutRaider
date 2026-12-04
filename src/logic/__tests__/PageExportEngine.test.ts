// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { DEFAULT_CARNET_PAGE_LAYOUT } from '../carnetTypes';
import {
  applyWidowOrphanProtection,
  clearPageModeDomMutations,
  computeLivePagePagination,
  getLivePageCount,
  getPageDimensions,
  resolveHeaderFooterTokens,
  sanitizeClonedNode,
} from '../PageExportEngine';

describe('PageExportEngine — zone de contenu', () => {
  it('calcule une seule zone de contenu (page moins marges) pour toutes les pages', () => {
    const dims = getPageDimensions({
      ...DEFAULT_CARNET_PAGE_LAYOUT,
      format: 'A4',
      orientation: 'portrait',
      marginsMm: { top: 16, right: 16, bottom: 16, left: 20 },
    });

    expect(dims.marginLeftPx).toBeCloseTo(20 * (96 / 25.4), 5);
    expect(dims.marginRightPx).toBeCloseTo(16 * (96 / 25.4), 5);
    expect(dims.contentWidthPx).toBeCloseTo(dims.widthPx - dims.marginLeftPx - dims.marginRightPx, 5);
    expect(dims.contentHeightPx).toBeCloseTo(dims.heightPx - dims.marginTopPx - dims.marginBottomPx, 5);
  });

  it('résout les jetons d’en-tête/pied de page', () => {
    expect(
      resolveHeaderFooterTokens('{{title}} · {{page}}/{{pages}}', {
        title: 'Carnet',
        page: 2,
        pages: 5,
      }),
    ).toBe('Carnet · 2/5');
  });
});

describe('PageExportEngine — pagination live', () => {
  it('utilise la page live la plus haute, y compris les fragments', () => {
    const root = document.createElement('div');

    const first = document.createElement('div');
    first.setAttribute('data-block-id', 'b1');
    first.setAttribute('data-sr-live-page', '0');
    root.appendChild(first);

    const split = document.createElement('div');
    split.setAttribute('data-block-id', 'b2');
    split.setAttribute('data-sr-live-page', '1');
    split.setAttribute('data-sr-split-pages', '1,2,3');
    root.appendChild(split);

    expect(getLivePageCount(root, DEFAULT_CARNET_PAGE_LAYOUT)).toBe(4);
  });

  it('agrandit la carte avec la place restante en bas de page', () => {
    const root = document.createElement('div');
    const item = document.createElement('div');
    item.setAttribute('data-block-id', 'map-page-fill');
    root.appendChild(item);

    const map = document.createElement('div');
    map.setAttribute('data-map-chunk', '1');
    map.setAttribute('data-map-natural-height', '200');
    item.appendChild(map);

    const rect = (top: number, bottom: number, width = 700) => () =>
      ({
        top, bottom, height: bottom - top, width, left: 0, right: width, x: 0, y: top, toJSON() {},
      }) as DOMRect;
    root.getBoundingClientRect = rect(0, 300);
    item.getBoundingClientRect = rect(0, 300);
    map.getBoundingClientRect = rect(0, 200);

    const dims = getPageDimensions(DEFAULT_CARNET_PAGE_LAYOUT);
    computeLivePagePagination(root, DEFAULT_CARNET_PAGE_LAYOUT);

    expect(map.getAttribute('data-map-fill')).toBe('true');
    const fill = Number.parseFloat(map.style.getPropertyValue('--sr-map-fill-height'));
    expect(fill).toBeGreaterThan(200);
    expect(fill).toBeLessThanOrEqual(dims.heightPx - dims.marginBottomPx);
  });

  it('ne relance pas le remplissage en boucle après avoir agrandi la carte', () => {
    const root = document.createElement('div');
    const item = document.createElement('div');
    item.setAttribute('data-block-id', 'map-page-fill-stable');
    root.appendChild(item);

    const map = document.createElement('div');
    map.setAttribute('data-map-chunk', '1');
    map.setAttribute('data-map-natural-height', '200');
    item.appendChild(map);

    const rect = (top: number, bottom: number, width = 700) => () =>
      ({
        top, bottom, height: bottom - top, width, left: 0, right: width, x: 0, y: top, toJSON() {},
      }) as DOMRect;
    root.getBoundingClientRect = rect(0, 300);
    item.getBoundingClientRect = rect(0, 300);
    map.getBoundingClientRect = rect(0, 200);

    computeLivePagePagination(root, DEFAULT_CARNET_PAGE_LAYOUT);
    const firstTarget = map.getAttribute('data-map-fill-target');
    const fill = Number.parseFloat(map.style.getPropertyValue('--sr-map-fill-height'));
    expect(firstTarget).toBeTruthy();

    // Simule le rendu après agrandissement : le second calcul ne doit rien
    // changer, sinon la carte clignote en boucle.
    item.getBoundingClientRect = rect(0, 100 + fill);
    map.getBoundingClientRect = rect(0, fill);
    computeLivePagePagination(root, DEFAULT_CARNET_PAGE_LAYOUT);

    expect(map.getAttribute('data-map-fill-target')).toBe(firstTarget);
    expect(map.getAttribute('data-map-fill')).toBe('true');
  });

  it('protège les veuves en ramenant la dernière ligne avec la précédente', () => {
    expect(applyWidowOrphanProtection([5, 1])).toEqual([6]);
    expect(applyWidowOrphanProtection([4, 4, 1])).toEqual([4, 5]);
    expect(applyWidowOrphanProtection([3, 3])).toEqual([3, 3]);
  });

  it('découpe aussi la pastille de code active (éditeur WYSIWYG) au lieu de la fusionner', () => {
    const root = document.createElement('div');
    const block = document.createElement('div');
    block.setAttribute('data-block-id', 'b-active');
    root.appendChild(block);

    const pill = document.createElement('span');
    pill.className = 'sr-wysiwyg-cipher-pill is-active';
    const output = document.createElement('span');
    output.className = 'sr-cipher-pill-output';
    const inner = document.createElement('span');
    inner.className = 'font-ui-clean';
    for (let i = 0; i < 80; i += 1) {
      const token = document.createElement('span');
      token.setAttribute('data-sr-page-subitem', 'true');
      token.textContent = '− ';
      token.getBoundingClientRect = () =>
        ({
          top: i * 20,
          bottom: i * 20 + 20,
          height: 20,
          width: 700,
          left: 0,
          right: 700,
          x: 0,
          y: i * 20,
          toJSON() {},
        }) as DOMRect;
      inner.appendChild(token);
    }
    output.appendChild(inner);
    pill.appendChild(output);
    block.appendChild(pill);

    const rect = (height: number) => () =>
      ({
        top: 0,
        bottom: height,
        height,
        width: 800,
        left: 0,
        right: 800,
        x: 0,
        y: 0,
        toJSON() {},
      }) as DOMRect;
    root.getBoundingClientRect = rect(5000);
    block.getBoundingClientRect = rect(5000);
    pill.getBoundingClientRect = rect(5000);
    output.getBoundingClientRect = rect(5000);
    inner.getBoundingClientRect = rect(5000);

    const originalGetRect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function getCipherLineRect(this: Element) {
      if (this instanceof HTMLElement && this.classList.contains('sr-cipher-line')) {
        const lines = Array.from(block.querySelectorAll('.sr-cipher-line'));
        const idx = Math.max(0, lines.indexOf(this));
        const top = idx * 20;
        return {
          top,
          bottom: top + 20,
          height: 20,
          width: 700,
          left: 0,
          right: 700,
          x: 0,
          y: top,
          toJSON() {},
        } as DOMRect;
      }
      return originalGetRect.call(this);
    };

    try {
      computeLivePagePagination(root, DEFAULT_CARNET_PAGE_LAYOUT);
    } finally {
      Element.prototype.getBoundingClientRect = originalGetRect;
    }

    expect(output.getAttribute('data-sr-cipher-lines')).toBe('true');
    expect(block.querySelectorAll('.sr-cipher-line').length).toBeGreaterThan(1);
    expect(block.getAttribute('data-sr-split-pages')).toBeTruthy();
    expect(block.querySelectorAll('[data-sr-sub-page]').length).toBeGreaterThan(1);
  });
});

describe('PageExportEngine — nettoyage export inerte', () => {
  function buildSource(): HTMLElement {
    const source = document.createElement('div');
    source.innerHTML = `
      <div data-block-id="b1" data-sr-selected="true" style="background: rgb(1, 2, 3); outline: 1px solid red;">
        <div class="block-gutter"><button>+</button><button>grip</button></div>
        <div class="carnet-stage-block">A</div>
        <div class="leaflet-control-zoom">zoom</div>
        <div class="leaflet-control-scale">scale</div>
        <div class="leaflet-control-attribution">attribution</div>
        <div data-sr-page-pushed="true" style="--sr-page-push: 123px;">bloc poussé</div>
        <div data-sr-sub-pushed="true" style="--sr-page-push: 45px;">ligne poussée</div>
        <div data-no-export="true">chrome</div>
      </div>
    `;
    return source;
  }

  it('supprime l’interface d’édition et neutralise les interactions', () => {
    const source = buildSource();
    const clone = source.cloneNode(true) as HTMLElement;
    sanitizeClonedNode(clone, source);

    const block = clone.querySelector<HTMLElement>('[data-block-id]')!;
    expect(block.getAttribute('data-sr-selected')).toBeNull();
    expect(block.style.background).toBe('transparent');
    expect(block.style.outline).toBe('none');
    expect(block.style.pointerEvents).toBe('none');

    expect(clone.querySelector('.block-gutter')!.children.length).toBe(0);
    expect(clone.querySelector('.carnet-stage-block')).toBeNull();
    expect(clone.querySelector('.leaflet-control-zoom')).toBeNull();
    const chrome = clone.querySelector<HTMLElement>('[data-no-export="true"]')!;
    expect(chrome).not.toBeNull();
    expect(chrome.style.visibility).toBe('hidden');
    expect(chrome.style.pointerEvents).toBe('none');
  });

  it('conserve l’échelle graphique et l’attribution cartographiques', () => {
    const source = buildSource();
    const clone = source.cloneNode(true) as HTMLElement;
    sanitizeClonedNode(clone, source);

    expect(clone.querySelector('.leaflet-control-scale')).not.toBeNull();
    expect(clone.querySelector('.leaflet-control-attribution')).not.toBeNull();
  });

  it('conserve les décalages de pagination live pour une parité pixel exacte', () => {
    const source = buildSource();
    const clone = source.cloneNode(true) as HTMLElement;
    sanitizeClonedNode(clone, source);

    const pushed = clone.querySelector<HTMLElement>('[data-sr-page-pushed="true"]')!;
    expect(pushed).not.toBeNull();
    expect(pushed.style.getPropertyValue('--sr-page-push')).toBe('123px');

    const line = clone.querySelector<HTMLElement>('[data-sr-sub-pushed="true"]')!;
    expect(line).not.toBeNull();
    expect(line.style.getPropertyValue('--sr-page-push')).toBe('45px');
  });
});

describe('PageExportEngine — retour au mode sans pages', () => {
  it('retire les wrappers de lignes et les décalages de pagination', () => {
    const root = document.createElement('div');

    const cipher = document.createElement('span');
    cipher.setAttribute('data-sr-cipher-lines', 'true');
    cipher.innerHTML =
      '<span class="sr-cipher-line" data-sr-sub-page="1"><span class="sr-cipher-token-group">− − − / </span></span>';

    const pre = document.createElement('pre');
    pre.innerHTML =
      '<code><span class="sr-code-line" data-sr-code-line="true">ligne 1</span><span class="sr-code-line" data-sr-code-line="true">ligne 2</span></code>';

    const pushed = document.createElement('div');
    pushed.setAttribute('data-sr-page-pushed', 'true');
    pushed.style.setProperty('--sr-page-push', '123px');

    root.append(cipher, pre, pushed);
    clearPageModeDomMutations(root);

    expect(root.querySelector('.sr-cipher-line')).toBeNull();
    expect(root.querySelector('.sr-cipher-token-group')).toBeNull();
    expect(cipher.getAttribute('data-sr-cipher-lines')).toBeNull();
    expect(cipher.textContent).toBe('− − − / ');
    expect(pre.querySelector('code')!.textContent).toBe('ligne 1\nligne 2');
    expect(pushed.hasAttribute('data-sr-page-pushed')).toBe(false);
    expect(pushed.style.getPropertyValue('--sr-page-push')).toBe('');
  });
});
