import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StepCard } from '../guide/StepCard';
import { useGuideStore } from '../guide/guideStore';
import { STEP_IDS, type PhotoKind } from './analyze';
import { usePhotoStore, type ActivePhoto } from './photoStore';
import './photo.css';

const KINDS: PhotoKind[] = ['thing', 'landscape', 'person'];

/** Step-by-step drawing and painting guide over a photo the learner loaded. */
export function PhotoGuide() {
  const active = usePhotoStore((s) => s.active);
  return active ? <Guide key={active.session} photo={active} /> : null;
}

function Guide({ photo }: { photo: ActivePhoto }) {
  const { t } = useTranslation();
  const { step, goTo, exit } = usePhotoStore();
  const [kind, setKind] = useState(photo.kind);
  const [grid, setGrid] = useState(true);
  const [original, setOriginal] = useState(false);
  const { width: w, height: h, urls, palette } = photo;
  const id = STEP_IDS[step];
  const title = t(`photo.step.${id}.title`);
  return (
    <>
      <div className="photo-stage">
        {/* The SVG fits image and grid together, so the lines always match the picture. */}
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={original ? t('photo.original') : title}>
          <image href={urls[original ? urls.length - 1 : step]} width={w} height={h} />
          {grid && (
            <path
              className="photo-grid"
              d={`M${w / 3} 0V${h}M${(2 * w) / 3} 0V${h}M0 ${h / 3}H${w}M0 ${(2 * h) / 3}H${w}M0 0H${w}V${h}H0Z`}
            />
          )}
        </svg>
      </div>
      <StepCard
        session={photo.session}
        step={step}
        total={STEP_IDS.length}
        title={title}
        text={t([`photo.step.${id}.${kind}`, `photo.step.${id}.text`])}
        onStep={goTo}
        onExit={() => {
          exit();
          useGuideStore.getState().openStart(); // ready to pick something else
        }}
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
        <label className="field">
          {t('photo.kind.label')}
          <select value={kind} onChange={(e) => setKind(e.target.value as PhotoKind)}>
            {KINDS.map((k) => (
              <option key={k} value={k}>{t(`photo.kind.${k}`)}</option>
            ))}
          </select>
        </label>
        <div className="row">
          <label>
            <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> {t('photo.grid')}
          </label>
          <button type="button" aria-pressed={original} onClick={() => setOriginal(!original)}>
            {t('photo.showOriginal')}
          </button>
        </div>
      </StepCard>
    </>
  );
}
