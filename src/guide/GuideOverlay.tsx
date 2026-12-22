import { useTranslation } from 'react-i18next';
import { useGuideStore } from './guideStore';
import { familyOf } from './steps';
import { StepCard } from './StepCard';
import { randomSeed } from './subjects';

/** Card with the current drawing step. The viewport shows only what that step asks to draw. */
export function GuideOverlay() {
  const { t } = useTranslation();
  const { active, loading, goTo, exit, start, openStart } = useGuideStore();
  if (!active) return null;
  const { step, steps, spec, base } = active;
  return (
    <StepCard
      session={base}
      step={step}
      total={steps.length}
      title={t(`guide.${steps[step]}.title`)}
      text={t([`guide.${steps[step]}.${familyOf(base)}`, `guide.${steps[step]}.text`])}
      onStep={goTo}
      onExit={() => {
        exit();
        openStart(); // ready to pick something else
      }}
      actions={
        spec && (
          <button type="button" disabled={loading} onClick={() => void start({ kind: spec.kind, seed: randomSeed() })}>{t('guide.another')}</button>
        )
      }
    />
  );
}
