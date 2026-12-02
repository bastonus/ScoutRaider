import {
  transcribeTengwar,
  type TengwarGlyphToken,
  type TengwarMode,
} from './tecendilEngine';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface GlyphGeometry {
  width: number;
  paths: string[];
  /** Center X for top tehtar */
  topCenterX: number;
  /** Top Y anchor for vowel/bar tehtar */
  topY: number;
  /** Bottom Y anchor for below tehtar */
  bottomY: number;
}

/**
 * Calligraphic vector geometry in a 32-unit tall body box:
 * - Ascender zone: y = -2 .. 10
 * - x-height (lúva bow): y = 10 .. 22
 * - Descender zone: y = 22 .. 34
 * - Tehtar above: y = 1 .. 8 (relative to topY)
 * - Tehtar below: y = 25 .. 33
 */
function buildTengwaGeometry(baseName: string): GlyphGeometry {
  const name = baseName.toLowerCase();

  // Helper for classic Tengwar stem + 1 or 2 lúvar (bows)
  // Left-stem (Tincotéma / Parmatéma): stem at x=4, bow extends to x=18 (single) or x=26 (double)
  // Right-stem (Calmatéma / Quessetéma): bow on left x=4..18 (or 2..24), stem at right x=18 or x=24
  const makeLeftStemBow = (
    stem: 'down' | 'up' | 'short' | 'ext',
    bows: 1 | 2,
    closed: boolean,
  ): GlyphGeometry => {
    const stemX = 4.5;
    const yTop = stem === 'up' || stem === 'ext' ? 3 : 10;
    const yBot = stem === 'down' || stem === 'ext' ? 32 : 22;
    const paths: string[] = [];

    // Vertical stem with slight calligraphic serif hook at top
    paths.push(`M${stemX - 1.4},${yTop + 0.6} L${stemX},${yTop} L${stemX},${yBot}`);

    if (bows === 1) {
      const bowRight = 17.5;
      if (closed) {
        paths.push(
          `M${stemX},12.5 C${stemX + 4},9.5 ${bowRight},9.5 ${bowRight},15.8 C${bowRight},22 ${stemX + 3},22.5 ${stemX},21.5`,
        );
      } else {
        paths.push(
          `M${stemX},12.5 C${stemX + 5},9.5 ${bowRight},10 ${bowRight},16.2 C${bowRight},19.8 ${bowRight - 2.2},21.8 ${bowRight - 4.2},22`,
        );
      }
      return {
        width: 21,
        paths,
        topCenterX: 11.5,
        topY: stem === 'up' || stem === 'ext' ? 5 : 7.5,
        bottomY: stem === 'down' || stem === 'ext' ? 27.5 : 24.5,
      };
    }

    // 2 bows
    const midX = 14.2;
    const rightX = 24.2;
    if (closed) {
      paths.push(
        `M${stemX},12.5 C${stemX + 3},9.5 ${midX},9.8 ${midX},15.8 C${midX},22 ${stemX + 2.5},22.4 ${stemX},21.5`,
      );
      paths.push(
        `M${midX},13 C${midX + 3},9.5 ${rightX},9.8 ${rightX},15.8 C${rightX},22 ${midX + 2.5},22.4 ${midX},21.5`,
      );
    } else {
      paths.push(
        `M${stemX},12.5 C${stemX + 3.5},9.5 ${midX},10 ${midX},16 C${midX},19.5 ${midX - 1.5},21.4 ${midX - 3},21.8`,
      );
      paths.push(
        `M${midX},13 C${midX + 3.5},9.5 ${rightX},10 ${rightX},16.2 C${rightX},19.8 ${rightX - 2},21.6 ${rightX - 4},22`,
      );
    }
    return {
      width: 27,
      paths,
      topCenterX: 15,
      topY: stem === 'up' || stem === 'ext' ? 5 : 7.5,
      bottomY: stem === 'down' || stem === 'ext' ? 27.5 : 24.5,
    };
  };

  const makeRightStemBow = (
    stem: 'down' | 'up' | 'short' | 'ext',
    bows: 1 | 2,
    closed: boolean,
  ): GlyphGeometry => {
    const width = bows === 1 ? 21 : 27;
    const stemX = width - 4.5;
    const yTop = stem === 'up' || stem === 'ext' ? 3 : 10;
    const yBot = stem === 'down' || stem === 'ext' ? 32 : 22;
    const paths: string[] = [];

    paths.push(`M${stemX - 1.2},${yTop + 0.5} L${stemX},${yTop} L${stemX},${yBot}`);

    if (bows === 1) {
      const bowLeft = 3.5;
      if (closed) {
        paths.push(
          `M${stemX},12.5 C${stemX - 4},9.5 ${bowLeft},9.5 ${bowLeft},15.8 C${bowLeft},22 ${stemX - 3},22.5 ${stemX},21.5`,
        );
      } else {
        paths.push(
          `M${stemX},12.5 C${stemX - 5},9.5 ${bowLeft},10 ${bowLeft},16.2 C${bowLeft},19.8 ${bowLeft + 2.2},21.8 ${bowLeft + 4.2},22`,
        );
      }
      return {
        width,
        paths,
        topCenterX: 10.5,
        topY: stem === 'up' || stem === 'ext' ? 5 : 7.5,
        bottomY: stem === 'down' || stem === 'ext' ? 27.5 : 24.5,
      };
    }

    const midX = stemX - 9.8;
    const leftX = 3;
    if (closed) {
      paths.push(
        `M${stemX},12.5 C${stemX - 3},9.5 ${midX},9.8 ${midX},15.8 C${midX},22 ${stemX - 2.5},22.4 ${stemX},21.5`,
      );
      paths.push(
        `M${midX},13 C${midX - 3},9.5 ${leftX},9.8 ${leftX},15.8 C${leftX},22 ${midX - 2.5},22.4 ${midX},21.5`,
      );
    } else {
      paths.push(
        `M${stemX},12.5 C${stemX - 3.5},9.5 ${midX},10 ${midX},16 C${midX},19.5 ${midX + 1.5},21.4 ${midX + 3},21.8`,
      );
      paths.push(
        `M${midX},13 C${midX - 3.5},9.5 ${leftX},10 ${leftX},16.2 C${leftX},19.8 ${leftX + 2},21.6 ${leftX + 4},22`,
      );
    }
    return {
      width,
      paths,
      topCenterX: 12.5,
      topY: stem === 'up' || stem === 'ext' ? 5 : 7.5,
      bottomY: stem === 'down' || stem === 'ext' ? 27.5 : 24.5,
    };
  };

  switch (name) {
    // Tincotéma (Col I - left stem, open bow)
    case 'tinco':
      return makeLeftStemBow('down', 1, false);
    case 'ando':
      return makeLeftStemBow('down', 2, false);
    case 'thuule':
      return makeLeftStemBow('up', 1, false);
    case 'anto':
      return makeLeftStemBow('up', 2, false);
    case 'oore':
      return makeLeftStemBow('short', 1, false);
    case 'nuumen':
      return makeLeftStemBow('short', 2, false);
    case 'extended-tinco':
      return makeLeftStemBow('ext', 1, false);
    case 'extended-ando':
      return makeLeftStemBow('ext', 2, false);

    // Parmatéma (Col II - left stem, closed bow)
    case 'parma':
      return makeLeftStemBow('down', 1, true);
    case 'umbar':
      return makeLeftStemBow('down', 2, true);
    case 'formen':
      return makeLeftStemBow('up', 1, true);
    case 'ampa':
      return makeLeftStemBow('up', 2, true);
    case 'vala':
      return makeLeftStemBow('short', 1, true);
    case 'malta':
      return makeLeftStemBow('short', 2, true);
    case 'malta-with-curl': {
      const g = makeLeftStemBow('short', 2, true);
      g.paths.push('M24.2,16.5 C26.5,18.5 25.5,22.5 22.5,22.5');
      return g;
    }
    case 'extended-parma':
      return makeLeftStemBow('ext', 1, true);
    case 'extended-umbar':
      return makeLeftStemBow('ext', 2, true);

    // Calmatéma (Col III - right stem, open bow)
    case 'calma':
      return makeRightStemBow('down', 1, false);
    case 'anga':
      return makeRightStemBow('down', 2, false);
    case 'harma':
      return makeRightStemBow('up', 1, false);
    case 'anca':
      return makeRightStemBow('up', 2, false);
    case 'anna':
      return makeRightStemBow('short', 1, false);
    case 'noldo':
      return makeRightStemBow('short', 2, false);
    case 'extended-calma':
      return makeRightStemBow('ext', 1, false);
    case 'extended-anga':
      return makeRightStemBow('ext', 2, false);

    // Quessetéma (Col IV - right stem, closed bow)
    case 'quesse':
      return makeRightStemBow('down', 1, true);
    case 'ungwe':
      return makeRightStemBow('down', 2, true);
    case 'hwesta':
      return makeRightStemBow('up', 1, true);
    case 'unque':
      return makeRightStemBow('up', 2, true);
    case 'vilya':
      return makeRightStemBow('short', 1, true);
    case 'nwalme':
      return makeRightStemBow('short', 2, true);
    case 'hwesta-sindarinwa': {
      const g = makeRightStemBow('up', 1, true);
      g.paths.push('M4.5,15 C1.5,16 1.5,21 5,22');
      return g;
    }
    case 'extended-quesse':
      return makeRightStemBow('ext', 1, true);
    case 'extended-ungwe':
      return makeRightStemBow('ext', 2, true);

    // Additional Tengwar
    case 'roomen':
      return {
        width: 19,
        paths: [
          'M4,11.5 C9.5,9 15.5,11.5 14.5,16.5 C13.5,21 7,22.5 5.5,26.5 C4.5,29.5 7,31.5 10.5,31',
          'M4.5,10.5 L4.5,21.5',
        ],
        topCenterX: 9.5,
        topY: 7.5,
        bottomY: 27,
      };
    case 'arda':
      return {
        width: 22,
        paths: [
          'M4,11.5 C8.5,9.5 12,11.5 12,15.5 C12,19 8.5,21 6,21.5',
          'M12,12 C16.5,9.5 19.5,12 18.5,16.5 C17.5,21 11,23 9,27 C8,29.5 10.5,31.5 14,31',
          'M4.5,10.5 L4.5,21.5',
        ],
        topCenterX: 11,
        topY: 7.5,
        bottomY: 27,
      };
    case 'lambe':
      return {
        width: 22,
        paths: [
          'M4,12.5 C8.5,9.5 18.5,9.5 18.5,16 C18.5,21 14,22.2 10.5,21.8',
          'M10.5,13 C7,16.5 6.5,23.5 9.5,29.5',
        ],
        topCenterX: 11.5,
        topY: 7.5,
        bottomY: 26,
      };
    case 'alda':
      return {
        width: 25,
        paths: [
          'M3.5,12.5 C8,9.5 14,10 14,15.5 C14,20 11,21.8 8.5,21.8',
          'M13.5,12.5 C17.5,9.5 22,10 22,15.8 C22,20.5 18,22 15,21.8',
          'M11.5,13.5 C8.5,18 8.5,24 11,29.5',
        ],
        topCenterX: 13,
        topY: 7.5,
        bottomY: 26,
      };
    case 'silme':
    case 'alt-silme':
      return {
        width: 17,
        paths: [
          'M13.5,4.5 C9.5,5.5 7,9.5 8.5,14 C10,18.5 12,21 8.5,22.2 C5,23 3.5,20 5,17',
        ],
        topCenterX: 9,
        topY: 4.5,
        bottomY: 25,
      };
    case 'silme-nuquerna':
    case 'alt-silme-nuquerna':
      return {
        width: 17,
        paths: [
          'M13,11.5 C10.5,10 6.5,11 5.5,15 C4.5,19 8.5,22.5 12,26 C13.5,28 11.5,31.5 8,30.5',
        ],
        topCenterX: 9,
        topY: 7.5,
        bottomY: 27,
      };
    case 'esse':
    case 'alt-esse':
      return {
        width: 21,
        paths: [
          'M16.5,4.5 C12.5,5.5 10,9.5 11.5,14 C13,18.5 14.5,21 11.5,22.2',
          'M11.5,12 C8,14 6.5,18.5 8,21.5 C6,22.5 3.5,20.5 4.5,17.5',
        ],
        topCenterX: 11,
        topY: 4.5,
        bottomY: 25,
      };
    case 'esse-nuquerna':
      return {
        width: 21,
        paths: [
          'M16,11.5 C13,10 8.5,11 7.5,15 C6.5,19 10.5,22.5 14,26 C15.5,28 13.5,31.5 10,30.5',
          'M11,13 C9.5,16.5 11,20 15,21',
        ],
        topCenterX: 11,
        topY: 7.5,
        bottomY: 27,
      };
    case 'hyarmen':
      return {
        width: 18,
        paths: [
          'M5,4 L5,22',
          'M5,13.5 C8.5,10.5 13,11.5 13.5,16 C14,19.5 12,22 14.5,22',
        ],
        topCenterX: 9.5,
        topY: 5,
        bottomY: 24.5,
      };
    case 'halla':
      return {
        width: 11,
        paths: ['M5.5,3.5 L5.5,22'],
        topCenterX: 5.5,
        topY: 5,
        bottomY: 24.5,
      };
    case 'yanta':
      return {
        width: 17,
        paths: [
          'M3.5,21.5 C5.5,15.5 9.5,11.5 13.5,11.5',
          'M8.5,15 C11,17.5 12.5,20 13.8,22',
        ],
        topCenterX: 8.5,
        topY: 7.5,
        bottomY: 24.5,
      };
    case 'uure':
      return {
        width: 17,
        paths: [
          'M8.5,11.2 C4.5,11.2 3.5,16.5 6.2,20.2 C8.5,23 13.5,21.5 13.5,16.5 C13.5,12.5 11,11.2 8.5,11.2 Z',
        ],
        topCenterX: 8.5,
        topY: 7.5,
        bottomY: 24.5,
      };
    case 'osse':
      return {
        width: 16,
        paths: [
          'M12.5,12.2 C9.5,10.2 4.5,11.5 4.5,16.5 C4.5,21 9.5,22.5 12.8,20.5',
        ],
        topCenterX: 8.5,
        topY: 7.5,
        bottomY: 24.5,
      };
    case 'telco':
    case 'short-carrier':
      return {
        width: 10,
        paths: ['M5,11.5 L5,21.8 M3.6,12.3 L5,11.5'],
        topCenterX: 5,
        topY: 7.5,
        bottomY: 24.5,
      };
    case 'aara':
      return {
        width: 11,
        paths: ['M5.5,11.5 L5.5,31.5 M4,12.3 L5.5,11.5'],
        topCenterX: 5.5,
        topY: 7.5,
        bottomY: 27.5,
      };
    case 'hook':
    case 'hook-looped-left':
    case 'lifted-hook':
      return {
        width: 11,
        paths: [
          name === 'hook-looped-left'
            ? 'M2,18 C5.5,18 8,21 6.5,24.5 C5,27 2,25.5 3.5,23'
            : 'M1.5,18.5 C5.5,18.5 8.5,21.5 6.5,25.5 C5,28 2,28 1,26',
        ],
        topCenterX: 5,
        topY: 7.5,
        bottomY: 25,
      };

    // English shorthands (extended anto / ampa / ando)
    case 'the-shorthand':
      return makeLeftStemBow('ext', 2, false);
    case 'of-shorthand':
      return makeLeftStemBow('ext', 2, true);
    case 'of-the-shorthand': {
      const g = makeLeftStemBow('ext', 2, true);
      g.paths.push('M4.5,26 L24.2,26');
      return g;
    }
    case 'and-shorthand': {
      const g = makeLeftStemBow('down', 2, false);
      g.paths.push('M8,6.5 L20,6.5');
      return g;
    }

    // Punctuation
    case 'pusta':
      return { width: 8, paths: [], topCenterX: 4, topY: 16, bottomY: 20 };
    case 'double-pusta':
      return { width: 9, paths: [], topCenterX: 4.5, topY: 14, bottomY: 22 };
    case 'colon':
      return { width: 10, paths: [], topCenterX: 5, topY: 12, bottomY: 22 };
    case 'dash':
      return { width: 14, paths: ['M2,16.5 L12,16.5'], topCenterX: 7, topY: 7.5, bottomY: 24.5 };

    // Numerals 0..9
    case 'zero':
      return { width: 15, paths: ['M7.5,10 C4,10 3.5,22 7.5,22 C11.5,22 11,10 7.5,10 Z'], topCenterX: 7.5, topY: 7, bottomY: 25 };
    case 'one':
      return { width: 13, paths: ['M4.5,13 L7.5,10 L7.5,22 M4.5,22 L10.5,22'], topCenterX: 7, topY: 7, bottomY: 25 };
    case 'two':
      return { width: 15, paths: ['M4,12.5 C5.5,9.5 11,9.5 11,13.5 C11,17.5 4,19 4,22 L11.5,22'], topCenterX: 7.5, topY: 7, bottomY: 25 };
    case 'three':
      return { width: 15, paths: ['M4,11.5 C6,9.5 11,10 10.5,13.5 C10,15.5 7,16 6,16 C8.5,16 11,17.5 10.5,20.5 C10,22.5 5.5,22.5 4,21'], topCenterX: 7.5, topY: 7, bottomY: 25 };
    case 'four':
      return { width: 15, paths: ['M10,10 L4,18 L12,18 M10,10 L10,22'], topCenterX: 8, topY: 7, bottomY: 25 };
    case 'five':
      return { width: 15, paths: ['M11,10.5 L5,10.5 L4.5,15.5 C7,14.5 11.5,15.5 11,19.5 C10.5,22.5 5.5,22.5 4,21'], topCenterX: 7.5, topY: 7, bottomY: 25 };
    case 'six':
      return { width: 15, paths: ['M10.5,10.5 C6.5,10 4,14 4.5,19 C5,22.5 11,22.5 11,18.5 C11,15.5 5.5,15.5 4.5,18'], topCenterX: 7.5, topY: 7, bottomY: 25 };
    case 'seven':
      return { width: 15, paths: ['M4,10.5 L11.5,10.5 L6,22'], topCenterX: 7.5, topY: 7, bottomY: 25 };
    case 'eight':
      return { width: 15, paths: ['M7.5,10 C5,10 4.5,14 7.5,15.5 C10.5,14 10,10 7.5,10 Z M7.5,15.5 C4,17 4.5,22 7.5,22 C10.5,22 11,17 7.5,15.5 Z'], topCenterX: 7.5, topY: 7, bottomY: 25 };
    case 'nine':
      return { width: 15, paths: ['M4.5,21.5 C8.5,22 11,18 10.5,13 C10,9.5 4,9.5 4,13.5 C4,16.5 9.5,16.5 10.5,14'], topCenterX: 7.5, topY: 7, bottomY: 25 };

    default:
      return { width: 14, paths: ['M7,11 L7,22'], topCenterX: 7, topY: 7.5, bottomY: 25 };
  }
}

function renderTehtaSvg(
  tehtaName: string,
  cx: number,
  topY: number,
  bottomY: number,
  color: string,
  isAccentRole = false,
): string {
  const roleAttr = isAccentRole ? ' data-annexe-role="accent"' : '';
  const dot = (x: number, y: number, r = 1.25) =>
    `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${color}"${roleAttr}/>`;
  const strokePath = (d: string, sw = 1.7) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${roleAttr}/>`;

  switch (tehtaName.toLowerCase()) {
    case 'triple-dot-above':
      return [
        dot(cx, topY - 3.6),
        dot(cx - 2.9, topY - 0.3),
        dot(cx + 2.9, topY - 0.3),
      ].join('');
    case 'reversed-triple-dot-above':
      return [
        dot(cx - 2.9, topY - 3.4),
        dot(cx + 2.9, topY - 3.4),
        dot(cx, topY - 0.1),
      ].join('');
    case 'dot-above':
      return dot(cx, topY - 1.5, 1.35);
    case 'double-dot-above':
      return dot(cx - 2.3, topY - 1.5, 1.25) + dot(cx + 2.3, topY - 1.5, 1.25);
    case 'acute':
      return strokePath(`M${cx - 1.6},${topY + 0.2} L${cx + 2.4},${topY - 4.2}`, 1.85);
    case 'double-acute':
      return (
        strokePath(`M${cx - 3.2},${topY + 0.2} L${cx + 0.5},${topY - 4.2}`, 1.7) +
        strokePath(`M${cx + 0.2},${topY + 0.2} L${cx + 3.8},${topY - 4.2}`, 1.7)
      );
    case 'grave':
      return strokePath(`M${cx + 1.6},${topY + 0.2} L${cx - 2.4},${topY - 4.2}`, 1.85);
    case 'right-curl':
      return strokePath(
        `M${cx - 1.8},${topY + 0.2} C${cx - 2.5},${topY - 4.5} ${cx + 3.2},${topY - 4.8} ${cx + 2.4},${topY - 1.2} C${cx + 1.9},${topY + 0.3} ${cx},${topY} ${cx - 0.4},${topY - 1.2}`,
        1.65,
      );
    case 'double-right-curl':
      return (
        strokePath(
          `M${cx - 3.5},${topY + 0.2} C${cx - 4},${topY - 4.2} ${cx + 0.2},${topY - 4.2} ${cx - 0.5},${topY - 1}`,
          1.55,
        ) +
        strokePath(
          `M${cx + 0.5},${topY + 0.2} C${cx},${topY - 4.2} ${cx + 4.5},${topY - 4.2} ${cx + 3.6},${topY - 1}`,
          1.55,
        )
      );
    case 'left-curl':
      return strokePath(
        `M${cx + 1.8},${topY + 0.2} C${cx + 2.5},${topY - 4.5} ${cx - 3.2},${topY - 4.8} ${cx - 2.4},${topY - 1.2} C${cx - 1.9},${topY + 0.3} ${cx},${topY} ${cx + 0.4},${topY - 1.2}`,
        1.65,
      );
    case 'double-left-curl':
      return (
        strokePath(
          `M${cx - 0.5},${topY + 0.2} C${cx},${topY - 4.2} ${cx - 4.5},${topY - 4.2} ${cx - 3.6},${topY - 1}`,
          1.55,
        ) +
        strokePath(
          `M${cx + 3.5},${topY + 0.2} C${cx + 4},${topY - 4.2} ${cx - 0.2},${topY - 4.2} ${cx + 0.5},${topY - 1}`,
          1.55,
        )
      );
    case 'breve':
      return strokePath(`M${cx - 3},${topY - 2.2} Q${cx},${topY + 0.8} ${cx + 3},${topY - 2.2}`, 1.6);
    case 'yanta-above':
      return strokePath(`M${cx - 3},${topY - 0.2} L${cx},${topY - 3.8} L${cx + 3},${topY - 0.2}`, 1.6);
    case 'bar-above':
    case 'over-bar':
      return strokePath(`M${cx - 5.5},${topY + 1.4} L${cx + 5.5},${topY + 1.4}`, 1.75);
    case 'tilde-above':
    case 'over-twist':
      return strokePath(
        `M${cx - 5.5},${topY + 1.5} C${cx - 2.5},${topY - 1.5} ${cx + 2.5},${topY + 4} ${cx + 5.5},${topY + 1.2}`,
        1.6,
      );
    case 'bar-below':
    case 'bar-inside':
      return strokePath(`M${cx - 5.2},${bottomY} L${cx + 5.2},${bottomY}`, 1.75);
    case 'dot-below':
      return dot(cx, bottomY + 1.2, 1.35);
    case 'double-dot-below':
      return dot(cx - 2.3, bottomY + 1.2, 1.25) + dot(cx + 2.3, bottomY + 1.2, 1.25);
    case 'triple-dot-below':
      return (
        dot(cx - 2.8, bottomY + 0.5, 1.15) +
        dot(cx + 2.8, bottomY + 0.5, 1.15) +
        dot(cx, bottomY + 3.4, 1.15)
      );
    case 'dot-inside':
      return dot(cx, 16, 1.35);
    case 'double-dot-inside':
      return dot(cx - 2.2, 16, 1.2) + dot(cx + 2.2, 16, 1.2);
    case 'right-curl-below':
      return strokePath(
        `M${cx - 1.8},${bottomY} C${cx - 2.2},${bottomY + 3.6} ${cx + 3},${bottomY + 3.6} ${cx + 2.2},${bottomY + 0.8}`,
        1.55,
      );
    case 'ring-below':
      return `<circle cx="${cx.toFixed(1)}" cy="${(bottomY + 1.6).toFixed(1)}" r="2" fill="none" stroke="${color}" stroke-width="1.4"${roleAttr}/>`;
    default:
      return '';
  }
}

export function renderSingleTengwaTokenSvgBody(
  token: { base: string; tehtar: string[] },
  color = 'currentColor',
  tehtaColor = color,
  accentTehtaRole = false,
): { width: number; body: string } {
  const geo = buildTengwaGeometry(token.base);
  const parts: string[] = [];

  if (token.base === 'pusta') {
    parts.push(`<circle cx="4" cy="16" r="1.5" fill="${color}"/>`);
  } else if (token.base === 'double-pusta') {
    parts.push(`<circle cx="4.5" cy="13.5" r="1.45" fill="${color}"/>`);
    parts.push(`<circle cx="4.5" cy="20" r="1.45" fill="${color}"/>`);
  } else if (token.base === 'colon') {
    parts.push(`<circle cx="5" cy="11.5" r="1.4" fill="${color}"/>`);
    parts.push(`<circle cx="5" cy="16.5" r="1.4" fill="${color}"/>`);
    parts.push(`<circle cx="5" cy="21.5" r="1.4" fill="${color}"/>`);
  } else {
    for (const d of geo.paths) {
      parts.push(
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }
  }

  // Stack bar-above / over-twist slightly closer to stem if combined with a vowel tehta
  const hasBarAbove = token.tehtar.some(
    (t) => t === 'bar-above' || t === 'over-bar' || t === 'tilde-above' || t === 'over-twist',
  );
  for (const tehta of token.tehtar) {
    const isConsonantTopMod =
      tehta === 'bar-above' ||
      tehta === 'over-bar' ||
      tehta === 'tilde-above' ||
      tehta === 'over-twist';
    const effTopY = !isConsonantTopMod && hasBarAbove ? geo.topY - 2.6 : geo.topY;
    parts.push(
      renderTehtaSvg(tehta, geo.topCenterX, effTopY, geo.bottomY, tehtaColor, accentTehtaRole),
    );
  }

  return { width: geo.width, body: parts.join('') };
}

export interface TengwarSvgOptions {
  mode?: TengwarMode;
  showLabels?: boolean;
  scale?: number;
  italicRing?: boolean;
  ariaLabel?: string;
}

export function renderTengwarSVG(
  text: string,
  options: TengwarSvgOptions = {},
): string {
  const mode = options.mode ?? 'french_general';
  const { tokens } = transcribeTengwar(text, mode);
  return renderTengwarTokensSVG(tokens, {
    ...options,
    ariaLabel: options.ariaLabel ?? `Tengwar (${mode})`,
  });
}

export function renderTengwarTokensSVG(
  tokens: TengwarGlyphToken[],
  options: TengwarSvgOptions = {},
): string {
  const showLabels = Boolean(options.showLabels);
  const scale = options.scale ?? 1.15;
  const italicRing = Boolean(options.italicRing);
  const ariaLabel = options.ariaLabel ?? 'Tengwar';

  if (tokens.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="36" viewBox="0 0 40 36"></svg>`;
  }

  const labelPad = showLabels ? 12 : 0;
  const lineH = 38 + labelPad;
  const maxLineWidth = 540;

  // Layout words with automatic wrapping so long passages never overflow containers
  interface LaidOutItem {
    x: number;
    y: number;
    width: number;
    token: TengwarGlyphToken;
    body: string;
  }

  // Group into words separated by space/newline tokens
  const lines: Array<{ items: LaidOutItem[]; width: number }> = [];
  let currentLineItems: LaidOutItem[] = [];
  let cursorX = italicRing ? 10 : 6;
  let lineIdx = 0;

  // Split tokens into atomic chunks (spaces, newlines, or whole word runs)
  const wordRuns: TengwarGlyphToken[][] = [];
  let buf: TengwarGlyphToken[] = [];
  for (const tok of tokens) {
    if (tok.kind === 'space' || tok.kind === 'newline') {
      if (buf.length > 0) {
        wordRuns.push(buf);
        buf = [];
      }
      wordRuns.push([tok]);
    } else {
      buf.push(tok);
    }
  }
  if (buf.length > 0) wordRuns.push(buf);

  for (const run of wordRuns) {
    if (run.length === 1 && run[0].kind === 'newline') {
      lines.push({ items: currentLineItems, width: cursorX + 8 });
      currentLineItems = [];
      cursorX = italicRing ? 10 : 6;
      lineIdx++;
      continue;
    }
    if (run.length === 1 && run[0].kind === 'space') {
      if (cursorX > (italicRing ? 10 : 6)) cursorX += 11;
      continue;
    }

    const renderedWord = run.map((tok) => ({
      tok,
      ...renderSingleTengwaTokenSvgBody(tok, 'currentColor', 'currentColor', false),
    }));
    const wordWidth = renderedWord.reduce(
      (acc, r, i) => acc + r.width + (i < renderedWord.length - 1 ? 1.5 : 0),
      0,
    );

    if (cursorX > 10 && cursorX + wordWidth > maxLineWidth) {
      lines.push({ items: currentLineItems, width: cursorX + 8 });
      currentLineItems = [];
      cursorX = italicRing ? 10 : 6;
      lineIdx++;
    }

    for (const r of renderedWord) {
      currentLineItems.push({
        x: cursorX,
        y: lineIdx * lineH + 3,
        width: r.width,
        token: r.tok,
        body: r.body,
      });
      cursorX += r.width + (r.tok.base === 'hook' ? 0 : 1.5);
    }
  }
  if (currentLineItems.length > 0 || lines.length === 0) {
    lines.push({ items: currentLineItems, width: cursorX + 8 });
  }

  const totalW = Math.max(48, Math.ceil(Math.max(...lines.map((l) => l.width))) + (italicRing ? 8 : 0));
  const totalH = Math.max(38, lines.length * lineH + 4);
  const svgW = Math.round(totalW * scale);
  const svgH = Math.round(totalH * scale);

  const elements: string[] = [];
  for (const line of lines) {
    for (const item of line.items) {
      const glyphTransform = italicRing
        ? `translate(${item.x.toFixed(1)}, ${item.y.toFixed(1)}) skewX(-11)`
        : `translate(${item.x.toFixed(1)}, ${item.y.toFixed(1)})`;
      elements.push(`<g transform="${glyphTransform}">${item.body}</g>`);
      if (showLabels && item.token.latin) {
        elements.push(
          `<text x="${(item.x + item.width / 2).toFixed(1)}" y="${(item.y + 41).toFixed(1)}" text-anchor="middle" font-size="7.5" font-family="ui-monospace, monospace" fill="currentColor" opacity="0.7">${escapeXml(item.token.latin)}</text>`,
        );
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${totalW} ${totalH}" class="inline-block align-middle" aria-label="${escapeXml(ariaLabel)}">${elements.join('')}</svg>`;
}

export interface TengwarAnnexeFigure {
  id: string;
  label: string;
  svg: string;
}

export function renderTengwarAnnexeFiguresSVG(opts: {
  mode?: TengwarMode;
  accentColor?: string;
  helpLevel?: 'all' | 'half';
  customLabels?: Record<string, string>;
} = {}): TengwarAnnexeFigure[] {
  const accent = opts.accentColor || '#c8102e';
  const isHalf = opts.helpLevel === 'half';
  const isQuenya = opts.mode === 'quenya';
  const isBeleriand = opts.mode === 'beleriand';
  const custom = opts.customLabels ?? {};

  const primaryTitle = custom.tw_table || 'Tableau des 4 Témar (consonnes principales)';
  const vowelsTitle = custom.tw_vowels || (isBeleriand ? 'Voyelles pleines (Beleriand)' : 'Tehtar vocaliques & porteurs');

  // 4 columns (Tincotéma, Parmatéma, Calmatéma, Quessetéma) x 6 rows
  const columns = ['Tincotéma', 'Parmatéma', 'Calmatéma', 'Quessetéma'];
  const rows: Array<{
    grade: string;
    cells: Array<{ base: string; label: string }>;
  }> = [
    {
      grade: 'Sourdes',
      cells: [
        { base: 'tinco', label: 't' },
        { base: 'parma', label: 'p' },
        { base: 'calma', label: isQuenya ? 'c/k' : 'ch' },
        { base: 'quesse', label: isQuenya ? 'qu' : 'c/k' },
      ],
    },
    {
      grade: 'Sonores',
      cells: [
        { base: 'ando', label: 'd' },
        { base: 'umbar', label: 'b' },
        { base: 'anga', label: isQuenya ? 'ng' : 'j' },
        { base: 'ungwe', label: 'g' },
      ],
    },
    {
      grade: 'Aspirées',
      cells: [
        { base: 'thuule', label: 'th' },
        { base: 'formen', label: 'f/ph' },
        { base: 'harma', label: isQuenya ? 'h' : 'sh/ch' },
        { base: 'hwesta', label: 'hw/ch' },
      ],
    },
    {
      grade: 'Spirantes',
      cells: [
        { base: 'anto', label: 'dh' },
        { base: 'ampa', label: 'v' },
        { base: 'anca', label: 'j/zh' },
        { base: 'unque', label: 'gh' },
      ],
    },
    {
      grade: 'Nasales',
      cells: [
        { base: 'nuumen', label: 'n' },
        { base: 'malta', label: 'm' },
        { base: 'noldo', label: 'ñ/ng' },
        { base: 'nwalme', label: 'gn/ng' },
      ],
    },
    {
      grade: 'Semi-voy.',
      cells: [
        { base: 'oore', label: 'r fin.' },
        { base: 'vala', label: 'w/v' },
        { base: 'anna', label: 'y' },
        { base: 'vilya', label: 'w' },
      ],
    },
  ];

  const colW = 68;
  const rowH = 38;
  const leftPad = 68;
  const topPad = 42;
  const tableW = leftPad + columns.length * colW + 10;
  const tableH = topPad + rows.length * rowH + 12;

  const tableSvgParts: string[] = [
    `<text x="${tableW / 2}" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" data-annexe-role="text" data-annexe-key="tw_table">${escapeXml(primaryTitle)}</text>`,
  ];
  columns.forEach((col, cIdx) => {
    const cx = leftPad + cIdx * colW + colW / 2;
    tableSvgParts.push(
      `<text x="${cx}" y="33" text-anchor="middle" font-size="9.5" font-weight="700" fill="${accent}" data-annexe-role="accent">${escapeXml(col)}</text>`,
    );
  });
  rows.forEach((row, rIdx) => {
    const ry = topPad + rIdx * rowH;
    tableSvgParts.push(
      `<line x1="6" y1="${ry}" x2="${tableW - 6}" y2="${ry}" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/>`,
    );
    tableSvgParts.push(
      `<text x="8" y="${ry + 22}" font-size="9" font-weight="600" fill="currentColor" opacity="0.7">${escapeXml(row.grade)}</text>`,
    );
    row.cells.forEach((cell, cIdx) => {
      const cx = leftPad + cIdx * colW + 8;
      const g = renderSingleTengwaTokenSvgBody({ base: cell.base, tehtar: [] }, 'currentColor');
      tableSvgParts.push(
        `<g transform="translate(${cx}, ${ry + 3}) scale(0.88)">${g.body}</g>`,
      );
      tableSvgParts.push(
        `<text x="${cx + 28}" y="${ry + 23}" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor">${escapeXml(cell.label)}</text>`,
      );
    });
  });

  const figures: TengwarAnnexeFigure[] = [
    {
      id: 'tw_table',
      label: primaryTitle,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${tableW}" height="${tableH}" viewBox="0 0 ${tableW} ${tableH}">${tableSvgParts.join('')}</svg>`,
    },
  ];

  // Figure 2: Vowels (Tehtar or Beleriand full letters)
  const vowelItems: Array<{ base: string; tehtar: string[]; label: string }> = isBeleriand
    ? [
        { base: 'osse', tehtar: [], label: 'a' },
        { base: 'yanta', tehtar: [], label: 'e' },
        { base: 'telco', tehtar: [], label: 'i' },
        { base: 'anna', tehtar: [], label: 'o' },
        { base: 'uure', tehtar: [], label: 'u' },
        { base: 'silme-nuquerna', tehtar: [], label: 'y' },
      ]
    : [
        { base: 'telco', tehtar: ['triple-dot-above'], label: 'a' },
        { base: 'telco', tehtar: ['acute'], label: 'e' },
        { base: 'telco', tehtar: ['dot-above'], label: 'i' },
        { base: 'telco', tehtar: ['right-curl'], label: 'o' },
        { base: 'telco', tehtar: ['left-curl'], label: 'u' },
        { base: 'telco', tehtar: ['double-dot-above'], label: 'y' },
        { base: 'aara', tehtar: ['acute'], label: 'long' },
        { base: 'tinco', tehtar: ['bar-above'], label: 'n+C' },
      ];

  const vCellW = 46;
  const vW = Math.max(240, vowelItems.length * vCellW + 16);
  const vH = 82;
  const vParts: string[] = [
    `<text x="${vW / 2}" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" data-annexe-role="text" data-annexe-key="tw_vowels">${escapeXml(vowelsTitle)}</text>`,
  ];
  vowelItems.forEach((v, idx) => {
    const x = 14 + idx * vCellW;
    const g = renderSingleTengwaTokenSvgBody(v, 'currentColor', accent, true);
    vParts.push(`<g transform="translate(${x + 8}, 24) scale(1.05)">${g.body}</g>`);
    vParts.push(
      `<text x="${x + 15}" y="73" text-anchor="middle" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor">${escapeXml(v.label)}</text>`,
    );
  });

  figures.push({
    id: 'tw_vowels',
    label: vowelsTitle,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${vW}" height="${vH}" viewBox="0 0 ${vW} ${vH}">${vParts.join('')}</svg>`,
  });

  // Figure 3 (only in full mode): Additional Tengwar
  if (!isHalf) {
    const extraTitle = custom.tw_extra || 'Lettres supplémentaires (rómen, lambe, silme, hyarmen…)';
    const extraItems = [
      { base: 'roomen', label: 'r' },
      { base: 'arda', label: 'rh' },
      { base: 'lambe', label: 'l' },
      { base: 'alda', label: 'lh' },
      { base: 'silme', label: 's' },
      { base: 'esse', label: 'ss/z' },
      { base: 'hyarmen', label: 'h' },
      { base: 'yanta', label: 'y/e' },
      { base: 'uure', label: 'u/w' },
    ];
    const eCellW = 44;
    const eW = extraItems.length * eCellW + 16;
    const eH = 82;
    const eParts: string[] = [
      `<text x="${eW / 2}" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" data-annexe-role="text" data-annexe-key="tw_extra">${escapeXml(extraTitle)}</text>`,
    ];
    extraItems.forEach((item, idx) => {
      const x = 14 + idx * eCellW;
      const g = renderSingleTengwaTokenSvgBody({ base: item.base, tehtar: [] }, 'currentColor');
      eParts.push(`<g transform="translate(${x + 4}, 24) scale(1.0)">${g.body}</g>`);
      eParts.push(
        `<text x="${x + 16}" y="73" text-anchor="middle" font-size="10" font-weight="700" font-family="ui-monospace, monospace" fill="currentColor">${escapeXml(item.label)}</text>`,
      );
    });
    figures.push({
      id: 'tw_extra',
      label: extraTitle,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${eW}" height="${eH}" viewBox="0 0 ${eW} ${eH}">${eParts.join('')}</svg>`,
    });
  }

  return figures;
}
