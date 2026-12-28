import { useTranslation } from 'react-i18next';
import { Check } from '../ui/controls';
import { useGuideStore } from './guideStore';
import { MINUTES, familyOf } from './steps';
import { StepCard } from './StepCard';
import { paperSize, sizeOf, useStage } from './stageStore';
import { randomSeed } from '../generators/core/prng';
import { useStepText } from './useStepText';

/** Card with the current drawing step. The viewport shows only what that step asks to draw. */
export function GuideOverlay() {
  const { t, i18n } = useTranslation();
  const { active, loading, goTo, exit, start, openStart, peek, finish } = useGuideStore();
  const { moving, envelope, set, playAgain } = useStage();
  const stepText = useStepText('guide.step');
  if (!active) return null;
  const { step, steps, spec, base, aspect, peeking } = active;
  const id = steps[step];
  const box = envelope && id === 'frame' ? sizeOf(envelope) : null;
  const tall = box ? box.h / (box.w * aspect) : 1;
  return (
    <StepCard
      session={base}
      step={step}
      titles={steps.map((s) => t(`guide.step.${s}.title`))}
      text={stepText(id, familyOf(base), step === 0 ? paperSize(aspect) : undefined)}
      minutes={MINUTES[id]}
      onStep={goTo}
      onExit={() => {
        exit();
        openStart(); // ready to pick something else
      }}
      onFinish={() => {
        finish();
        openStart();
      }}
      peeking={peeking}
      onPeek={peek}
      tools={
        <>
          <Check label={t('guide.move')} checked={moving} onChange={(v) => set({ moving: v, cell: null })} />
          {moving && <p className="hint">{t('guide.moveHint')}</p>}
          {(id === 'skeleton' || id === 'axes') && <button type="button" onClick={playAgain}>{t('guide.replay')}</button>}
          {spec && <button type="button" disabled={loading} onClick={() => void start({ kind: spec.kind, seed: randomSeed() })}>{t('guide.another')}</button>}
        </>
      }
    >
      {box && (
        <p className="guide-measure">
          {t(tall > 1.05 ? 'guide.taller' : tall < 0.95 ? 'guide.wider' : 'guide.square', { n: Math.max(tall, 1 / tall).toLocaleString(i18n.language, { maximumFractionDigits: 1 }) })}
        </p>
      )}
    </StepCard>
  );
}
