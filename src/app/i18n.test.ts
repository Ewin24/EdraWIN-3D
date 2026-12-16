import { expect, it } from 'vitest';
import i18n from './i18n';

it('loads app strings in both languages', () => {
  expect(i18n.getFixedT('es')('undo')).toBe('Deshacer');
  expect(i18n.getFixedT('en')('section.light')).not.toBe('section.light');
});
