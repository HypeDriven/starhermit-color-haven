import { journeyLevel, journeyStages, paletteFor } from './content.js';

/** @typedef {{ id: string, title: string, userTitle?: string, subject: string, width: number, height: number, colors: number[], regions: string, details?: Record<number, string>, elapsedMs: number|null, finishedAt: string }} AlbumPiece */

const GEN_SUBJECT = { bands: 'nature', sunrise: 'nature', bloom: 'nature', waves: 'nature', diamond: 'patterns' };

/** @returns {AlbumPiece} */
export function albumPiece(level, elapsedMs, finishedAt, cvdSafe = false) {
  return {
    id: level.id, title: level.title, subject: level.subject || GEN_SUBJECT[level.genId] || 'patterns',
    width: level.w, height: level.h, colors: paletteFor(level, cvdSafe).map((color) => color.hex), regions: level.targets.join(''),
    ...(level.userTitle ? { userTitle: level.userTitle } : {}),
    ...(level.details ? { details: { ...level.details } } : {}),
    elapsedMs, finishedAt,
  };
}

export function earlierPiece(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (a.finishedAt !== b.finishedAt) return a.finishedAt < b.finishedAt ? a : b;
  return a.elapsedMs <= b.elapsedMs ? a : b;
}

export function studioAlbums(progress) {
  const pieces = Object.values(progress.pieces ?? {});
  const ids = new Set(pieces.map((piece) => piece.id));
  for (const stage of journeyStages()) {
    if (Object.hasOwn(progress.journey, stage.id) && !ids.has(stage.id)) pieces.push(albumPiece(journeyLevel(stage), null, ''));
  }
  const albums = new Map();
  for (const piece of pieces.sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))) {
    if (!albums.has(piece.subject)) albums.set(piece.subject, []);
    albums.get(piece.subject).push(piece);
  }
  return [...albums].map(([subject, pages]) => ({ subject, pages, elapsedMs: pages.reduce((sum, page) => sum + (page.elapsedMs ?? 0), 0) }));
}
