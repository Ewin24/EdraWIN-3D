import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StepCard } from '../guide/StepCard';
import { Stage } from '../guide/Stage';
import { paperSize } from '../guide/stageStore';
import { useStepText } from '../guide/useStepText';
import { useGuideStore } from '../guide/guideStore';
import { STEP_IDS, type PhotoKind } from './analyze';
import { usePhotoStore, type ActivePhoto } from './photoStore';
import './photo.css';

const KINDS: PhotoKind[] = ['thing', 'landscape', 'person'];
const MINUTES: Record<(typeof STEP_IDS)[number], number> = { place: 3, masses: 5, contour: 10, shadow: 5, values: 10, colors: 15, shades: 15, finish: 10 };

/** Step-by-step drawing and painting guide over a photo the learner loaded. */
export function PhotoGuide() {
  const active = usePhotoStore((s) => s.active);
  return active ? <Guide key={active.session} photo={active} /> : null;
}

function Guide({ photo }: { photo: ActivePhoto }) {
  const { t } = useTranslation();
  const { step, goTo, exit } = usePhotoStore();
  const [kind, setKind] = useState(photo.kind);
  const [original, setOriginal] = useState(false);
  const stepText = useStepText('photo.step');
  const { width: w, height: h, urls, palette } = photo;
  const id = STEP_IDS[step];
  const titles = STEP_IDS.map((s) => t(`photo.step.${s}.title`));
  const leave = () => {
    exit();
    useGuideStore.getState().openStart(); // ready to pick something else
  };
  return (
    <>
      <div className="photo-stage">
        <Stage aspect={w / h}>
          <img src={urls[original ? urls.length - 1 : step]} alt={original ? t('photo.original') : titles[step]} />
        </Stage>
      </div>
      <StepCard
        session={photo.session}
        step={step}
        titles={titles}
        text={stepText(id, kind, step === 0 ? paperSize(w / h) : undefined)}
        minutes={MINUTES[id]}
        onStep={(s) => {
          setOriginal(false);
          goTo(s);
        }}
        onExit={leave}
        onFinish={leave}
        peeking={original}
        onPeek={setOriginal}
      >
        {id === 'colors' && (
          <ul className="photo-palette" aria-label={t('photo.palette')}>
            {palette.map((c) => (
              <li key={c}>
                <span style={{ background: c }} aria-hidden="true" />
                <code>{c}</code>
              </li>
            ))}
          </ul>
        )}
        {step === 0 && (
          <label className="field">
            {t('photo.kind.label')}
            <select value={kind} onChange={(e) => setKind(e.target.value as PhotoKind)}>
              {KINDS.map((k) => (
                <option key={k} value={k}>{t(`photo.kind.${k}`)}</option>
              ))}
            </select>
          </label>
        )}
      </StepCard>
    </>
  );
}
