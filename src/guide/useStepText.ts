import { useTranslation } from 'react-i18next';
import type { StepText } from './StepCard';

/** Texts of a step, with the wording of the subject where there is one. The first step starts with the frame on paper. */
export function useStepText(prefix: string) {
  const { t } = useTranslation();
  return (step: string, subject: string, paper?: [number, number]): StepText => {
    const get = (key: string) => t([`${prefix}.${step}.${subject}.${key}`, `${prefix}.${step}.${key}`]);
    const tasks = t([`${prefix}.${step}.${subject}.do`, `${prefix}.${step}.do`], { returnObjects: true }) as unknown as string[];
    return {
      title: get('title'),
      why: get('why'),
      do: paper ? [t('guide.paper', { w: paper[0], h: paper[1] }), ...tasks] : tasks,
      check: get('check'),
      avoid: get('avoid'),
    };
  };
}
