import { describe, expect, it } from 'vitest';
import { FULL_QUALITY } from '../../ui/uiStore';
import { LOW_QUALITY, nextQuality } from './quality';

describe('nextQuality', () => {
  it('drops after sustained fps below 30', () => {
    expect(nextQuality(FULL_QUALITY, [20, 25, 28])).toEqual(LOW_QUALITY);
  });
  it('never flaps on one noisy sample', () => {
    expect(nextQuality(FULL_QUALITY, [60, 10, 60])).toBe(FULL_QUALITY);
    expect(nextQuality(LOW_QUALITY, [20, 20, 60])).toBe(LOW_QUALITY);
  });
  it('needs enough samples', () => {
    expect(nextQuality(FULL_QUALITY, [10, 10])).toBe(FULL_QUALITY);
  });
  it('stays low between 30 and 50', () => {
    expect(nextQuality(LOW_QUALITY, [35, 45, 49])).toBe(LOW_QUALITY);
  });
  it('recovers after sustained fps above 50', () => {
    expect(nextQuality(LOW_QUALITY, [55, 58, 60])).toEqual(FULL_QUALITY);
  });
});
