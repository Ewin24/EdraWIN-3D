import { useTranslation } from 'react-i18next';
import { Check, Select } from '../ui/controls';
import { DURATIONS_S, usePracticeStore } from './practiceStore';
import { dailyChallenge } from './daily';
import { applyChange } from './apply';
import type { ChangeKind } from './session';

const KINDS: ChangeKind[] = ['subject', 'angle', 'light'];

export function PracticeSection() {
  const { t } = useTranslation();
  const p = usePracticeStore();
  const daily = () => {
    const d = dailyChallenge(new Date());
    applyChange({ kind: 'composition', seed: d.seed });
    if (d.kind !== 'composition') applyChange({ kind: d.kind === 'angle' ? 'angle' : 'light', seed: d.seed });
  };
  return (
    <details>
      <summary>{t('practice.title')}</summary>
      <Select
        label={t('practice.duration')}
        value={p.durationS}
        options={DURATIONS_S.map((v) => ({ value: v, label: v < 60 ? `${v} s` : `${v / 60} min` }))}
        onChange={(durationS) => p.set({ durationS })}
      />
      <fieldset>
        <legend>{t('practice.change')}</legend>
        {KINDS.map((k) => (
          <Check
            key={k}
            label={t(`practice.kind.${k}`)}
            checked={p.kinds.includes(k)}
            onChange={(on) => p.set({ kinds: on ? [...p.kinds, k] : p.kinds.filter((x) => x !== k) })}
          />
        ))}
      </fieldset>
      <Check label={t('practice.mute')} checked={p.mute} onChange={(mute) => p.set({ mute })} />
      {!p.running ? (
        <button type="button" onClick={p.start}>{t('practice.start')}</button>
      ) : (
        <>
          <button type="button" onClick={() => p.set({ paused: !p.paused })}>
            {t(p.paused ? 'practice.resume' : 'practice.pause')}
          </button>
          <button type="button" onClick={p.stop}>{t('practice.stop')}</button>
        </>
      )}
      <button type="button" onClick={daily}>{t('practice.daily')}</button>
    </details>
  );
}
