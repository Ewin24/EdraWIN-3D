import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

type Props = {
  /** Changes when a new guide starts: moves keyboard focus to the card. */
  session: unknown;
  step: number;
  total: number;
  title: string;
  text: string;
  onStep: (step: number) => void;
  onExit: () => void;
  /** Extra content between the text and the buttons (palette, options). */
  children?: ReactNode;
  /** Extra buttons. */
  actions?: ReactNode;
};

/** The card every step-by-step guide uses, for 3D models and for photos. */
export function StepCard({ session, step, total, title, text, onStep, onExit, children, actions }: Props) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [session]);
  const last = step === total - 1;
  return (
    <section className="guide" aria-label={t('guide.label')}>
      <div aria-live="polite">
        <h2 ref={heading} tabIndex={-1}>
          {t('guide.count', { n: step + 1, total })} {title}
        </h2>
        <p>{text}</p>
      </div>
      <progress max={total} value={step + 1} aria-label={t('guide.progress')} />
      {children}
      <div className="row">
        <button type="button" disabled={step === 0} onClick={() => onStep(step - 1)}>{t('guide.back')}</button>
        <button type="button" className="primary" onClick={() => (last ? onExit() : onStep(step + 1))}>
          {last ? t('guide.done') : t('guide.next')}
        </button>
        {actions}
        {!last && <button type="button" onClick={onExit}>{t('guide.exit')}</button>}
      </div>
    </section>
  );
}
