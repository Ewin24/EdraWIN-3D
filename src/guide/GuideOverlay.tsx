import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGuideStore } from './guideStore';
import { STEP_IDS, familyOf } from './steps';

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000_000;

/** Card with the current drawing step. The viewport shows only what that step asks to draw. */
export function GuideOverlay() {
  const { t } = useTranslation();
  const { active, loading, goTo, exit, start } = useGuideStore();
  const title = useRef<HTMLHeadingElement>(null);
  const base = active?.base;
  useEffect(() => {
    if (base) title.current?.focus();
  }, [base]);
  if (!active) return null;
  const { step, spec } = active;
  const id = STEP_IDS[step];
  const last = step === STEP_IDS.length - 1;
  return (
    <section className="guide" aria-label={t('guide.label')}>
      <div aria-live="polite">
        <h2 ref={title} tabIndex={-1}>
          {t('guide.count', { n: step + 1, total: STEP_IDS.length })} {t(`guide.${id}.title`)}
        </h2>
        <p>{t([`guide.${id}.${familyOf(active.base)}`, `guide.${id}.text`])}</p>
      </div>
      <progress max={STEP_IDS.length} value={step + 1} aria-label={t('guide.progress')} />
      <div className="row">
        <button type="button" disabled={step === 0} onClick={() => goTo(step - 1)}>{t('guide.back')}</button>
        <button type="button" className="primary" onClick={() => (last ? exit() : goTo(step + 1))}>
          {last ? t('guide.done') : t('guide.next')}
        </button>
        {spec && (
          <button type="button" disabled={loading} onClick={() => void start({ kind: spec.kind, seed: randomSeed() })}>{t('guide.another')}</button>
        )}
        {!last && <button type="button" onClick={exit}>{t('guide.exit')}</button>}
      </div>
    </section>
  );
}
