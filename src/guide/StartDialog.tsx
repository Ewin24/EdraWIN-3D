import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGuideStore } from './guideStore';
import { COVER, GALLERY } from './gallery';
import { SUBJECT_KINDS } from './subjects';

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000_000;

function Card({ image, label, onClick, disabled }: { image: string; label: string; onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" className="card" onClick={onClick} disabled={disabled}>
      <img src={`/gallery/${image}.jpg`} alt="" width={240} height={180} loading="lazy" />
      <span>{label}</span>
    </button>
  );
}

/** First screen: one click on a subject creates the scene and starts the step-by-step guide. */
export function StartDialog() {
  const { t } = useTranslation();
  const { loading, failed, start, closeStart } = useGuideStore();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="start" aria-labelledby="start-title" onClose={closeStart}>
      <h2 id="start-title">{t('start.title')}</h2>
      <p>{t('start.intro')}</p>
      <div className="cards">
        {SUBJECT_KINDS.map((kind) => (
          <Card key={kind} image={COVER[kind]!} label={t(`start.kind.${kind}`)} disabled={loading} onClick={() => void start({ kind, seed: randomSeed() })} />
        ))}
      </div>
      <h3>{t('start.gallery')}</h3>
      <p>{t('start.galleryIntro')}</p>
      <div className="cards">
        {GALLERY.map(({ id, spec }) => (
          <Card key={id} image={id} label={t(`gallery.${id}`)} disabled={loading} onClick={() => void start(spec)} />
        ))}
      </div>
      <div className="row start-actions">
        <button type="button" onClick={() => ref.current?.close()}>{t('start.free')}</button>
        <button type="button" disabled={loading} onClick={() => void start(null)}>{t('start.current')}</button>
        <span role="status">{loading ? t('start.loading') : failed ? t('start.failed') : ''}</span>
      </div>
    </dialog>
  );
}
