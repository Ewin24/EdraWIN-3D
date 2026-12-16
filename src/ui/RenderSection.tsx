import { useTranslation } from 'react-i18next';
import { useSceneStore } from '../state/store';
import type { RenderMode } from '../state/scene';
import { Check, Select, Slider } from './controls';

const MODES: RenderMode[] = ['pbr', 'flat', 'values', 'notan', 'lines'];

export function RenderSection() {
  const { t } = useTranslation();
  const render = useSceneStore((s) => s.scene.render);
  const { updateRender } = useSceneStore.getState();
  return (
    <details>
      <summary>{t('section.render')}</summary>
      <Select
        label={t('render.mode')}
        value={render.mode}
        options={MODES.map((m) => ({ value: m, label: t(`render.${m}`) }))}
        onChange={(mode) => updateRender({ mode })}
      />
      <Slider label={t('render.steps')} value={render.valueSteps} min={2} max={7} step={1} onChange={(valueSteps) => updateRender({ valueSteps })} />
      <Check label={t('render.outlines')} checked={render.outlines} onChange={(outlines) => updateRender({ outlines })} />
      <Slider label={t('render.outlineWidth')} value={render.outlineWidth} min={1} max={8} step={0.5} onChange={(outlineWidth) => updateRender({ outlineWidth })} />
    </details>
  );
}
