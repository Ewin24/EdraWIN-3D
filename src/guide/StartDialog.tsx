import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGuideStore } from './guideStore';
import { COVER, GALLERY } from './gallery';
import { SUBJECT_KINDS, randomSeed } from './subjects';
import { usePhotoStore } from '../photo/photoStore';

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
  const photo = usePhotoStore();
  const busy = loading || photo.loading;
  const ref = useRef<HTMLDialogElement>(null);
  const openImage = async (file: Blob | null | undefined) => {
    if (file && (await usePhotoStore.getState().open(file))) closeStart();
  };
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  useEffect(() => {
    const paste = (e: ClipboardEvent) => void openImage([...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/')));
    addEventListener('paste', paste);
    return () => removeEventListener('paste', paste);
  });
  return (
    <dialog ref={ref} className="start" aria-labelledby="start-title"
      onClose={() => {
        if (!usePhotoStore.getState().active) photo.exit(); // cancels an image still being analysed
        closeStart();
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void openImage(e.dataTransfer.files[0]);
      }}
    >
      <h2 id="start-title">{t('start.title')}</h2>
      <p>{t('start.intro')}</p>
      <div className="own-image">
        <label className="primary file">
          {t('start.image')}
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(e) => {
              void openImage(e.target.files?.[0]);
              e.target.value = ''; // the same file can be picked again
            }}
          />
        </label>
        <span>{t('start.imageHint')}</span>
      </div>
      <div className="cards">
        {SUBJECT_KINDS.map((kind) => (
          <Card key={kind} image={COVER[kind]!} label={t(`start.kind.${kind}`)} disabled={busy} onClick={() => void start({ kind, seed: randomSeed() })} />
        ))}
      </div>
      <h3>{t('start.gallery')}</h3>
      <p>{t('start.galleryIntro')}</p>
      <div className="cards">
        {GALLERY.map(({ id, spec }) => (
          <Card key={id} image={id} label={t(`gallery.${id}`)} disabled={busy} onClick={() => void start(spec)} />
        ))}
      </div>
      <div className="row start-actions">
        <button type="button" onClick={() => ref.current?.close()}>{t('start.free')}</button>
        <button type="button" disabled={busy} onClick={() => void start(null)}>{t('start.current')}</button>
        <span role="status">{photo.loading ? t('start.analysing') : loading ? t('start.loading') : photo.error ? t(photo.error) : failed ? t('start.failed') : ''}</span>
      </div>
    </dialog>
  );
}
