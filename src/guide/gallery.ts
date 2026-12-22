import type { SubjectKind, SubjectSpec } from './subjects';

/**
 * Curated gallery (RF-92 without accounts). Thumbnails live in public/gallery/<id>.jpg:
 * after adding or changing an entry run `node scripts/make-gallery.mjs`. Titles: `gallery.<id>`.
 */
export const GALLERY: { id: string; spec: SubjectSpec }[] = [
  { id: 'firstSolids', spec: { kind: 'shapes', seed: 11 } },
  { id: 'tower', spec: { kind: 'shapes', seed: 7 } },
  { id: 'table', spec: { kind: 'stillLife', seed: 17 } },
  { id: 'eveningTable', spec: { kind: 'stillLife', seed: 14, light: 'sunset' } },
  { id: 'vase', spec: { kind: 'vase', seed: 5 } },
  { id: 'fruit', spec: { kind: 'fruit', seed: 8, params: { preset: 'pear' } } },
  { id: 'portrait', spec: { kind: 'head', seed: 11, view: 'threeQuarter' } },
  { id: 'laughing', spec: { kind: 'head', seed: 31, params: { smile: 0.6 } } },
  { id: 'mannequin', spec: { kind: 'figure', seed: 4 } },
  { id: 'hand', spec: { kind: 'hand', seed: 6 } },
  { id: 'quadruped', spec: { kind: 'creature', seed: 10, params: { archetype: 'quadruped' } } },
  { id: 'bird', spec: { kind: 'creature', seed: 32, params: { archetype: 'bird' } } },
  { id: 'valley', spec: { kind: 'landscape', seed: 42 } },
  { id: 'blocks', spec: { kind: 'landscape', seed: 77, params: { blocky: true } } },
];

/** Thumbnail shown on each quick-start card. */
export const COVER: Partial<Record<SubjectKind, string>> = {
  shapes: 'firstSolids',
  stillLife: 'table',
  head: 'portrait',
  figure: 'mannequin',
  creature: 'quadruped',
  landscape: 'valley',
};
