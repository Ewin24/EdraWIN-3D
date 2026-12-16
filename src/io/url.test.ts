import { describe, expect, it } from 'vitest';
import LZString from 'lz-string';
import { defaultScene, type Scene } from '../state/scene';
import { decodeScene, encodeScene, isTooLongForUrl, sceneFromLocation, sceneToHash, shareUrl } from './url';

const enc = (o: unknown) => LZString.compressToEncodedURIComponent(JSON.stringify(o));

describe('url codec', () => {
  it('round-trips defaultScene', () => {
    const s = defaultScene();
    expect(decodeScene(encodeScene(s))).toEqual(s);
  });
  it('returns null for garbage, empty, wrong version, missing keys', () => {
    expect(decodeScene('%%%garbage')).toBeNull();
    expect(decodeScene('')).toBeNull();
    expect(decodeScene(enc({ ...defaultScene(), version: 2 }))).toBeNull();
    const missing: Partial<Scene> = defaultScene();
    delete missing.lights;
    expect(decodeScene(enc(missing))).toBeNull();
    expect(decodeScene(enc(null))).toBeNull();
    expect(decodeScene(enc({ ...defaultScene(), seed: 'x' }))).toBeNull();
  });
  it('reads the scene from location hash', () => {
    const s = defaultScene();
    expect(sceneFromLocation({ hash: sceneToHash(s) })).toEqual(s);
    expect(sceneFromLocation({ hash: '' })).toBeNull();
    expect(sceneFromLocation({ hash: '#other=1' })).toBeNull();
  });
  it('builds share url and flags long ones', () => {
    expect(shareUrl(defaultScene(), 'http://x/')).toBe('http://x/' + sceneToHash(defaultScene()));
    expect(isTooLongForUrl('a'.repeat(2001))).toBe(true);
    expect(isTooLongForUrl('a')).toBe(false);
  });
});
