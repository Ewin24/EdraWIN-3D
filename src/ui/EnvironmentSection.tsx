import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import { Check, ColorField, Select, Slider } from './controls';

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
      <Select
        label={t('world.envMode')}
        value={env.backgroundMode}
        options={(['color', 'gradient', 'sky'] as const).map((value) => ({ value, label: t(`world.mode.${value}`) }))}
        onChange={(backgroundMode) => updateEnvironment({ backgroundMode })}
      />
      <ColorField label={t('env.background')} value={env.background} onChange={(background) => updateEnvironment({ background })} />
      {env.backgroundMode === 'gradient' && (
        <ColorField label={t('world.backgroundTop')} value={env.backgroundTop} onChange={(backgroundTop) => updateEnvironment({ backgroundTop })} />
      )}
      <Check label={t('world.fog')} checked={env.fog.enabled} onChange={(enabled) => updateEnvironment({ fog: { ...env.fog, enabled } })} />
      <Slider label={t('world.fogDensity')} value={env.fog.density * 100} min={0} max={5} step={0.05} onChange={(v) => updateEnvironment({ fog: { ...env.fog, density: v / 100 } })} />
      <ColorField label={t('world.fogColor')} value={env.fog.color} onChange={(color) => updateEnvironment({ fog: { ...env.fog, color } })} />
    </details>
  );
}
