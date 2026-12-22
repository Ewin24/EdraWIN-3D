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
  { id: 'bust', spec: { kind: 'head', seed: 2, view: 'threeQuarter', light: 'rembrandt', params: { torso: true, hair: 2 } } },
  { id: 'mannequin', spec: { kind: 'figure', seed: 4, params: { pose: 'contrapposto' } } },
  { id: 'walking', spec: { kind: 'figure', seed: 7, view: 'threeQuarter', params: { pose: 'walk' } } },
  { id: 'hand', spec: { kind: 'hand', seed: 6, params: { pose: 'relaxed' } } },
  { id: 'pointing', spec: { kind: 'hand', seed: 8, view: 'threeQuarter', params: { pose: 'point' } } },
  { id: 'dog', spec: { kind: 'creature', seed: 10, params: { archetype: 'dog', neck: 1, tail: 1, bulk: 1 } } },
  { id: 'cat', spec: { kind: 'creature', seed: 12, params: { archetype: 'cat', neck: 1, tail: 1, bulk: 1 } } },
  { id: 'horse', spec: { kind: 'creature', seed: 14, params: { archetype: 'horse', neck: 1, tail: 1, bulk: 1 } } },
  { id: 'bird', spec: { kind: 'creature', seed: 32, params: { archetype: 'bird', neck: 1, tail: 1, bulk: 1 } } },
  { id: 'fish', spec: { kind: 'creature', seed: 21, params: { archetype: 'fish', neck: 1, tail: 1, bulk: 1 } } },
  { id: 'valley', spec: { kind: 'landscape', seed: 42 } },
  { id: 'blocks', spec: { kind: 'landscape', seed: 77, params: { blocky: true } } },
];

/** Thumbnail shown on each quick-start card. */
export const COVER: Partial<Record<SubjectKind, string>> = {
  shapes: 'firstSolids',
  stillLife: 'table',
  head: 'portrait',
  figure: 'mannequin',
  hand: 'hand',
  creature: 'dog',
  landscape: 'valley',
};
