import { describe, expect, it } from 'vitest';
import { defaultScene } from '../state/scene';
import { importSceneJson } from './json';

const file = (s: string) => new Blob([s]);

describe('importSceneJson', () => {
  it('accepts an exported scene', async () => {
    const s = defaultScene();
    expect(await importSceneJson(file(JSON.stringify(s)))).toEqual(s);
  });
  it('rejects garbage, wrong version and wrong shape', async () => {
    expect(await importSceneJson(file('not json'))).toBeNull();
    expect(await importSceneJson(file('{"version":999}'))).toBeNull();
    expect(await importSceneJson(file('[]'))).toBeNull();
  });
});
