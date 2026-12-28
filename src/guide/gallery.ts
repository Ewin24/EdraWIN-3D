import type { SUBJECT_KINDS, SubjectKind, SubjectSpec } from './subjects';

export type Level = 1 | 2 | 3;

/**
 * Curated gallery (RF-92 without accounts). Thumbnails live in public/gallery/<id>.jpg:
 * after adding or changing an entry run `node scripts/make-gallery.mjs`. Titles: `gallery.<id>`. Easiest first.
 */
export const GALLERY: { id: string; level: Level; spec: SubjectSpec }[] = [
  { id: 'firstSolids', level: 1, spec: { kind: 'shapes', seed: 11 } },
  { id: 'tower', level: 1, spec: { kind: 'shapes', seed: 7 } },
  { id: 'vase', level: 1, spec: { kind: 'vase', seed: 7 } },
  { id: 'fruit', level: 1, spec: { kind: 'fruit', seed: 8, params: { preset: 'pear' } } },
  { id: 'table', level: 2, spec: { kind: 'stillLife', seed: 17 } },
  { id: 'eveningTable', level: 2, spec: { kind: 'stillLife', seed: 14, light: 'sunset' } },
  { id: 'fish', level: 2, spec: { kind: 'creature', seed: 21, view: 'side', params: { archetype: 'fish', neck: 1, tail: 1, bulk: 1 } } },
  { id: 'bird', level: 2, spec: { kind: 'creature', seed: 32, params: { archetype: 'bird', neck: 1, tail: 1, bulk: 1 } } },
  { id: 'valley', level: 2, spec: { kind: 'landscape', seed: 42 } },
  { id: 'blocks', level: 2, spec: { kind: 'landscape', seed: 77, params: { blocky: true } } },
  { id: 'mannequin', level: 2, spec: { kind: 'figure', seed: 4, params: { pose: 'contrapposto' } } },
  { id: 'hand', level: 3, spec: { kind: 'hand', seed: 6, params: { pose: 'relaxed' } } },
  { id: 'pointing', level: 3, spec: { kind: 'hand', seed: 8, view: 'threeQuarter', params: { pose: 'point' } } },
  { id: 'dog', level: 3, spec: { kind: 'creature', seed: 10, params: { archetype: 'dog', neck: 1, tail: 1, bulk: 1 } } },
  { id: 'cat', level: 3, spec: { kind: 'creature', seed: 12, params: { archetype: 'cat', neck: 1, tail: 1, bulk: 1 } } },
  { id: 'horse', level: 3, spec: { kind: 'creature', seed: 14, params: { archetype: 'horse', neck: 1, tail: 1, bulk: 1 } } },
  { id: 'walking', level: 3, spec: { kind: 'figure', seed: 7, view: 'threeQuarter', params: { pose: 'walk' } } },
  { id: 'portrait', level: 3, spec: { kind: 'head', seed: 11, view: 'threeQuarter' } },
  { id: 'laughing', level: 3, spec: { kind: 'head', seed: 31, params: { smile: 0.6 } } },
  { id: 'bust', level: 3, spec: { kind: 'head', seed: 2, view: 'threeQuarter', light: 'rembrandt', params: { torso: true, hair: 2 } } },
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

export const KIND_LEVEL: Record<(typeof SUBJECT_KINDS)[number], Level> = { shapes: 1, stillLife: 2, head: 3, figure: 2, hand: 3, creature: 3, landscape: 2 };
