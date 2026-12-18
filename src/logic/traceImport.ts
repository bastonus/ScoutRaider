import loaderGpxModule from '../modules/loader_gpx';
import loaderGeojsonModule from '../modules/loader_geojson';
import type { ParsedTrack, TrackWaypoint } from '../modules/routing_types';

export type TraceFileFormat = 'gpx' | 'geojson' | 'kml';

export interface ImportableTrace {
  name: string;
  /** GeoJSON order: [lon, lat]. */
  coordinates: [number, number][];
  elevationGainMeters: number;
  elevationLossMeters: number;
  waypoints: TrackWaypoint[];
  format: TraceFileFormat;
}

export class TraceImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TraceImportError';
  }
}

export function formatTraceFormatLabel(format: TraceFileFormat): string {
  if (format === 'gpx') return 'GPX';
  if (format === 'kml') return 'KML';
  return 'GeoJSON';
}

function normalizeCoordinates(coords: unknown): [number, number][] {
  if (!Array.isArray(coords)) return [];
  const out: [number, number][] = [];
  for (const raw of coords) {
    if (!Array.isArray(raw) || raw.length < 2) continue;
    const lon = Number(raw[0]);
    const lat = Number(raw[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) continue;
    const prev = out[out.length - 1];
    if (prev && Math.abs(prev[0] - lon) < 1e-12 && Math.abs(prev[1] - lat) < 1e-12) continue;
    out.push([lon, lat]);
  }
  return out;
}

function toImportableTracks(
  rawTracks: ParsedTrack[],
  format: TraceFileFormat,
  fallbackName: string,
): ImportableTrace[] {
  const out: ImportableTrace[] = [];
  rawTracks.forEach((track, index) => {
    const coordinates = normalizeCoordinates(track?.coordinates);
    if (coordinates.length < 2) return;
    const rawName = typeof track?.name === 'string' ? track.name.trim() : '';
    const name = rawName || fallbackName || `Trace ${index + 1}`;
    out.push({
      name,
      coordinates,
      elevationGainMeters: Number.isFinite(track?.elevationGainMeters)
        ? Math.round(track.elevationGainMeters)
        : 0,
      elevationLossMeters: Number.isFinite(track?.elevationLossMeters)
        ? Math.round(track.elevationLossMeters)
        : 0,
      waypoints: Array.isArray(track?.waypoints) ? track.waypoints : [],
      format,
    });
  });
  return out;
}

function hasXmlParserError(doc: XMLDocument): boolean {
  if (doc.getElementsByTagName('parsererror').length > 0) return true;
  const rootName = doc.documentElement?.nodeName?.toLowerCase() || '';
  return rootName.includes('parsererror');
}

function elementsByLocalName(root: Document | Element, localName: string): Element[] {
  const direct = Array.from(root.getElementsByTagName(localName));
  if (direct.length > 0) return direct;
  if (typeof root.getElementsByTagNameNS === 'function') {
    return Array.from(root.getElementsByTagNameNS('*', localName));
  }
  return [];
}

function firstElementByLocalName(root: Document | Element, localName: string): Element | null {
  return elementsByLocalName(root, localName)[0] || null;
}

function parseKmlCoordinates(text: string): {
  coordinates: [number, number][];
  gain: number;
  loss: number;
} {
  const coordinates: [number, number][] = [];
  let gain = 0;
  let loss = 0;
  let prevAlt: number | null = null;

  for (const token of text.trim().split(/\s+/)) {
    if (!token) continue;
    const parts = token.split(',');
    if (parts.length < 2) continue;
    const lon = Number(parts[0]);
    const lat = Number(parts[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) continue;

    const prev = coordinates[coordinates.length - 1];
    if (prev && Math.abs(prev[0] - lon) < 1e-12 && Math.abs(prev[1] - lat) < 1e-12) continue;
    coordinates.push([lon, lat]);

    const alt = parts.length > 2 && parts[2] !== '' ? Number(parts[2]) : undefined;
    if (alt !== undefined && Number.isFinite(alt)) {
      if (prevAlt !== null) {
        const diff = alt - prevAlt;
        if (diff > 0) gain += diff;
        else loss += Math.abs(diff);
      }
      prevAlt = alt;
    } else {
      prevAlt = null;
    }
  }

  return { coordinates, gain: Math.round(gain), loss: Math.round(loss) };
}

function parseKml(content: string, fallbackName: string): ImportableTrace[] {
  const doc = new DOMParser().parseFromString(content, 'application/xml');
  if (hasXmlParserError(doc)) {
    throw new TraceImportError('Fichier KML invalide : XML illisible.');
  }

  const placemarks = elementsByLocalName(doc, 'Placemark');
  const tracks: ImportableTrace[] = [];
  const waypoints: TrackWaypoint[] = [];

  for (const placemark of placemarks) {
    const placemarkName =
      firstElementByLocalName(placemark, 'name')?.textContent?.trim() || '';
    const lineStrings = elementsByLocalName(placemark, 'LineString');

    lineStrings.forEach((lineString, lineIndex) => {
      const coordinatesNode = firstElementByLocalName(lineString, 'coordinates');
      if (!coordinatesNode?.textContent) return;
      const parsed = parseKmlCoordinates(coordinatesNode.textContent);
      if (parsed.coordinates.length < 2) return;

      const baseName = placemarkName || fallbackName || `Trace ${tracks.length + 1}`;
      const name =
        lineStrings.length > 1 ? `${baseName} (${lineIndex + 1})` : baseName;
      tracks.push({
        name,
        coordinates: parsed.coordinates,
        elevationGainMeters: parsed.gain,
        elevationLossMeters: parsed.loss,
        waypoints: [],
        format: 'kml',
      });
    });

    if (lineStrings.length === 0) {
      const points = elementsByLocalName(placemark, 'Point');
      points.forEach((point, pointIndex) => {
        const coordinatesNode = firstElementByLocalName(point, 'coordinates');
        if (!coordinatesNode?.textContent) return;
        const parsed = parseKmlCoordinates(coordinatesNode.textContent);
        const coord = parsed.coordinates[0];
        if (!coord) return;
        waypoints.push({
          lon: coord[0],
          lat: coord[1],
          name: placemarkName || `Point ${waypoints.length + pointIndex + 1}`,
          desc: '',
        });
      });
    }
  }

  if (tracks.length > 0 && waypoints.length > 0) {
    tracks[0].waypoints = waypoints;
  }
  if (tracks.length === 0) {
    throw new TraceImportError('Aucune trace exploitable dans ce fichier KML.');
  }
  return tracks;
}

export function detectTraceFormat(filename: string, content: string): TraceFileFormat | null {
  const lower = filename.toLowerCase();
  const ext = lower.includes('.') ? lower.slice(lower.lastIndexOf('.') + 1) : '';
  if (ext === 'gpx') return 'gpx';
  if (ext === 'kml') return 'kml';
  if (ext === 'geojson' || ext === 'json') return 'geojson';

  const trimmed = content.replace(/^\uFEFF/, '').trimStart();
  if (trimmed.startsWith('{')) return 'geojson';
  if (trimmed.startsWith('<')) {
    if (/<gpx[\s>]/i.test(trimmed)) return 'gpx';
    if (/<kml[\s>]/i.test(trimmed) || /<placemark[\s>]/i.test(trimmed)) return 'kml';
  }
  return null;
}

export async function parseTraceFile(
  filename: string,
  content: string,
): Promise<{ format: TraceFileFormat; tracks: ImportableTrace[] }> {
  if (!content || !content.trim()) {
    throw new TraceImportError('Fichier vide.');
  }

  const format = detectTraceFormat(filename, content);
  if (!format) {
    throw new TraceImportError(
      'Format non reconnu : utilisez un fichier .gpx, .geojson, .json ou .kml.',
    );
  }

  const fallbackName = filename.replace(/\.[^.]+$/, '').trim() || 'Trace';

  if (format === 'gpx') {
    const doc = new DOMParser().parseFromString(content, 'application/xml');
    if (hasXmlParserError(doc)) {
      throw new TraceImportError('Fichier GPX invalide : XML illisible.');
    }
    let parsed: ParsedTrack[];
    try {
      parsed = await loaderGpxModule.parseTrack(content, fallbackName);
    } catch {
      throw new TraceImportError('Fichier GPX invalide ou illisible.');
    }
    const tracks = toImportableTracks(parsed, 'gpx', fallbackName);
    if (tracks.length === 0) {
      throw new TraceImportError('Aucune trace exploitable dans ce fichier GPX.');
    }
    return { format, tracks };
  }

  if (format === 'geojson') {
    let parsed: ParsedTrack[];
    try {
      parsed = await loaderGeojsonModule.parseTrack(content, fallbackName);
    } catch (err) {
      if (err instanceof SyntaxError) {
        throw new TraceImportError('Fichier GeoJSON invalide : contenu JSON illisible.');
      }
      throw new TraceImportError('Fichier GeoJSON invalide ou illisible.');
    }
    const tracks = toImportableTracks(parsed, 'geojson', fallbackName);
    if (tracks.length === 0) {
      throw new TraceImportError('Aucune trace LineString dans ce fichier GeoJSON.');
    }
    return { format, tracks };
  }

  return { format: 'kml', tracks: parseKml(content, fallbackName) };
}
