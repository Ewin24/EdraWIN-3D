import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Slider } from '../ui/controls';
import { useStage } from './stageStore';

/** Texts of one step. `do`: actions in order; `check`: how to tell it went well; `avoid`: the usual mistake. */
export type StepText = { title: string; why: string; do: string[]; check: string; avoid: string };

type Props = {
  /** Changes when a new guide starts: moves keyboard focus to the card. */
  session: unknown;
  step: number;
  titles: string[]; // of every step
  text: StepText;
  minutes: number;
  onStep: (step: number) => void;
  onExit: () => void;
  onFinish: () => void;
  peeking: boolean;
  onPeek: (on: boolean) => void;
  /** Extra content between the tasks and the tools (palette, options). */
  children?: ReactNode;
  /** Extra tools. */
  tools?: ReactNode;
};

/** Keeps the screen on: nobody touches it while drawing. Not supported everywhere, and then nothing happens. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined, off = false;
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock?.request('screen').then(
        (l) => {
          if (off) void l.release();
          else lock = l;
        },
        () => {},
      );
    };
    ask();
    document.addEventListener('visibilitychange', ask); // the browser drops the lock when the tab is hidden
    return () => {
      off = true;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release();
    };
  }, []);
}

/** Overlay of the learner's drawing: load a photo of it, then line it up. */
function Compare() {
  const { t } = useTranslation();
  const { drawing, compare, adjust } = useStage();
  if (!drawing)
    return (
      <label className="file tool">
        {t('guide.compare.open')}
        <input type="file" accept="image/*" onChange={(e) => compare(e.target.files?.[0] ?? null)} />
      </label>
    );
  return (
    <fieldset className="compare">
      <legend>{t('guide.compare.title')}</legend>
      <p>{t('guide.compare.help')}</p>
      <Slider label={t('guide.compare.opacity')} value={drawing.opacity} min={0} max={100} step={5} onChange={(opacity) => adjust({ opacity })} />
      <Slider label={t('guide.compare.size')} value={drawing.size} min={30} max={300} step={1} onChange={(size) => adjust({ size })} />
      <Slider label={t('guide.compare.turn')} value={drawing.turn} min={-180} max={180} step={1} onChange={(turn) => adjust({ turn })} />
      <button type="button" onClick={() => compare(null)}>{t('guide.compare.close')}</button>
    </fieldset>
  );
}

/** The card every step-by-step guide uses, for 3D models and for photos. */
export function StepCard({ session, step, titles, text, minutes, onStep, onExit, onFinish, peeking, onPeek, children, tools }: Props) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  const card = useRef<HTMLElement>(null);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const { grid, set, reset } = useStage();
  const last = step === titles.length - 1;
  useWakeLock();
  useEffect(() => {
    heading.current?.focus();
    return reset;
  }, [session, reset]);
  useEffect(() => {
    card.current?.scrollTo(0, 0); // newer browsers return a promise here, which an effect must not return
  }, [step]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest?.('input:not([type=checkbox]),textarea,select')) return;
      const next = step + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0);
      if (next !== step && titles[next]) onStep(next);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  return (
    <section ref={card} className="guide" aria-label={t('guide.label')}>
      <nav aria-label={t('guide.progress')}>
        <ol className="guide-steps">
          {titles.map((title, i) => (
            <li key={title}>
              <button type="button" className={i < step ? 'past' : ''} aria-current={i === step ? 'step' : undefined} aria-label={`${i + 1}. ${title}`} title={title} onClick={() => onStep(i)}>
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div aria-live="polite">
        <h2 ref={heading} tabIndex={-1}>
          {t('guide.count', { n: step + 1, total: titles.length })} {text.title}
        </h2>
        <p className="guide-why">{text.why} <span>{t('guide.minutes', { n: minutes })}</span></p>
      </div>
      <ol className="guide-tasks">
        {text.do.map((task, i) => {
          const id = `${step}-${i}`;
          return (
            <li key={id}>
              <label>
                <input
                  type="checkbox"
                  checked={done.has(id)}
                  onChange={(e) => {
                    const next = new Set(done);
                    if (e.target.checked) next.add(id);
                    else next.delete(id);
                    setDone(next);
                  }}
                />
                <span>{task}</span>
              </label>
            </li>
          );
        })}
      </ol>
      {children}
      <dl className="guide-notes">
        <dt>{t('guide.check')}</dt>
        <dd>{text.check}</dd>
        <dt>{t('guide.avoid')}</dt>
        <dd>{text.avoid}</dd>
      </dl>
      <div className="guide-tools">
        <Check label={t('guide.grid')} checked={grid} onChange={(v) => set({ grid: v })} />
        {!last && <Check label={t('guide.peek')} checked={peeking} onChange={onPeek} />}
        <Compare />
        {tools}
      </div>
      <div className="row guide-nav">
        <button type="button" disabled={step === 0} onClick={() => onStep(step - 1)}>{t('guide.back')}</button>
        <button type="button" className="primary" onClick={() => (last ? onFinish() : onStep(step + 1))}>
          {last ? t('guide.done') : t('guide.next')}
        </button>
        {!last && <button type="button" onClick={onExit}>{t('guide.exit')}</button>}
      </div>
    </section>
  );
}
