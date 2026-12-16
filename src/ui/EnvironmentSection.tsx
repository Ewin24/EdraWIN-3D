import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import { Check, ColorField, Slider } from './controls';

export function EnvironmentSection() {
  const { t } = useTranslation();
  const env = useSceneStore((s) => s.scene.environment);
  const { updateEnvironment } = useSceneStore.getState();
  return (
    <details>
      <summary>{t('section.environment')}</summary>
      <Check label={t('env.ground')} checked={env.ground} onChange={(ground) => updateEnvironment({ ground })} />
      <ColorField label={t('env.groundColor')} value={env.groundColor} onChange={(groundColor) => updateEnvironment({ groundColor })} />
      <Slider label={t('env.groundRoughness')} value={env.groundRoughness} min={0} max={1} step={0.05} onChange={(groundRoughness) => updateEnvironment({ groundRoughness })} />
      <ColorField label={t('env.background')} value={env.background} onChange={(background) => updateEnvironment({ background })} />
    </details>
  );
}
